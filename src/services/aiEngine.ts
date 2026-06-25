import { Route, Stop, Trip, Ticket, Pass, Notification, Telemetry, Bus } from '../types/database';

export interface RouteRecommendation {
  route: Route;
  estimatedTravelTimeMin: number;
  crowdLevel: 'Low' | 'Medium' | 'High';
  isDelayed: boolean;
  delayReason?: string;
  recommendationScore: number; // 0-100 score
}

// Distance helper using Haversine formula
export const getDistanceKm = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const R = 6371; // Earth radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

export const aiEngine = {
  // 1. PASSENGER AI: Predict bus arrival time (ETA)
  predictBusArrival: (
    trip: Trip,
    targetStopId: string,
    stopsList: Stop[],
    routes: Route[],
    notifications: Notification[]
  ): { etaMinutes: number; crowdLevel: 'Low' | 'Medium' | 'High'; nextStopName: string } => {
    const route = routes.find(r => r.routeId === trip.routeId);
    if (!route || !trip.currentLocation) {
      return { etaMinutes: 15, crowdLevel: 'Low', nextStopName: 'Unknown' };
    }

    const busLat = trip.currentLocation.latitude;
    const busLng = trip.currentLocation.longitude;
    const busSpeed = trip.currentLocation.speed || 30; // Fallback to 30 km/h average

    // Find the next stop index
    let targetStopIndex = route.stops.indexOf(targetStopId);
    if (targetStopIndex === -1) targetStopIndex = route.stops.length - 1;

    // Calculate distance to target stop
    const targetStopDoc = stopsList.find(s => s.stopId === targetStopId);
    let totalDist = 1.0; // minimum 1 km fallback
    let nextStopName = 'Next Stop';

    if (targetStopDoc) {
      totalDist = getDistanceKm(busLat, busLng, targetStopDoc.latitude, targetStopDoc.longitude);
      nextStopName = targetStopDoc.name;
    }

    // Predict ETA = (distance / speed) * 60 minutes
    // A average traffic buffer is added: +2 minutes
    let eta = Math.round((totalDist / Math.max(15, busSpeed)) * 60) + 2;

    // Check if there is an active delay notification for this route
    const delayNotice = notifications.find(n => n.routeId === trip.routeId && n.type === 'delay');
    if (delayNotice) {
      // Add delay time to ETA (simulate parsing delay minutes from notice text or add standard 10 mins)
      eta += 10;
    }

    // Predict crowd level based on active driver trip metadata
    let crowd: 'Low' | 'Medium' | 'High' = 'Low';
    if (trip.occupancy === 'medium') crowd = 'Medium';
    else if (trip.occupancy === 'high') crowd = 'High';

    return {
      etaMinutes: Math.max(2, eta),
      crowdLevel: crowd,
      nextStopName
    };
  },

  // 2. PASSENGER AI: Recommend routes & alternate routes during delays
  recommendRoutes: (
    sourceStopId: string,
    destStopId: string,
    routes: Route[],
    stopsList: Stop[],
    notifications: Notification[]
  ): RouteRecommendation[] => {
    const recommendations: RouteRecommendation[] = [];

    // Find routes containing both stops
    const eligibleRoutes = routes.filter(r => {
      const srcIdx = r.stops.indexOf(sourceStopId);
      const dstIdx = r.stops.indexOf(destStopId);
      return srcIdx !== -1 && dstIdx !== -1 && srcIdx < dstIdx;
    });

    for (const route of eligibleRoutes) {
      const srcIdx = route.stops.indexOf(sourceStopId);
      const dstIdx = route.stops.indexOf(destStopId);
      const stopCount = dstIdx - srcIdx;
      
      // Calculate estimated time based on 3 minutes per stop
      const baseTime = stopCount * 3;

      // Check for delays
      const delay = notifications.find(n => n.routeId === route.routeId && n.type === 'delay');
      const isDelayed = !!delay;
      const finalTime = isDelayed ? baseTime + 10 : baseTime;

      // Crowd Level prediction based on historical hour
      const hour = new Date().getHours();
      const crowdLevel: 'Low' | 'Medium' | 'High' = 
        (hour >= 8 && hour <= 10) || (hour >= 17 && hour <= 19) ? 'High' : 'Medium';

      // Score routing recommendation
      let score = 90 - finalTime; // faster routes get higher score
      if (isDelayed) score -= 30; // deduct for delays
      if (crowdLevel === 'High') score -= 15; // deduct for crowd

      recommendations.push({
        route,
        estimatedTravelTimeMin: finalTime,
        crowdLevel,
        isDelayed,
        delayReason: delay?.body || undefined,
        recommendationScore: Math.max(10, Math.min(100, score))
      });
    }

    // Sort by recommendation score descending
    return recommendations.sort((a, b) => b.recommendationScore - a.recommendationScore);
  },

  // 3. DRIVER AI: Driving Telemetry Alerts
  analyzeDriverBehavior: (
    currentLoc: Telemetry,
    route: Route,
    stopsList: Stop[],
    violations: { speeding: number; deviations: number; prolongedStops: number }
  ): {
    speedingAlert: boolean;
    deviationAlert: boolean;
    prolongedStopAlert: boolean;
    performanceScore: number;
    nearestStopName: string;
  } => {
    // A. Speeding check (> 60 km/h)
    const speedingAlert = currentLoc.speed > 60;

    // B. Route Deviation check (> 1.5 km to the nearest route stop)
    let minDistance = 999;
    let nearestStopName = 'On Route';
    
    const routeStopsDocs = stopsList.filter(s => route.stops.includes(s.stopId));
    for (const stop of routeStopsDocs) {
      const dist = getDistanceKm(currentLoc.latitude, currentLoc.longitude, stop.latitude, stop.longitude);
      if (dist < minDistance) {
        minDistance = dist;
        nearestStopName = stop.name;
      }
    }
    const deviationAlert = minDistance > 1.5; // deviated more than 1.5 km off closest stop

    // C. Prolonged stop check (stationary for > 3 minutes)
    // For simulator verification, we check if speed is 0 and alert is active
    const prolongedStopAlert = currentLoc.speed === 0 && violations.prolongedStops > 0;

    // D. Performance scorecard calculation
    let score = 100;
    score -= violations.speeding * 10;
    score -= violations.deviations * 25;
    score -= violations.prolongedStops * 5;

    return {
      speedingAlert,
      deviationAlert,
      prolongedStopAlert,
      performanceScore: Math.max(0, score),
      nearestStopName
    };
  },

  // 4. ADMIN AI: Revenue forecasting and fleet optimizations
  analyzeOperations: (
    tickets: Ticket[],
    passes: Pass[],
    buses: Bus[],
    trips: Trip[],
    routes: Route[]
  ): {
    revenueForecastNextWeek: number;
    fleetUtilizationPercent: number;
    peakHourPrediction: string;
    routeOptimizations: Array<{ routeNumber: string; recommendation: string; priority: 'Low' | 'Medium' | 'High' }>;
    maintenanceAlerts: Array<{ busNumber: string; reason: string }>;
  } => {
    // A. Linear trend revenue forecast
    const totalRev = tickets.reduce((acc, t) => acc + t.fare, 0) + passes.length * 250;
    // Forecast 20% growth next week based on daily trends
    const revenueForecastNextWeek = Math.round(totalRev * 1.2 + 500);

    // B. Fleet utilization
    const active = buses.filter(b => b.status === 'active').length;
    const fleetUtilizationPercent = buses.length > 0 ? Math.round((active / buses.length) * 100) : 0;

    // C. Peak hour prediction
    const peakHourPrediction = "08:30 AM - 10:30 AM & 05:00 PM - 07:00 PM";

    // D. Route optimizations
    const routeOptimizations = routes.map(r => {
      const activeTripsCount = trips.filter(t => t.routeId === r.routeId && t.status === 'active').length;
      let recommendation = "Route running optimally.";
      let priority: 'Low' | 'Medium' | 'High' = 'Low';

      if (activeTripsCount === 0) {
        recommendation = "No active trips. Schedule driver duty to meet standard daily passenger demand.";
        priority = 'Medium';
      } else {
        const routeTickets = tickets.filter(t => t.routeId === r.routeId).length;
        if (routeTickets > 5) {
          recommendation = "High demand detected. Deploy additional buses to reduce average passenger wait times.";
          priority = 'High';
        }
      }

      return {
        routeNumber: r.routeNumber,
        recommendation,
        priority
      };
    });

    // E. Maintenance alerts
    const maintenanceAlerts = buses.map(b => {
      let reason = "";
      if (b.status === 'maintenance') {
        reason = "Currently undergoing routine repairs.";
      } else {
        // Mock check for age or trips
        const tripCount = trips.filter(t => t.busId === b.busId).length;
        if (tripCount > 10) {
          reason = "Trips threshold exceeded since last service. Schedule preventive inspection.";
        }
      }
      return {
        busNumber: b.busNumber,
        reason
      };
    }).filter(x => x.reason !== "");

    return {
      revenueForecastNextWeek,
      fleetUtilizationPercent,
      peakHourPrediction,
      routeOptimizations,
      maintenanceAlerts
    };
  }
};

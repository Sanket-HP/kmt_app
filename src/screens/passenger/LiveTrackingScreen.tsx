import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useAppStore } from '../../store/appStore';
import { Trip, Route, Stop } from '../../types/database';
import InteractiveMap from '../../components/InteractiveMap';
import { RefreshCw, Users, Navigation, Info, ArrowUpRight, Clock, MapPin } from 'lucide-react-native';
import { SafeContainer, KMTHeader, KMTCard, KMTEmptyState } from '../../components/DesignSystem';
import { Theme } from '../../theme/theme';
import * as Location from 'expo-location';
import { permissionManager, PermissionStatus } from '../../services/permissionManager';
import { PermissionEducationModal } from '../../components/PermissionEducationModal';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { firebaseDb } from '../../services/firebase';

export default function LiveTrackingScreen({ navigation, route: paramRoute }: any) {
  const { routes, stops } = useAppStore();
  const [selectedRouteId, setSelectedRouteId] = useState<string>('route_10a');
  const [routeTrips, setRouteTrips] = useState<Trip[]>([]);
  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(false);

  // Picker visibility
  const [showRoutePicker, setShowRoutePicker] = useState(false);

  // Permission states
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [showEducationModal, setShowEducationModal] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<PermissionStatus>('undetermined');

  // Load params if navigated from route planner
  useEffect(() => {
    const params = paramRoute?.params;
    if (params?.tripId) {
      // Find route belonging to this trip
      const { trips } = useAppStore.getState();
      const tripObj = trips.find(t => t.tripId === params.tripId);
      if (tripObj) {
        setSelectedRouteId(tripObj.routeId);
        setSelectedTrip(tripObj);
      }
    }
  }, [paramRoute]);

  // Query-based subscriber listener to active buses on the selected route ONLY
  useEffect(() => {
    if (!selectedRouteId) return;
    
    setLoading(true);
    const q = query(
      collection(firebaseDb, 'trips'),
      where('routeId', '==', selectedRouteId),
      where('status', '==', 'active')
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      const items = snap.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any as Trip[];
      setRouteTrips(items);
      setLoading(false);
      
      // Auto select first active trip if none selected or if selected is no longer active
      if (items.length > 0) {
        const stillActive = items.find(t => t.tripId === selectedTrip?.tripId);
        if (!stillActive) {
          setSelectedTrip(items[0]);
        } else {
          setSelectedTrip(stillActive);
        }
      } else {
        setSelectedTrip(null);
      }
    }, (err) => {
      console.warn("Failed to subscribe to route active trips:", err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [selectedRouteId]);

  const handleLocateMe = async () => {
    const status = await permissionManager.checkPermission('location');
    setPermissionStatus(status);
    if (status === 'granted') {
      await locateUser();
    } else {
      setShowEducationModal(true);
    }
  };

  const locateUser = async () => {
    try {
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced
      });
      setUserLocation({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude
      });
    } catch (err) {
      console.warn("Failed to get current position:", err);
    }
  };

  const handleConfirmPermission = async () => {
    setShowEducationModal(false);
    const status = await permissionManager.requestPermission('location');
    setPermissionStatus(status);
    if (status === 'granted') {
      await locateUser();
    }
  };

  const handleOpenSettings = async () => {
    setShowEducationModal(false);
    await permissionManager.openSettings();
  };

  const getRouteDetails = (routeId: string): Route | undefined => {
    return routes.find(r => r.routeId === routeId);
  };

  const handleSelectTrip = (trip: Trip) => {
    setSelectedTrip(trip);
  };

  // Helper to compute directional bearing angle descriptions
  const getBearingDescription = (angle: number): string => {
    const normalized = ((angle % 360) + 360) % 360;
    if (normalized >= 337.5 || normalized < 22.5) return 'East';
    if (normalized >= 22.5 && normalized < 67.5) return 'North-East';
    if (normalized >= 67.5 && normalized < 112.5) return 'North';
    if (normalized >= 112.5 && normalized < 157.5) return 'North-West';
    if (normalized >= 157.5 && normalized < 202.5) return 'West';
    if (normalized >= 202.5 && normalized < 247.5) return 'South-West';
    if (normalized >= 247.5 && normalized < 292.5) return 'South';
    return 'South-East';
  };

  // Compute live metadata for selected active bus
  const getTripMetadata = (trip: Trip, routeInfo: Route) => {
    const { latitude, longitude, speed, timestamp } = trip.currentLocation;

    if (!routeInfo.stops || routeInfo.stops.length < 2) {
      return {
        nextStopName: 'N/A',
        completionPercentage: 0,
        etaMins: 3,
        directionLabel: 'N/A',
        crowdLevel: 'Low',
        lastUpdated: new Date(timestamp).toLocaleTimeString()
      };
    }

    let closestStopIdx = 0;
    let minDistance = Infinity;
    
    const routeStops = routeInfo.stops
      .map(id => stops.find(s => s.stopId === id))
      .filter(Boolean) as Stop[];

    routeStops.forEach((stop, idx) => {
      const dist = Math.sqrt(
        Math.pow(stop.latitude - latitude, 2) + Math.pow(stop.longitude - longitude, 2)
      );
      if (dist < minDistance) {
        minDistance = dist;
        closestStopIdx = idx;
      }
    });

    const nextStopIdx = closestStopIdx < routeStops.length - 1 ? closestStopIdx + 1 : closestStopIdx;
    const nextStop = routeStops[nextStopIdx];
    const completionPercentage = Math.round((closestStopIdx / (routeStops.length - 1)) * 100);

    let directionLabel = 'N/A';
    if (nextStop) {
      const dy = nextStop.latitude - latitude;
      const dx = nextStop.longitude - longitude;
      const angle = Math.atan2(dy, dx) * (180 / Math.PI);
      directionLabel = getBearingDescription(angle);
    }

    const { notifications } = useAppStore.getState();
    const { aiEngine } = require('../../services/aiEngine');
    const aiPrediction = aiEngine.predictBusArrival(
      trip,
      nextStop ? nextStop.stopId : '',
      stops,
      routes,
      notifications
    );

    return {
      nextStopName: aiPrediction.nextStopName,
      completionPercentage,
      etaMins: aiPrediction.etaMinutes,
      directionLabel,
      crowdLevel: aiPrediction.crowdLevel,
      lastUpdated: new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    };
  };

  const currentRoute = getRouteDetails(selectedRouteId);

  const headerRight = (
    <View style={styles.headerRightContainer}>
      <TouchableOpacity 
        onPress={handleLocateMe}
        activeOpacity={0.7}
        style={styles.locateBtn}
      >
        <Navigation size={14} color={Theme.Colors.primaryRed} style={styles.navigationIcon} />
      </TouchableOpacity>
      <View style={styles.autoUpdateBadge}>
        <RefreshCw size={12} color={Theme.Colors.primaryRed} style={styles.spinIcon} />
        <Text style={styles.autoUpdateText}>LIVE QUERY</Text>
      </View>
    </View>
  );

  return (
    <SafeContainer>
      {/* Header */}
      <KMTHeader
        title="Live Bus Tracking"
        showBack={true}
        onBackPress={() => navigation.goBack()}
        rightAction={headerRight}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Route Selector dropdown filter */}
        <View style={styles.routeSelectorBox}>
          <Text style={styles.routeSelectorLabel}>Target Route Subscription</Text>
          <TouchableOpacity
            onPress={() => setShowRoutePicker(!showRoutePicker)}
            activeOpacity={0.8}
            style={styles.pickerSelectorBtn}
          >
            <Text style={styles.pickerSelectorText}>
              {currentRoute ? `Route ${currentRoute.routeNumber} (${currentRoute.source.split(' ')[0]} → ${currentRoute.destination.split(' ')[0]})` : 'Select Route'}
            </Text>
            <Text style={styles.pickerSelectorChange}>Filter</Text>
          </TouchableOpacity>

          {showRoutePicker && (
            <View style={styles.dropdown}>
              {routes.map(r => (
                <TouchableOpacity
                  key={r.routeId}
                  onPress={() => {
                    setSelectedRouteId(r.routeId);
                    setShowRoutePicker(false);
                  }}
                  activeOpacity={0.7}
                  style={[
                    styles.dropdownItem,
                    selectedRouteId === r.routeId && styles.dropdownItemActive
                  ]}
                >
                  <Text style={[
                    styles.dropdownItemText,
                    selectedRouteId === r.routeId && styles.dropdownItemTextActive
                  ]}>
                    Route {r.routeNumber} • {r.source} to {r.destination}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* The Interactive Map */}
        <View style={styles.mapContainer}>
          <InteractiveMap
            stops={stops}
            activeTrips={routeTrips}
            selectedTrip={selectedTrip}
            routes={routes.filter(r => r.routeId === selectedRouteId)}
            onSelectTrip={handleSelectTrip}
            userLocation={userLocation}
          />
        </View>

        {/* Selected Bus Info Card with real-time indicators */}
        {selectedTrip && currentRoute ? (
          (() => {
            const meta = getTripMetadata(selectedTrip, currentRoute);
            return (
              <KMTCard style={styles.selectedCard} elevation="md">
                <View style={styles.selectedHeader}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.badgeRow}>
                      <Text style={styles.busBadge}>
                        Bus {currentRoute.routeNumber}
                      </Text>
                      <Text style={styles.plateText}>
                        {selectedTrip.busId.replace('bus_', 'Plate #').toUpperCase()}
                      </Text>
                      {/* AI Predicted Crowd badge */}
                      <View style={[
                        styles.crowdBadge,
                        meta.crowdLevel.toLowerCase() === 'high' && styles.crowdHigh,
                        meta.crowdLevel.toLowerCase() === 'medium' && styles.crowdMedium,
                        meta.crowdLevel.toLowerCase() === 'low' && styles.crowdLow,
                      ]}>
                        <Text style={[
                          styles.crowdText,
                          meta.crowdLevel.toLowerCase() === 'high' && styles.textRed,
                          meta.crowdLevel.toLowerCase() === 'medium' && styles.textGold,
                          meta.crowdLevel.toLowerCase() === 'low' && styles.textGreen,
                        ]}>
                          AI Crowd: {meta.crowdLevel}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.routeText}>
                      {currentRoute.source} → {currentRoute.destination}
                    </Text>
                  </View>
                  <View style={styles.speedContainer}>
                    <Text style={styles.speedVal}>{selectedTrip.currentLocation.speed} km/h</Text>
                    <Text style={styles.speedLabel}>Live Speed</Text>
                  </View>
                </View>

                {/* Progress bar of trip */}
                <View style={styles.progressBarSection}>
                  <View style={styles.progressBarHeader}>
                    <Text style={styles.progressLabel}>Route Completed</Text>
                    <Text style={styles.progressVal}>{meta.completionPercentage}%</Text>
                  </View>
                  <View style={styles.progressBarBackground}>
                    <View style={[styles.progressBarFill, { width: `${meta.completionPercentage}%` }]} />
                  </View>
                </View>

                {/* Details list info */}
                <View style={styles.indicatorsGrid}>
                  <View style={styles.indicatorItem}>
                    <MapPin size={16} color={Theme.Colors.primaryRed} />
                    <View style={styles.indicatorTextCol}>
                      <Text style={styles.indicatorLabel}>Next Stop</Text>
                      <Text style={styles.indicatorValue} numberOfLines={1}>{meta.nextStopName}</Text>
                    </View>
                  </View>

                  <View style={styles.indicatorItem}>
                    <Clock size={16} color={Theme.Colors.primaryGreen} />
                    <View style={styles.indicatorTextCol}>
                      <Text style={styles.indicatorLabel}>ETA to Next Stop</Text>
                      <Text style={[styles.indicatorValue, { color: Theme.Colors.primaryGreen }]}>
                        ~{meta.etaMins} Mins
                      </Text>
                    </View>
                  </View>

                  <View style={styles.indicatorItem}>
                    <ArrowUpRight size={16} color={Theme.Colors.secondaryGold} />
                    <View style={styles.indicatorTextCol}>
                      <Text style={styles.indicatorLabel}>Heading Direction</Text>
                      <Text style={styles.indicatorValue}>{meta.directionLabel}</Text>
                    </View>
                  </View>

                  <View style={styles.indicatorItem}>
                    <Users size={16} color={Theme.Colors.textSecondary} />
                    <View style={styles.indicatorTextCol}>
                      <Text style={styles.indicatorLabel}>Last GPS Sync</Text>
                      <Text style={styles.indicatorValue}>{meta.lastUpdated}</Text>
                    </View>
                  </View>
                </View>
              </KMTCard>
            );
          })()
        ) : (
          <KMTCard style={styles.noSelectedCard} elevation="sm">
            {loading ? (
              <ActivityIndicator color={Theme.Colors.primaryRed} size="large" />
            ) : (
              <>
                <Info size={28} color={Theme.Colors.textMuted} />
                <Text style={styles.noSelectedText}>No active buses running on this route</Text>
              </>
            )}
          </KMTCard>
        )}

        {/* List of all Active Buses on the selected route */}
        <Text style={styles.sectionTitle}>Buses on Selected Route</Text>
        {routeTrips.length === 0 ? (
          <KMTEmptyState
            title="No Buses Active"
            description="No active buses currently publishing live tracking data on this route."
            icon={<Navigation size={28} color={Theme.Colors.textMuted} />}
          />
        ) : (
          routeTrips.map((trip) => {
            const isSelected = selectedTrip?.tripId === trip.tripId;
            return (
              <KMTCard
                key={trip.tripId}
                onPress={() => handleSelectTrip(trip)}
                style={[
                  styles.tripCard,
                  isSelected && styles.tripCardSelected
                ]}
                elevation="sm"
              >
                <View style={styles.tripCardLeft}>
                  <View style={[
                    styles.tripIconBox,
                    isSelected ? styles.tripIconBoxSelected : styles.tripIconBoxInactive
                  ]}>
                    <Navigation size={18} color={isSelected ? "#FFFFFF" : Theme.Colors.textSecondary} />
                  </View>
                  <View style={styles.tripInfo}>
                    <View style={styles.tripTitleRow}>
                      <Text style={styles.tripBusName}>Bus {currentRoute?.routeNumber}</Text>
                      <Text style={styles.tripPlate}>({trip.busId.toUpperCase()})</Text>
                    </View>
                    <Text style={styles.tripDest} numberOfLines={1}>
                      Speed: {trip.currentLocation.speed} km/h • {trip.passengerCount} aboard
                    </Text>
                  </View>
                </View>
                {trip.occupancy && (
                  <View style={[
                    styles.occupancyBadge,
                    trip.occupancy === 'low' && { backgroundColor: '#F0FDF4', borderColor: '#DCFCE7' },
                    trip.occupancy === 'medium' && { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
                    trip.occupancy === 'high' && { backgroundColor: '#FEF2F2', borderColor: '#FEE2E2' }
                  ]}>
                    <Text style={[
                      styles.occupancyBadgeText,
                      trip.occupancy === 'low' && { color: '#15803D' },
                      trip.occupancy === 'medium' && { color: '#B45309' },
                      trip.occupancy === 'high' && { color: '#B91C1C' }
                    ]}>
                      {trip.occupancy.toUpperCase()}
                    </Text>
                  </View>
                )}
              </KMTCard>
            );
          })
        )}
      </ScrollView>

      {/* Permission Explanation Modal */}
      <PermissionEducationModal
        visible={showEducationModal}
        type="location"
        status={permissionStatus}
        onCancel={() => setShowEducationModal(false)}
        onConfirm={handleConfirmPermission}
        onOpenSettings={handleOpenSettings}
      />
    </SafeContainer>
  );
}

const styles = StyleSheet.create({
  headerRightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locateBtn: {
    padding: 6,
    backgroundColor: '#FFF5F5',
    borderColor: '#FEE2E2',
    borderWidth: 1,
    borderRadius: Theme.BorderRadius.round,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Theme.Spacing.xs,
  },
  navigationIcon: {
    transform: [{ rotate: '45deg' }],
  },
  autoUpdateBadge: {
    backgroundColor: '#FFF5F5',
    borderColor: '#FEE2E2',
    borderWidth: 1,
    paddingHorizontal: Theme.Spacing.sm,
    paddingVertical: 4,
    borderRadius: Theme.BorderRadius.round,
    flexDirection: 'row',
    alignItems: 'center',
  },
  spinIcon: {
    marginRight: Theme.Spacing.xs,
  },
  autoUpdateText: {
    color: Theme.Colors.primaryRed,
    fontWeight: '800',
    fontSize: 9,
  },
  scrollContent: {
    paddingHorizontal: Theme.Spacing.lg,
    paddingTop: Theme.Spacing.md,
    paddingBottom: Theme.Spacing.xl,
    backgroundColor: Theme.Colors.background,
  },
  routeSelectorBox: {
    marginBottom: Theme.Spacing.md,
  },
  routeSelectorLabel: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: Theme.Colors.textSecondary,
    marginBottom: 4,
  },
  pickerSelectorBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: 48,
    borderWidth: 1.5,
    borderColor: Theme.Colors.border,
    borderRadius: Theme.BorderRadius.md,
    paddingHorizontal: Theme.Spacing.md,
    backgroundColor: '#FFFFFF',
  },
  pickerSelectorText: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
  },
  pickerSelectorChange: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.primaryGreen,
  },
  dropdown: {
    backgroundColor: '#FFFFFF',
    borderColor: Theme.Colors.border,
    borderWidth: 1.5,
    borderRadius: Theme.BorderRadius.md,
    marginTop: Theme.Spacing.xs,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  dropdownItem: {
    paddingVertical: Theme.Spacing.sm,
    paddingHorizontal: Theme.Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  dropdownItemActive: {
    backgroundColor: '#FFF5F5',
  },
  dropdownItemText: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textSecondary,
  },
  dropdownItemTextActive: {
    color: Theme.Colors.primaryRed,
    fontWeight: Theme.Typography.fontWeightBold,
  },
  mapContainer: {
    height: 260,
    borderRadius: Theme.BorderRadius.lg,
    overflow: 'hidden',
    marginBottom: Theme.Spacing.md,
    borderWidth: 1,
    borderColor: Theme.Colors.border,
  },
  selectedCard: {
    padding: Theme.Spacing.lg,
    marginBottom: Theme.Spacing.md,
  },
  selectedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Theme.Spacing.sm,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  busBadge: {
    backgroundColor: Theme.Colors.primaryRed,
    color: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Theme.BorderRadius.sm,
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: '900',
    marginRight: Theme.Spacing.sm,
  },
  plateText: {
    fontSize: 9,
    fontWeight: '700',
    color: Theme.Colors.textMuted,
  },
  routeText: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    marginTop: 6,
  },
  speedContainer: {
    alignItems: 'flex-end',
  },
  speedVal: {
    fontSize: Theme.Typography.fontSizeMd,
    fontWeight: '900',
    color: Theme.Colors.primaryRed,
  },
  speedLabel: {
    fontSize: 8,
    color: Theme.Colors.textMuted,
    fontWeight: '600',
    marginTop: 2,
  },
  progressBarSection: {
    marginBottom: Theme.Spacing.md,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingTop: Theme.Spacing.sm,
  },
  progressBarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  progressLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: Theme.Colors.textSecondary,
    textTransform: 'uppercase',
  },
  progressVal: {
    fontSize: 10,
    fontWeight: '900',
    color: Theme.Colors.primaryGreen,
  },
  progressBarBackground: {
    height: 6,
    backgroundColor: '#E5E7EB',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Theme.Colors.primaryGreen,
    borderRadius: 3,
  },
  indicatorsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Theme.Spacing.sm,
  },
  indicatorItem: {
    width: '47%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    padding: 8,
    borderRadius: Theme.BorderRadius.md,
    borderWidth: 1,
    borderColor: '#EEF2F6',
  },
  indicatorTextCol: {
    marginLeft: 6,
    flex: 1,
  },
  indicatorLabel: {
    fontSize: 8,
    fontWeight: '700',
    color: Theme.Colors.textMuted,
    textTransform: 'uppercase',
  },
  indicatorValue: {
    fontSize: 9,
    fontWeight: '800',
    color: Theme.Colors.textPrimary,
    marginTop: 2,
  },
  noSelectedCard: {
    padding: Theme.Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Theme.Spacing.md,
    minHeight: 120,
  },
  noSelectedText: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textMuted,
    fontWeight: Theme.Typography.fontWeightBold,
    marginTop: Theme.Spacing.sm,
    textAlign: 'center',
  },
  sectionTitle: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    color: Theme.Colors.textSecondary,
    marginTop: Theme.Spacing.md,
    marginBottom: Theme.Spacing.sm,
    letterSpacing: 0.5,
  },
  tripCard: {
    padding: Theme.Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Theme.Spacing.sm,
  },
  tripCardSelected: {
    borderColor: Theme.Colors.primaryRed,
    backgroundColor: '#FFF5F5',
  },
  tripCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  tripIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tripIconBoxSelected: {
    backgroundColor: Theme.Colors.primaryRed,
  },
  tripIconBoxInactive: {
    backgroundColor: '#F3F4F6',
  },
  tripInfo: {
    marginLeft: Theme.Spacing.sm,
    flex: 1,
  },
  tripTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tripBusName: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
  },
  tripPlate: {
    fontSize: 8,
    color: Theme.Colors.textMuted,
    marginLeft: 4,
    fontWeight: '600',
  },
  tripDest: {
    fontSize: 9,
    color: Theme.Colors.textSecondary,
    marginTop: 2,
  },
  occupancyBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
  },
  occupancyBadgeText: {
    fontSize: 8,
    fontWeight: '900',
  },
  crowdBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    marginLeft: 6,
  },
  crowdHigh: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FEE2E2',
  },
  crowdMedium: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  crowdLow: {
    backgroundColor: '#F0FDF4',
    borderColor: '#DCFCE7',
  },
  crowdText: {
    fontSize: 8,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  textGreen: {
    color: '#15803D',
  },
  textGold: {
    color: '#B45309',
  },
  textRed: {
    color: '#B91C1C',
  },
});

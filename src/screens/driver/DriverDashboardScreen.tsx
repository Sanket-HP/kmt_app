import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, TextInput, Alert, ActivityIndicator } from 'react-native';
import { useAppStore } from '../../store/appStore';
import { Play, Pause, Square, MapPin, Users, LogOut, ShieldCheck, AlertTriangle, LifeBuoy, ShieldAlert, CheckCircle2 } from 'lucide-react-native';
import { SafeContainer, KMTHeader, KMTCard, KMTButton } from '../../components/DesignSystem';
import { Theme } from '../../theme/theme';
import * as Location from 'expo-location';

export default function DriverDashboardScreen({ navigation }: any) {
  const { 
    currentUser, 
    logoutUser, 
    buses, 
    routes, 
    trips, 
    activeDriverTripId, 
    startDriverTrip, 
    pauseDriverTrip, 
    resumeDriverTrip, 
    endDriverTrip,
    reportVehicleBreakdown,
    updateOccupancyLevel,
    triggerEmergencySos
  } = useAppStore();

  const [selectedBusId, setSelectedBusId] = useState<string>('');
  const [selectedRouteId, setSelectedRouteId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [locationSubscription, setLocationSubscription] = useState<any>(null);
  
  // Breakdown Modal state
  const [breakdownModalVisible, setBreakdownModalVisible] = useState(false);
  const [breakdownReason, setBreakdownReason] = useState('');

  // GPS Configurable interval (seconds)
  const [gpsInterval, setGpsInterval] = useState<number>(5);

  // Driver AI telemetry states
  const [speedingCount, setSpeedingCount] = useState(0);
  const [deviationCount, setDeviationCount] = useState(0);
  const [prolongedStopCount, setProlongedStopCount] = useState(0);
  const [performanceScore, setPerformanceScore] = useState(100);

  const [speedingAlert, setSpeedingAlert] = useState(false);
  const [deviationAlert, setDeviationAlert] = useState(false);
  const [prolongedStopAlert, setProlongedStopAlert] = useState(false);

  const activeTrip = trips.find(t => t.tripId === activeDriverTripId);

  // Set default values when buses/routes load
  useEffect(() => {
    const activeBuses = buses.filter(b => b.status === 'active' && !trips.some(t => t.status === 'active' && t.busId === b.busId));
    if (activeBuses.length > 0 && !selectedBusId) {
      setSelectedBusId(activeBuses[0].busId);
    }
    if (routes.length > 0 && !selectedRouteId) {
      setSelectedRouteId(routes[0].routeId);
    }
  }, [buses, routes, trips]);

  // Restart GPS watcher if interval is changed during active trip
  useEffect(() => {
    if (activeDriverTripId && activeTrip && activeTrip.status === 'active') {
      restartGpsWatcher();
    }
  }, [gpsInterval]);

  const processGpsLocationUpdate = async (loc: any, tripId: string) => {
    try {
      const state = useAppStore.getState();
      if (state.activeDriverTripId === tripId) {
        const speedKmh = Math.round((loc.coords.speed || 0) * 3.6);
        
        // AI: Speeding detection
        const isSpeeding = speedKmh > 60;
        let currentSpeedingCount = speedingCount;
        if (isSpeeding) {
          currentSpeedingCount += 1;
          setSpeedingCount(currentSpeedingCount);
          const { monitoringService } = require('../../services/monitoringService');
          await monitoringService.logEvent('gps_error', `Driver Speed Alert: Speeding detected at ${speedKmh} km/h`);
        }

        // AI: Route deviation detection
        let isDeviated = false;
        let minDistance = 0;
        const currentRoute = state.routes.find(r => r.routeId === selectedRouteId);
        if (currentRoute) {
          const { getDistanceKm } = require('../../services/aiEngine');
          const routeStopsDocs = state.stops.filter(s => currentRoute.stops.includes(s.stopId));
          minDistance = 999;
          for (const stop of routeStopsDocs) {
            const dist = getDistanceKm(loc.coords.latitude, loc.coords.longitude, stop.latitude, stop.longitude);
            if (dist < minDistance) {
              minDistance = dist;
            }
          }
          isDeviated = minDistance > 1.5;
        }
        
        let currentDeviationCount = deviationCount;
        if (isDeviated) {
          currentDeviationCount += 1;
          setDeviationCount(currentDeviationCount);
          const { monitoringService } = require('../../services/monitoringService');
          await monitoringService.logEvent('gps_error', `Driver Route Deviation Alert: Bus is off-route by ${minDistance.toFixed(2)} km`);
        }

        // AI: Prolonged stop detection
        let currentProlongedStopCount = prolongedStopCount;
        if (speedKmh === 0) {
          currentProlongedStopCount += 1;
          setProlongedStopCount(currentProlongedStopCount);
        } else {
          setProlongedStopCount(0);
          currentProlongedStopCount = 0;
        }

        // AI behavior analysis using the common engine
        const { aiEngine } = require('../../services/aiEngine');
        const telemetry = {
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
          speed: speedKmh,
          timestamp: loc.timestamp
        };

        const aiResult = aiEngine.analyzeDriverBehavior(
          telemetry,
          currentRoute || { stops: [] },
          state.stops,
          {
            speeding: currentSpeedingCount,
            deviations: currentDeviationCount,
            prolongedStops: currentProlongedStopCount > 3 ? 1 : 0
          }
        );

        setSpeedingAlert(aiResult.speedingAlert);
        setDeviationAlert(aiResult.deviationAlert);
        setProlongedStopAlert(aiResult.prolongedStopAlert);
        setPerformanceScore(aiResult.performanceScore);

        const { firestoreService } = require('../../services/firestoreService');
        await firestoreService.updateDoc('trips', tripId, {
          currentLocation: {
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
            speed: speedKmh,
            timestamp: loc.timestamp
          }
        });
      }
    } catch (err) {
      console.warn("Failed to process GPS telemetry update:", err);
    }
  };

  const restartGpsWatcher = async () => {
    if (locationSubscription) {
      locationSubscription.remove();
    }
    try {
      const tripId = activeDriverTripId;
      if (!tripId) return;
      
      const sub = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: gpsInterval * 1000,
          distanceInterval: 5,
        },
        async (loc) => {
          await processGpsLocationUpdate(loc, tripId);
        }
      );
      setLocationSubscription(sub);
    } catch (e) {
      console.warn("Failed to restart GPS watcher:", e);
    }
  };

  const handleStartTrip = async () => {
    if (!selectedBusId || !selectedRouteId) {
      Alert.alert("Assignment Error", "Please select both a vehicle bus and target route.");
      return;
    }
    setLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert("Permissions Required", "Location permissions are required to start route duty and broadcast GPS telemetry.");
        setLoading(false);
        return;
      }

      setSpeedingCount(0);
      setDeviationCount(0);
      setProlongedStopCount(0);
      setPerformanceScore(100);
      setSpeedingAlert(false);
      setDeviationAlert(false);
      setProlongedStopAlert(false);

      const tripId = await startDriverTrip(selectedBusId, selectedRouteId);
      
      const sub = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: gpsInterval * 1000,
          distanceInterval: 5,
        },
        async (loc) => {
          await processGpsLocationUpdate(loc, tripId);
        }
      );
      setLocationSubscription(sub);
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to start trip");
    } finally {
      setLoading(false);
    }
  };

  const handleEndTrip = async () => {
    setLoading(true);
    try {
      if (locationSubscription) {
        locationSubscription.remove();
        setLocationSubscription(null);
      }
      await endDriverTrip();
      Alert.alert("Success", "Trip completed and ended successfully!");
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to end trip");
    } finally {
      setLoading(false);
    }
  };

  // SOS Emergency Trigger
  const handleSOS = async () => {
    Alert.alert(
      "CONFIRM DRIVER SOS",
      "This will immediately report a high-priority emergency status at your current GPS location to KMT Control. Confirm SOS?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "CONFIRM SOS",
          style: "destructive",
          onPress: async () => {
            setLoading(true);
            try {
              let lat = 16.7026;
              let lng = 74.2400;
              try {
                const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
                lat = loc.coords.latitude;
                lng = loc.coords.longitude;
              } catch (e) {
                console.warn("Failed to resolve GPS for SOS, using CBS default coordinates.");
              }
              await triggerEmergencySos(lat, lng);
              Alert.alert("Emergency Broadcasted", "Your live distress signal was transmitted successfully. Emergency rescue team dispatched.");
            } catch (err: any) {
              Alert.alert("SOS Failed", err.message || "Distress signal failed to deliver.");
            } finally {
              setLoading(false);
            }
          }
        }
      ]
    );
  };

  // Occupancy update handler
  const handleUpdateOccupancy = async (level: 'low' | 'medium' | 'high') => {
    if (!activeDriverTripId) return;
    const success = await updateOccupancyLevel(activeDriverTripId, level);
    if (success) {
      Alert.alert("Success", `Occupancy status updated to ${level.toUpperCase()}`);
    }
  };

  // Vehicle Breakdown Handler
  const handleReportBreakdown = async () => {
    if (!activeDriverTripId || !activeTrip) return;
    if (!breakdownReason.trim()) {
      Alert.alert("Validation Error", "Please provide a description of the mechanical breakdown.");
      return;
    }
    
    setLoading(true);
    setBreakdownModalVisible(false);
    
    if (locationSubscription) {
      locationSubscription.remove();
      setLocationSubscription(null);
    }

    const success = await reportVehicleBreakdown(activeDriverTripId, activeTrip.busId, breakdownReason);
    setLoading(false);
    setBreakdownReason('');

    if (success) {
      Alert.alert("Breakdown Registered", "The active trip was halted, bus status set to maintenance, and passengers were notified of service delay.");
    } else {
      Alert.alert("Error", "Failed to submit breakdown status.");
    }
  };

  // Safety cleanup on logout
  const handleLogout = async () => {
    if (locationSubscription) {
      locationSubscription.remove();
      setLocationSubscription(null);
    }
    await logoutUser();
  };

  const headerRight = (
    <TouchableOpacity 
      onPress={handleLogout}
      activeOpacity={0.7}
      style={styles.logoutBtn}
    >
      <LogOut size={20} color={Theme.Colors.primaryRed} />
    </TouchableOpacity>
  );

  // Filter unoccupied active buses
  const activeBuses = buses.filter(b => b.status === 'active' && (!trips.some(t => t.status === 'active' && t.busId === b.busId) || b.busId === activeTrip?.busId));

  return (
    <SafeContainer>
      {/* Header */}
      <KMTHeader
        title={currentUser?.name || 'KMT Driver'}
        subtitle="Driver Portal"
        showLogo={true}
        rightAction={headerRight}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {activeTrip ? (
          // ACTIVE TRIP INTERFACE
          <View style={styles.activeContainer}>
            {/* Active Status Card */}
            <View style={[
              styles.statusBanner,
              activeTrip.status === 'breakdown' && { backgroundColor: Theme.Colors.primaryRed }
            ]}>
              <View style={styles.statusHeader}>
                <Text style={styles.statusTitle}>ON TRIP DUTY</Text>
                <View style={styles.activeBadge}>
                  <View style={[
                    styles.pulseDot,
                    activeTrip.status === 'paused' && { backgroundColor: Theme.Colors.secondaryGold },
                    activeTrip.status === 'breakdown' && { backgroundColor: '#FCA5A5' }
                  ]} />
                  <Text style={styles.activeBadgeText}>{activeTrip.status}</Text>
                </View>
              </View>

              <Text style={styles.bannerLabel}>Assigned Vehicle</Text>
              <Text style={styles.bannerBusVal}>
                {buses.find(b => b.busId === activeTrip.busId)?.busNumber || 'N/A'}
              </Text>

              <Text style={styles.bannerLabel}>Current Route</Text>
              <Text style={styles.bannerRouteVal}>
                Bus {routes.find(r => r.routeId === activeTrip.routeId)?.routeNumber || 'N/A'} • {routes.find(r => r.routeId === activeTrip.routeId)?.source} to {routes.find(r => r.routeId === activeTrip.routeId)?.destination}
              </Text>
            </View>

            {/* Configurable GPS Interval Card */}
            <KMTCard style={styles.configCard} elevation="sm">
              <Text style={styles.configTitle}>GPS Broadcast Interval</Text>
              <View style={styles.intervalGrid}>
                {[5, 15, 30].map((sec) => (
                  <TouchableOpacity
                    key={sec}
                    onPress={() => setGpsInterval(sec)}
                    style={[
                      styles.intervalBtn,
                      gpsInterval === sec ? styles.intervalBtnActive : styles.intervalBtnInactive
                    ]}
                  >
                    <Text style={[
                      styles.intervalBtnText,
                      gpsInterval === sec ? styles.textWhite : styles.textSecondary
                    ]}>
                      {sec} Seconds
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </KMTCard>

            {/* GPS Telemetry */}
            <KMTCard style={styles.telemetryCard} elevation="sm">
              <View style={styles.telemetryHeader}>
                <View style={styles.telemetryTitleRow}>
                  <MapPin size={20} color={Theme.Colors.primaryRed} />
                  <Text style={styles.telemetryTitle}>Live Telemetry Broadcast</Text>
                </View>
                <View style={styles.transmittingBadge}>
                  <Text style={styles.transmittingText}>Transmitting {gpsInterval}s</Text>
                </View>
              </View>

              <View style={styles.gpsGrid}>
                <View style={styles.gpsCol}>
                  <Text style={styles.gpsLabel}>Latitude</Text>
                  <Text style={styles.gpsValue}>
                    {activeTrip.currentLocation.latitude.toFixed(5)}
                  </Text>
                </View>
                <View style={styles.gpsCol}>
                  <Text style={styles.gpsLabel}>Longitude</Text>
                  <Text style={styles.gpsValue}>
                    {activeTrip.currentLocation.longitude.toFixed(5)}
                  </Text>
                </View>
                <View style={[styles.gpsCol, styles.alignEnd]}>
                  <Text style={styles.gpsLabel}>Avg Speed</Text>
                  <Text style={styles.gpsSpeed}>
                    {activeTrip.currentLocation.speed} km/h
                  </Text>
                </View>
              </View>

              <View style={styles.passengersBox}>
                <Users size={20} color={Theme.Colors.textSecondary} />
                <View style={styles.passengersInfo}>
                  <Text style={styles.passengersLabel}>Passengers Aboard (Conductor Synced)</Text>
                  <Text style={styles.passengersCount}>{activeTrip.passengerCount} Persons</Text>
                </View>
              </View>
            </KMTCard>

            {/* AI Operations Assistant Card */}
            <KMTCard style={styles.aiCard} elevation="sm">
              <View style={styles.aiHeader}>
                <ShieldAlert size={20} color={Theme.Colors.primaryGreen} />
                <Text style={styles.aiTitle}>AI Operations Assistant</Text>
              </View>

              <View style={styles.aiScoreRow}>
                <View style={styles.aiScoreCircle}>
                  <Text style={[
                    styles.aiScoreText,
                    performanceScore > 85 ? styles.textGreen : performanceScore > 70 ? styles.textGold : styles.textRed
                  ]}>
                    {performanceScore}
                  </Text>
                  <Text style={styles.aiScoreMax}>/100</Text>
                </View>
                <View style={styles.aiScoreLabelContainer}>
                  <Text style={styles.aiScoreHeading}>Safety & Performance Score</Text>
                  <Text style={[
                    styles.aiScoreSubheading,
                    performanceScore > 85 ? styles.badgeTextGreen : performanceScore > 70 ? styles.badgeTextGold : styles.badgeTextRed
                  ]}>
                    {performanceScore > 85 ? 'Excellent' : performanceScore > 70 ? 'Satisfactory' : 'Needs Correction'}
                  </Text>
                </View>
              </View>

              {/* Warnings & Banners */}
              {speedingAlert || deviationAlert || prolongedStopAlert ? (
                <View style={styles.aiAlertContainer}>
                  {speedingAlert && (
                    <View style={[styles.aiAlertBanner, styles.aiAlertDanger]}>
                      <AlertTriangle size={16} color="#FFFFFF" />
                      <Text style={styles.aiAlertText}>SPEED LIMIT VIOLATION: Slow down immediately!</Text>
                    </View>
                  )}
                  {deviationAlert && (
                    <View style={[styles.aiAlertBanner, styles.aiAlertWarning]}>
                      <AlertTriangle size={16} color="#FFFFFF" />
                      <Text style={styles.aiAlertText}>ROUTE DEVIATION: Off standard route polyline.</Text>
                    </View>
                  )}
                  {prolongedStopAlert && (
                    <View style={[styles.aiAlertBanner, styles.aiAlertInfo]}>
                      <AlertTriangle size={16} color="#FFFFFF" />
                      <Text style={styles.aiAlertText}>PROLONGED STOP: Unplanned delay detected.</Text>
                    </View>
                  )}
                </View>
              ) : (
                <View style={[styles.aiAlertBanner, styles.aiAlertSafe]}>
                  <CheckCircle2 size={16} color="#FFFFFF" />
                  <Text style={styles.aiAlertText}>Standard driving telemetry detected.</Text>
                </View>
              )}

              {/* Violations Grid */}
              <View style={styles.aiStatsGrid}>
                <View style={styles.aiStatCol}>
                  <Text style={styles.aiStatLabel}>Speeding</Text>
                  <Text style={styles.aiStatVal}>{speedingCount} times</Text>
                </View>
                <View style={styles.aiStatCol}>
                  <Text style={styles.aiStatLabel}>Deviations</Text>
                  <Text style={styles.aiStatVal}>{deviationCount} times</Text>
                </View>
                <View style={styles.aiStatCol}>
                  <Text style={styles.aiStatLabel}>Stopped</Text>
                  <Text style={styles.aiStatVal}>{prolongedStopCount} mins</Text>
                </View>
              </View>
            </KMTCard>

            {/* Occupancy updates */}
            <KMTCard style={styles.occupancyCard} elevation="sm">
              <Text style={styles.cardTitle}>Report Occupancy Level</Text>
              <View style={styles.occupancyGrid}>
                {(['low', 'medium', 'high'] as const).map((level) => {
                  const isActive = activeTrip.occupancy === level;
                  return (
                    <TouchableOpacity
                      key={level}
                      onPress={() => handleUpdateOccupancy(level)}
                      style={[
                        styles.occupancyBtn,
                        isActive ? styles.occupancyBtnActive : styles.occupancyBtnInactive
                      ]}
                      activeOpacity={0.7}
                    >
                      <Text style={[
                        styles.occupancyBtnText,
                        isActive ? styles.textWhite : styles.textSecondary
                      ]}>
                        {level.toUpperCase()}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </KMTCard>

            {/* Trip Action Controls */}
            <View style={styles.btnControls}>
              {activeTrip.status === 'active' ? (
                <KMTButton
                  title="Pause Route Tracking"
                  onPress={pauseDriverTrip}
                  variant="secondaryGold"
                  icon={<Pause size={18} color={Theme.Colors.textPrimary} />}
                  style={styles.actionBtn}
                />
              ) : (
                <KMTButton
                  title="Resume Route Tracking"
                  onPress={resumeDriverTrip}
                  variant="primaryGreen"
                  icon={<Play size={18} color="#FFFFFF" />}
                  style={styles.actionBtn}
                />
              )}

              {/* Report Breakdown */}
              <KMTButton
                title="Report Mechanical Breakdown"
                onPress={() => setBreakdownModalVisible(true)}
                variant="outline"
                icon={<AlertTriangle size={18} color={Theme.Colors.primaryRed} />}
                style={styles.breakdownBtn}
              />

              {/* End Trip */}
              <KMTButton
                title="End & Complete Trip"
                onPress={handleEndTrip}
                loading={loading}
                variant="danger"
                icon={<Square size={18} color="#FFFFFF" />}
                style={styles.actionBtn}
              />

              {/* SOS Emergency */}
              <KMTButton
                title="SEND DISTRESS SOS ALERT"
                onPress={handleSOS}
                variant="primaryRed"
                icon={<LifeBuoy size={18} color="#FFFFFF" />}
                style={styles.sosBtn}
              />
            </View>
          </View>
        ) : (
          // TRIP ASSIGNMENT / STANDBY INTERFACE
          <View style={styles.inactiveContainer}>
            <KMTCard style={styles.setupCard} elevation="md">
              <Text style={styles.setupTitle}>Start Active Duty Trip</Text>

              {/* Vehicle Selection */}
              <Text style={styles.label}>Select Assigned Bus</Text>
              <View style={styles.listContainer}>
                {activeBuses.map(b => {
                  const isSelected = selectedBusId === b.busId;
                  return (
                    <TouchableOpacity
                      key={b.busId}
                      onPress={() => setSelectedBusId(b.busId)}
                      activeOpacity={0.7}
                      style={[
                        styles.listItem,
                        isSelected && styles.listItemActive
                      ]}
                    >
                      <View>
                        <Text style={[styles.itemText, isSelected && styles.itemTextActive]}>
                          {b.busNumber}
                        </Text>
                        <Text style={styles.itemSubtext}>Status: {b.status}</Text>
                      </View>
                      {isSelected && <View style={styles.dot} />}
                    </TouchableOpacity>
                  );
                })}
                {activeBuses.length === 0 && (
                  <View style={styles.emptyItem}>
                    <Text style={styles.emptyItemText}>No active buses available for assignment.</Text>
                  </View>
                )}
              </View>

              {/* Route Selection */}
              <Text style={styles.label}>Select Assigned Route</Text>
              <View style={styles.listContainer}>
                {routes.map(r => {
                  const isSelected = selectedRouteId === r.routeId;
                  return (
                    <TouchableOpacity
                      key={r.routeId}
                      onPress={() => setSelectedRouteId(r.routeId)}
                      activeOpacity={0.7}
                      style={[
                        styles.listItem,
                        isSelected && styles.listItemActive
                      ]}
                    >
                      <View style={styles.routeItemInfo}>
                        <Text style={[styles.itemText, isSelected && styles.itemTextActive]}>
                          Bus Route {r.routeNumber}
                        </Text>
                        <Text style={styles.itemSubtext} numberOfLines={1}>
                          {r.source} → {r.destination}
                        </Text>
                      </View>
                      {isSelected && <View style={styles.dot} />}
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Start Trigger */}
              <KMTButton
                title="Start Route Duty"
                onPress={handleStartTrip}
                loading={loading}
                variant="primaryGreen"
                icon={<Play size={18} color="#FFFFFF" />}
                style={styles.startBtn}
              />
            </KMTCard>

            {/* Sandbox Notice */}
            <View style={styles.noticeBanner}>
              <ShieldCheck size={20} color="#C79100" style={styles.noticeIcon} />
              <View style={styles.noticeBody}>
                <Text style={styles.noticeTitle}>SIMULATION CONFIGURATION</Text>
                <Text style={styles.noticeText}>
                  Starting a route duty launches the live GPS publisher. Location coordinates will be updated dynamically at the set interval. Change user role in Profile to monitor on passenger live tracking!
                </Text>
              </View>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Vehicle Breakdown Reporting Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={breakdownModalVisible}
        onRequestClose={() => setBreakdownModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <KMTCard style={styles.modalContent} elevation="lg">
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Report Breakdown</Text>
              <TouchableOpacity onPress={() => setBreakdownModalVisible(false)}>
                <Square size={20} color={Theme.Colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <Text style={styles.modalLabel}>Breakdown Reason / Details</Text>
              <TextInput
                placeholder="E.g. Engine overheating, flat tire, brake issues..."
                placeholderTextColor={Theme.Colors.textMuted}
                value={breakdownReason}
                onChangeText={setBreakdownReason}
                multiline={true}
                numberOfLines={3}
                style={styles.textInputArea}
              />

              <KMTButton
                title="Submit Breakdown Alert"
                onPress={handleReportBreakdown}
                loading={loading}
                variant="danger"
                style={styles.modalSubmitBtn}
              />
            </View>
          </KMTCard>
        </View>
      </Modal>

      {loading && !breakdownModalVisible && (
        <View style={styles.globalLoader}>
          <ActivityIndicator size="large" color={Theme.Colors.primaryGreen} />
        </View>
      )}
    </SafeContainer>
  );
}

const styles = StyleSheet.create({
  logoutBtn: {
    padding: 10,
    backgroundColor: '#F3F4F6',
    borderRadius: Theme.BorderRadius.round,
  },
  scrollContent: {
    paddingHorizontal: Theme.Spacing.lg,
    paddingTop: Theme.Spacing.md,
    paddingBottom: Theme.Spacing.xl,
    backgroundColor: Theme.Colors.background,
  },
  activeContainer: {
    gap: Theme.Spacing.md,
  },
  statusBanner: {
    backgroundColor: Theme.Colors.primaryGreen,
    borderRadius: Theme.BorderRadius.lg,
    padding: Theme.Spacing.lg,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
  statusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Theme.Spacing.md,
  },
  statusTitle: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: Theme.Typography.fontSizeMd,
  },
  activeBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: Theme.Spacing.sm,
    paddingVertical: 4,
    borderRadius: Theme.BorderRadius.round,
    flexDirection: 'row',
    alignItems: 'center',
  },
  pulseDot: {
    width: 8,
    height: 8,
    backgroundColor: '#4ADE80',
    borderRadius: 4,
    marginRight: 6,
  },
  activeBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  bannerLabel: {
    color: '#E8F5E9',
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: Theme.Spacing.sm,
  },
  bannerBusVal: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '900',
    marginBottom: Theme.Spacing.xs,
  },
  bannerRouteVal: {
    color: '#FFFFFF',
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    lineHeight: 20,
    marginTop: 4,
  },
  configCard: {
    padding: Theme.Spacing.md,
  },
  configTitle: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    marginBottom: Theme.Spacing.sm,
  },
  intervalGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  intervalBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Theme.BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  intervalBtnActive: {
    backgroundColor: Theme.Colors.primaryGreen,
    borderColor: Theme.Colors.primaryGreen,
  },
  intervalBtnInactive: {
    backgroundColor: '#F9FAFB',
    borderColor: Theme.Colors.border,
  },
  intervalBtnText: {
    fontSize: 11,
    fontWeight: Theme.Typography.fontWeightBold,
  },
  textWhite: {
    color: '#FFFFFF',
  },
  textSecondary: {
    color: Theme.Colors.textSecondary,
  },
  telemetryCard: {
    padding: Theme.Spacing.lg,
  },
  telemetryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Theme.Spacing.md,
  },
  telemetryTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  telemetryTitle: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    marginLeft: Theme.Spacing.sm,
  },
  transmittingBadge: {
    backgroundColor: '#FFF5F5',
    paddingHorizontal: Theme.Spacing.sm,
    paddingVertical: 4,
    borderRadius: Theme.BorderRadius.sm,
  },
  transmittingText: {
    color: Theme.Colors.primaryRed,
    fontWeight: '800',
    fontSize: 9,
  },
  gpsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: Theme.Colors.border,
    paddingBottom: Theme.Spacing.md,
    marginBottom: Theme.Spacing.md,
  },
  gpsCol: {
    flex: 1,
  },
  alignEnd: {
    alignItems: 'flex-end',
  },
  gpsLabel: {
    color: Theme.Colors.textMuted,
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  gpsValue: {
    color: Theme.Colors.textSecondary,
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    marginTop: 4,
  },
  gpsSpeed: {
    color: Theme.Colors.primaryRed,
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: '900',
    marginTop: 4,
  },
  passengersBox: {
    backgroundColor: '#F9FAFB',
    borderColor: Theme.Colors.border,
    borderWidth: 1,
    borderRadius: Theme.BorderRadius.md,
    padding: Theme.Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
  },
  passengersInfo: {
    marginLeft: Theme.Spacing.md,
  },
  passengersLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: Theme.Colors.textMuted,
    textTransform: 'uppercase',
  },
  passengersCount: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    marginTop: 2,
  },
  occupancyCard: {
    padding: Theme.Spacing.md,
  },
  cardTitle: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    marginBottom: Theme.Spacing.sm,
  },
  occupancyGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  occupancyBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Theme.BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  occupancyBtnActive: {
    backgroundColor: Theme.Colors.primaryGreen,
    borderColor: Theme.Colors.primaryGreen,
  },
  occupancyBtnInactive: {
    backgroundColor: '#F9FAFB',
    borderColor: Theme.Colors.border,
  },
  occupancyBtnText: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: '900',
  },
  btnControls: {
    gap: Theme.Spacing.sm,
    marginTop: Theme.Spacing.xs,
  },
  actionBtn: {
    width: '100%',
  },
  breakdownBtn: {
    borderColor: Theme.Colors.primaryRed,
    backgroundColor: '#FFF5F5',
    width: '100%',
  },
  sosBtn: {
    backgroundColor: Theme.Colors.primaryRed,
    borderColor: Theme.Colors.primaryRed,
    width: '100%',
    height: 52,
    marginTop: Theme.Spacing.xs,
  },
  inactiveContainer: {
    gap: Theme.Spacing.lg,
  },
  setupCard: {
    padding: Theme.Spacing.lg,
  },
  setupTitle: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    marginBottom: Theme.Spacing.md,
  },
  listContainer: {
    backgroundColor: '#F9FAFB',
    borderColor: Theme.Colors.border,
    borderWidth: 1.5,
    borderRadius: Theme.BorderRadius.md,
    overflow: 'hidden',
    marginBottom: Theme.Spacing.md,
  },
  listItem: {
    padding: Theme.Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F6',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  listItemActive: {
    backgroundColor: '#FFF5F5',
  },
  itemText: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textSecondary,
  },
  itemTextActive: {
    color: Theme.Colors.primaryRed,
  },
  itemSubtext: {
    fontSize: 9,
    color: Theme.Colors.textMuted,
    marginTop: 2,
    textTransform: 'capitalize',
  },
  routeItemInfo: {
    flex: 1,
    marginRight: Theme.Spacing.sm,
  },
  dot: {
    width: 6,
    height: 6,
    backgroundColor: Theme.Colors.primaryRed,
    borderRadius: 3,
  },
  emptyItem: {
    padding: Theme.Spacing.md,
    alignItems: 'center',
  },
  emptyItemText: {
    color: Theme.Colors.textMuted,
    fontSize: Theme.Typography.fontSizeXs,
  },
  startBtn: {
    width: '100%',
    marginTop: Theme.Spacing.sm,
  },
  noticeBanner: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: Theme.BorderRadius.lg,
    padding: Theme.Spacing.md,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  noticeIcon: {
    marginTop: 2,
  },
  noticeBody: {
    marginLeft: Theme.Spacing.sm,
    flex: 1,
  },
  noticeTitle: {
    color: '#B45309',
    fontWeight: Theme.Typography.fontWeightBold,
    fontSize: 11,
  },
  noticeText: {
    color: '#D97706',
    fontSize: 10,
    lineHeight: 15,
    marginTop: 4,
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Theme.Spacing.lg,
  },
  modalContent: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    padding: Theme.Spacing.lg,
    borderRadius: Theme.BorderRadius.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    paddingBottom: Theme.Spacing.sm,
    marginBottom: Theme.Spacing.md,
  },
  modalTitle: {
    fontSize: Theme.Typography.fontSizeMd,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
  },
  modalBody: {
    gap: Theme.Spacing.sm,
  },
  modalLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: Theme.Colors.textSecondary,
    marginBottom: 2,
    letterSpacing: 0.5,
  },
  textInputArea: {
    borderWidth: 1.5,
    borderColor: Theme.Colors.border,
    borderRadius: Theme.BorderRadius.md,
    padding: Theme.Spacing.sm,
    fontSize: Theme.Typography.fontSizeSm,
    color: Theme.Colors.textPrimary,
    textAlignVertical: 'top',
    height: 80,
  },
  modalSubmitBtn: {
    marginTop: Theme.Spacing.sm,
  },
  globalLoader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 999,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: Theme.Colors.textSecondary,
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  aiCard: {
    padding: Theme.Spacing.lg,
    backgroundColor: '#FFFFFF',
    borderColor: '#E5E7EB',
    borderWidth: 1,
    borderRadius: Theme.BorderRadius.lg,
  },
  aiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.Spacing.sm,
    marginBottom: Theme.Spacing.md,
  },
  aiTitle: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
  },
  aiScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.Spacing.md,
    marginBottom: Theme.Spacing.md,
  },
  aiScoreCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 3,
    borderColor: Theme.Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
  },
  aiScoreText: {
    fontSize: Theme.Typography.fontSizeMd,
    fontWeight: '900',
  },
  aiScoreMax: {
    fontSize: 9,
    color: Theme.Colors.textMuted,
    marginTop: 6,
  },
  aiScoreLabelContainer: {
    flex: 1,
  },
  aiScoreHeading: {
    fontSize: 11,
    color: Theme.Colors.textMuted,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  aiScoreSubheading: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: '800',
    marginTop: 2,
  },
  textGreen: {
    color: Theme.Colors.primaryGreen,
  },
  textGold: {
    color: Theme.Colors.secondaryGold,
  },
  textRed: {
    color: Theme.Colors.primaryRed,
  },
  badgeTextGreen: {
    color: Theme.Colors.primaryGreen,
  },
  badgeTextGold: {
    color: Theme.Colors.secondaryGold,
  },
  badgeTextRed: {
    color: Theme.Colors.primaryRed,
  },
  aiAlertContainer: {
    gap: 8,
    marginBottom: Theme.Spacing.md,
  },
  aiAlertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Theme.Spacing.sm,
    borderRadius: Theme.BorderRadius.md,
    gap: Theme.Spacing.sm,
  },
  aiAlertDanger: {
    backgroundColor: Theme.Colors.primaryRed,
  },
  aiAlertWarning: {
    backgroundColor: Theme.Colors.secondaryGold,
  },
  aiAlertInfo: {
    backgroundColor: '#3B82F6',
  },
  aiAlertSafe: {
    backgroundColor: Theme.Colors.primaryGreen,
    marginBottom: Theme.Spacing.md,
  },
  aiAlertText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
    flex: 1,
  },
  aiStatsGrid: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: Theme.Colors.border,
    paddingTop: Theme.Spacing.sm,
    justifyContent: 'space-between',
  },
  aiStatCol: {
    alignItems: 'center',
    flex: 1,
  },
  aiStatLabel: {
    fontSize: 9,
    color: Theme.Colors.textMuted,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  aiStatVal: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textSecondary,
    marginTop: 2,
  },
});

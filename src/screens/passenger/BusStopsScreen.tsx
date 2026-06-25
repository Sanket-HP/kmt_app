import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Alert } from 'react-native';
import { useAppStore } from '../../store/appStore';
import { Stop, Route } from '../../types/database';
import { MapPin, Navigation, Info, Search } from 'lucide-react-native';
import { SafeContainer, KMTHeader, KMTCard } from '../../components/DesignSystem';
import { Theme } from '../../theme/theme';
import * as Location from 'expo-location';
import { permissionManager, PermissionStatus } from '../../services/permissionManager';
import { PermissionEducationModal } from '../../components/PermissionEducationModal';

export default function BusStopsScreen({ navigation }: any) {
  const { stops, trips, routes } = useAppStore();
  const [selectedStopId, setSelectedStopId] = useState<string>('stop_cbs');
  const [searchQuery, setSearchQuery] = useState('');

  // Location/Distance tracking
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [showEducationModal, setShowEducationModal] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<PermissionStatus>('undetermined');

  // Load user location on mount if permitted
  useEffect(() => {
    const attemptLocate = async () => {
      const status = await permissionManager.checkPermission('location');
      setPermissionStatus(status);
      if (status === 'granted') {
        try {
          const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          setUserLocation({
            latitude: location.coords.latitude,
            longitude: location.coords.longitude
          });
        } catch (e) {
          console.warn("Failed to get location on mount:", e);
        }
      }
    };
    attemptLocate();
  }, []);

  const handleLocateNearest = async () => {
    const status = await permissionManager.checkPermission('location');
    setPermissionStatus(status);
    if (status === 'granted') {
      await locateUserAndSelectNearest();
    } else {
      setShowEducationModal(true);
    }
  };

  const locateUserAndSelectNearest = async () => {
    try {
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced
      });
      const { latitude, longitude } = location.coords;
      setUserLocation({ latitude, longitude });

      let nearestStop = stops[0];
      let minDistance = Infinity;

      for (const stop of stops) {
        const dist = Math.sqrt(
          Math.pow(stop.latitude - latitude, 2) + Math.pow(stop.longitude - longitude, 2)
        );
        if (dist < minDistance) {
          minDistance = dist;
          nearestStop = stop;
        }
      }

      if (nearestStop) {
        setSelectedStopId(nearestStop.stopId);
        Alert.alert("Nearest Stop Found", `Selected closest stop: ${nearestStop.name}`);
      }
    } catch (err) {
      console.warn("Failed to get current position:", err);
      Alert.alert("Location Error", "Could not retrieve your live location.");
    }
  };

  const handleConfirmPermission = async () => {
    setShowEducationModal(false);
    const status = await permissionManager.requestPermission('location');
    setPermissionStatus(status);
    if (status === 'granted') {
      await locateUserAndSelectNearest();
    }
  };

  const handleOpenSettings = async () => {
    setShowEducationModal(false);
    await permissionManager.openSettings();
  };

  const calculateDistance = (stopLat: number, stopLng: number): string | null => {
    if (!userLocation) return null;
    const R = 6371e3; // metres
    const phi1 = userLocation.latitude * Math.PI / 180;
    const phi2 = stopLat * Math.PI / 180;
    const deltaPhi = (stopLat - userLocation.latitude) * Math.PI / 180;
    const deltaLambda = (stopLng - userLocation.longitude) * Math.PI / 180;

    const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
      Math.cos(phi1) * Math.cos(phi2) *
      Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    const d = R * c; // in metres
    if (d < 1000) {
      return `${Math.round(d)}m`;
    }
    return `${(d / 1000).toFixed(1)}km`;
  };

  const headerRight = (
    <TouchableOpacity 
      onPress={handleLocateNearest}
      activeOpacity={0.7}
      style={styles.locateBtn}
    >
      <Navigation size={18} color={Theme.Colors.primaryRed} style={styles.navigationIcon} />
    </TouchableOpacity>
  );

  const selectedStop = stops.find(s => s.stopId === selectedStopId) || stops[0];

  const handleSelectStop = (stopId: string) => {
    setSelectedStopId(stopId);
  };

  // Find all routes that pass through this stop
  const passingRoutes = routes.filter(r => r.stops.includes(selectedStopId));

  // Find active trips corresponding to those routes
  const activeArrivingTrips = trips.filter(t => 
    t.status === 'active' && 
    passingRoutes.some(r => r.routeId === t.routeId)
  );

  // Filter stops list based on search bar
  const filteredStops = stops.filter(s => s.name.toLowerCase().includes(searchQuery.toLowerCase()));

  return (
    <SafeContainer bg="#FFFFFF">
      {/* Header */}
      <KMTHeader
        title="KMT Bus Stops"
        showBack={true}
        onBackPress={() => navigation.goBack()}
        rightAction={headerRight}
      />

      <View style={styles.container}>
        {/* Left Column: Stops List (42% width) */}
        <View style={styles.leftColumn}>
          {/* Search stops bar */}
          <View style={styles.searchBoxContainer}>
            <Search size={14} color={Theme.Colors.textSecondary} />
            <TextInput
              placeholder="Search stop name..."
              placeholderTextColor={Theme.Colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              style={styles.searchBarText}
            />
          </View>
          
          <ScrollView contentContainerStyle={styles.leftScroll} showsVerticalScrollIndicator={false}>
            {filteredStops.map(stop => {
              const isSelected = stop.stopId === selectedStopId;
              const distLabel = calculateDistance(stop.latitude, stop.longitude);
              return (
                <TouchableOpacity
                  key={stop.stopId}
                  onPress={() => handleSelectStop(stop.stopId)}
                  activeOpacity={0.8}
                  style={[
                    styles.stopItem,
                    isSelected && styles.stopItemActive
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.stopItemText, isSelected && styles.stopItemTextActive]}>
                      {stop.name}
                    </Text>
                    <Text style={styles.stopItemIdText}>
                      {stop.stopId.replace('stop_', '').toUpperCase()}
                    </Text>
                  </View>
                  {distLabel && (
                    <View style={styles.distLabelBadge}>
                      <Text style={styles.distLabelText}>{distLabel}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
            {filteredStops.length === 0 && (
              <View style={styles.emptyList}>
                <Text style={styles.emptyListText}>No stops found.</Text>
              </View>
            )}
          </ScrollView>
        </View>

        {/* Right Column: Stop Details & Arrivals (58% width) */}
        <View style={styles.rightColumn}>
          {selectedStop ? (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.rightScroll}>
              {/* Stop Info Card */}
              <KMTCard style={styles.infoCard} elevation="sm">
                <View style={styles.iconBox}>
                  <MapPin size={20} color={Theme.Colors.primaryRed} />
                </View>
                <Text style={styles.infoName}>{selectedStop.name}</Text>
                <Text style={styles.infoGps}>
                  GPS: {selectedStop.latitude.toFixed(4)}, {selectedStop.longitude.toFixed(4)}
                </Text>
                {userLocation && (
                  <Text style={styles.infoDist}>
                    Distance: {calculateDistance(selectedStop.latitude, selectedStop.longitude)} from you
                  </Text>
                )}
              </KMTCard>

              {/* Passing Routes */}
              <Text style={styles.sectionTitle}>Passing Routes</Text>
              <View style={styles.routesGrid}>
                {passingRoutes.map(r => (
                  <View key={r.routeId} style={styles.routeTag}>
                    <Text style={styles.routeTagText}>Bus {r.routeNumber}</Text>
                  </View>
                ))}
                {passingRoutes.length === 0 && (
                  <Text style={styles.noRouteText}>No passing routes.</Text>
                )}
              </View>

              {/* Arriving Active Buses */}
              <Text style={styles.sectionTitle}>Live Arrivals</Text>
              {activeArrivingTrips.length === 0 ? (
                <KMTCard style={styles.emptyArrivals} elevation="sm" border={true}>
                  <Info size={20} color={Theme.Colors.textMuted} />
                  <Text style={styles.emptyArrivalsText}>
                    No active buses currently heading here.
                  </Text>
                </KMTCard>
              ) : (
                activeArrivingTrips.map(trip => {
                  const rInfo = routes.find(r => r.routeId === trip.routeId);
                  
                  // Simple ETA calculation based on stops distance
                  const passingIdx = rInfo?.stops.indexOf(selectedStopId) || -1;
                  const busCurrentIdx = rInfo?.stops.indexOf(trip.busId) || 0; // fallback approximate
                  
                  // Calculate stops difference
                  const stopsDiff = passingIdx !== -1 ? Math.max(1, passingIdx - busCurrentIdx) : 3;
                  const etaMins = stopsDiff * 3; // Approx 3 mins per stop

                  return (
                    <KMTCard
                      key={trip.tripId}
                      onPress={() => navigation.navigate('LiveTracking', { tripId: trip.tripId })}
                      style={styles.arrivalCard}
                      elevation="sm"
                    >
                      <View style={styles.arrivalLeft}>
                        <Navigation size={14} color={Theme.Colors.primaryRed} style={styles.navigationIcon} />
                        <View style={styles.arrivalInfo}>
                          <Text style={styles.arrivalBusNumber}>Bus {rInfo?.routeNumber}</Text>
                          <Text style={styles.arrivalDest} numberOfLines={1}>
                            To: {rInfo?.destination.split(' ')[0]}
                          </Text>
                          {trip.occupancy && (
                            <Text style={[
                              styles.occupancyLabel,
                              trip.occupancy === 'low' && { color: Theme.Colors.success },
                              trip.occupancy === 'medium' && { color: Theme.Colors.secondaryGold },
                              trip.occupancy === 'high' && { color: Theme.Colors.primaryRed }
                            ]}>
                              Occupancy: {trip.occupancy.toUpperCase()}
                            </Text>
                          )}
                        </View>
                      </View>
                      <View style={styles.arrivalRight}>
                        <Text style={styles.etaText}>~{etaMins} Mins</Text>
                        <Text style={styles.etaLabel}>ETA</Text>
                      </View>
                    </KMTCard>
                  );
                })
              )}
            </ScrollView>
          ) : (
            <View style={styles.selectStopPrompt}>
              <Info size={24} color={Theme.Colors.textMuted} />
              <Text style={styles.selectStopPromptText}>Select a bus stop to view active live arrivals.</Text>
            </View>
          )}
        </View>
      </View>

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
  locateBtn: {
    padding: 10,
    backgroundColor: '#F3F4F6',
    borderRadius: Theme.BorderRadius.round,
  },
  navigationIcon: {
    transform: [{ rotate: '45deg' }],
  },
  container: {
    flex: 1,
    flexDirection: 'row',
  },
  leftColumn: {
    width: '42%',
    borderRightWidth: 1.5,
    borderRightColor: Theme.Colors.border,
    backgroundColor: '#F9FAFB',
  },
  searchBoxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Theme.Spacing.sm,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: Theme.Colors.border,
    height: 48,
  },
  searchBarText: {
    flex: 1,
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textPrimary,
    marginLeft: 6,
    padding: 0,
  },
  leftScroll: {
    paddingVertical: Theme.Spacing.xs,
  },
  stopItem: {
    paddingVertical: Theme.Spacing.md,
    paddingHorizontal: Theme.Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F6',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stopItemActive: {
    backgroundColor: '#FFF5F5',
  },
  stopItemText: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightSemiBold,
    color: Theme.Colors.textSecondary,
  },
  stopItemTextActive: {
    color: Theme.Colors.primaryRed,
    fontWeight: Theme.Typography.fontWeightBold,
  },
  stopItemIdText: {
    fontSize: 8,
    color: Theme.Colors.textMuted,
    marginTop: 2,
    fontWeight: '700',
  },
  distLabelBadge: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 4,
  },
  distLabelText: {
    color: '#0369A1',
    fontSize: 8,
    fontWeight: '700',
  },
  emptyList: {
    padding: Theme.Spacing.md,
    alignItems: 'center',
  },
  emptyListText: {
    color: Theme.Colors.textMuted,
    fontSize: Theme.Typography.fontSizeXs,
  },
  rightColumn: {
    width: '58%',
    backgroundColor: '#FFFFFF',
  },
  rightScroll: {
    padding: Theme.Spacing.md,
  },
  infoCard: {
    padding: Theme.Spacing.md,
    alignItems: 'center',
    marginBottom: Theme.Spacing.md,
    backgroundColor: '#FFF5F5',
    borderColor: '#FEE2E2',
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Theme.Spacing.xs,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  infoName: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    textAlign: 'center',
    marginBottom: 4,
  },
  infoGps: {
    fontSize: 9,
    color: Theme.Colors.textMuted,
    fontWeight: '600',
  },
  infoDist: {
    fontSize: 10,
    color: Theme.Colors.primaryGreen,
    fontWeight: '700',
    marginTop: Theme.Spacing.xs,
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
  routesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: Theme.Spacing.sm,
  },
  routeTag: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: Theme.BorderRadius.md,
    borderWidth: 1,
    borderColor: Theme.Colors.border,
  },
  routeTagText: {
    fontSize: 10,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
  },
  noRouteText: {
    fontSize: 10,
    color: Theme.Colors.textMuted,
  },
  emptyArrivals: {
    padding: Theme.Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F9FAFB',
    borderColor: Theme.Colors.border,
  },
  emptyArrivalsText: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textMuted,
    textAlign: 'center',
    marginTop: Theme.Spacing.xs,
  },
  arrivalCard: {
    padding: Theme.Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Theme.Spacing.sm,
  },
  arrivalLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  arrivalInfo: {
    marginLeft: Theme.Spacing.sm,
    flex: 1,
  },
  arrivalBusNumber: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
  },
  arrivalDest: {
    fontSize: 9,
    color: Theme.Colors.textSecondary,
    marginTop: 2,
  },
  occupancyLabel: {
    fontSize: 8,
    fontWeight: '900',
    marginTop: 4,
  },
  arrivalRight: {
    alignItems: 'flex-end',
  },
  etaText: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: '900',
    color: Theme.Colors.primaryGreen,
  },
  etaLabel: {
    fontSize: 8,
    color: Theme.Colors.textMuted,
    fontWeight: '600',
    marginTop: 2,
  },
  selectStopPrompt: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Theme.Spacing.lg,
  },
  selectStopPromptText: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textMuted,
    textAlign: 'center',
    marginTop: Theme.Spacing.sm,
  },
});

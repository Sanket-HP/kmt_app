import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput } from 'react-native';
import { useAppStore } from '../../store/appStore';
import { Route, Stop } from '../../types/database';
import { MapPin, Navigation, Info, Search } from 'lucide-react-native';
import { SafeContainer, KMTHeader, KMTCard, KMTButton } from '../../components/DesignSystem';
import { Theme } from '../../theme/theme';
import * as Location from 'expo-location';
import { permissionManager, PermissionStatus } from '../../services/permissionManager';
import { PermissionEducationModal } from '../../components/PermissionEducationModal';
import { fareEngine } from '../../services/fareEngine';
import { aiEngine, RouteRecommendation } from '../../services/aiEngine';

export default function RoutePlannerScreen({ navigation }: any) {
  const { stops, routes, trips } = useAppStore();
  const [sourceStopId, setSourceStopId] = useState<string>('stop_cbs');
  const [destStopId, setDestStopId] = useState<string>('stop_rankala');
  const [calculatedRoute, setCalculatedRoute] = useState<Route | null>(null);
  const [calculatedFare, setCalculatedFare] = useState<number>(0);
  const [travelTime, setTravelTime] = useState<string>('');
  const [stopsList, setStopsList] = useState<Stop[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [recommendations, setRecommendations] = useState<RouteRecommendation[]>([]);

  const [showSourcePicker, setShowSourcePicker] = useState(false);
  const [showDestPicker, setShowDestPicker] = useState(false);

  // Search input states for picker filter
  const [sourceSearch, setSourceSearch] = useState('');
  const [destSearch, setDestSearch] = useState('');

  // Discount/Fare type state
  const [passengerType, setPassengerType] = useState<'regular' | 'student' | 'senior'>('regular');

  // Permission states
  const [showEducationModal, setShowEducationModal] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<PermissionStatus>('undetermined');

  // Recalculate fare when inputs change
  useEffect(() => {
    if (showResults && calculatedRoute) {
      handlePlanRoute();
    }
  }, [passengerType]);

  const handleLocateSource = async () => {
    const status = await permissionManager.checkPermission('location');
    setPermissionStatus(status);
    if (status === 'granted') {
      await locateUserAndSelectSource();
    } else {
      setShowEducationModal(true);
    }
  };

  const locateUserAndSelectSource = async () => {
    try {
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced
      });
      const { latitude, longitude } = location.coords;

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
        setSourceStopId(nearestStop.stopId);
        AlertShort(`Nearest stop selected as source: ${nearestStop.name}`);
        setShowResults(false);
      }
    } catch (err) {
      console.warn("Failed to get current position:", err);
    }
  };

  const handleConfirmPermission = async () => {
    setShowEducationModal(false);
    const status = await permissionManager.requestPermission('location');
    setPermissionStatus(status);
    if (status === 'granted') {
      await locateUserAndSelectSource();
    }
  };

  const handleOpenSettings = async () => {
    setShowEducationModal(false);
    await permissionManager.openSettings();
  };

  const AlertShort = (msg: string) => {
    alert(msg);
  };

  const handlePlanRoute = () => {
    if (sourceStopId === destStopId) {
      alert("Source and Destination stops cannot be the same");
      return;
    }

    const { notifications } = useAppStore.getState();
    const recs = aiEngine.recommendRoutes(sourceStopId, destStopId, routes, stops, notifications);
    setRecommendations(recs);

    // Search for a route that contains both stops
    const foundRoute = routes.find(
      (r) => r.stops.includes(sourceStopId) && r.stops.includes(destStopId)
    );

    if (foundRoute) {
      // Find stops sequence
      const srcIdx = foundRoute.stops.indexOf(sourceStopId);
      const dstIdx = foundRoute.stops.indexOf(destStopId);
      
      let routeStopsIds: string[] = [];
      if (srcIdx < dstIdx) {
        routeStopsIds = foundRoute.stops.slice(srcIdx, dstIdx + 1);
      } else {
        routeStopsIds = foundRoute.stops.slice(dstIdx, srcIdx + 1).reverse();
      }

      const seqStops = routeStopsIds
        .map(id => stops.find(s => s.stopId === id))
        .filter(Boolean) as Stop[];

      setStopsList(seqStops);
      setCalculatedRoute(foundRoute);
      
      // Calculate fare proportionally using the live Fare Engine
      const fare = fareEngine.calculateTicketFare(foundRoute, sourceStopId, destStopId, passengerType);
      setCalculatedFare(fare);
      
      // Travel time estimation (average 3 mins per stop)
      setTravelTime(`${(seqStops.length - 1) * 3 + 2} Mins`);
    } else {
      // Fallback connecting route
      const fallbackRoute = routes[0];
      setCalculatedRoute(fallbackRoute);
      const fare = fareEngine.calculateTicketFare(fallbackRoute, fallbackRoute.stops[0], fallbackRoute.stops[fallbackRoute.stops.length - 1], passengerType);
      setCalculatedFare(fare + 10); // add premium for connecting route
      setTravelTime('25 Mins');
      setStopsList([
        stops.find(s => s.stopId === sourceStopId)!,
        stops.find(s => s.stopId === 'stop_rajarampuri')!,
        stops.find(s => s.stopId === destStopId)!
      ].filter(Boolean));
    }
    
    setShowResults(true);
  };

  const getStopName = (stopId: string) => {
    return stops.find(s => s.stopId === stopId)?.name || 'Select Stop';
  };

  // Filter stops based on search
  const filteredSourceStops = stops.filter(s => s.name.toLowerCase().includes(sourceSearch.toLowerCase()));
  const filteredDestStops = stops.filter(s => s.name.toLowerCase().includes(destSearch.toLowerCase()));

  return (
    <SafeContainer>
      {/* Header */}
      <KMTHeader
        title="Bus Route Planner"
        showBack={true}
        onBackPress={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Source Stop Selection */}
        <View style={styles.pickerSection}>
          <View style={styles.labelRow}>
            <Text style={[styles.label, { marginBottom: 0 }]}>From (Source)</Text>
            <TouchableOpacity onPress={handleLocateSource} style={styles.locateTextBtn} activeOpacity={0.7}>
              <Navigation size={10} color={Theme.Colors.primaryGreen} style={styles.navigationIcon} />
              <Text style={styles.locateText}>Use Current Location</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            onPress={() => {
              setShowSourcePicker(!showSourcePicker);
              setShowDestPicker(false);
            }}
            activeOpacity={0.8}
            style={styles.pickerButton}
          >
            <View style={styles.pickerLeft}>
              <MapPin size={20} color={Theme.Colors.success} />
              <Text style={styles.pickerText}>{getStopName(sourceStopId)}</Text>
            </View>
            <Text style={styles.pickerChangeText}>Change</Text>
          </TouchableOpacity>

          {showSourcePicker && (
            <View style={styles.dropdown}>
              <View style={styles.searchBarBox}>
                <Search size={14} color={Theme.Colors.textSecondary} />
                <TextInput
                  placeholder="Type to filter stops..."
                  value={sourceSearch}
                  onChangeText={setSourceSearch}
                  style={styles.searchDropdownInput}
                />
              </View>
              <ScrollView style={{ maxHeight: 180 }} keyboardShouldPersistTaps="handled">
                {filteredSourceStops.map(s => (
                  <TouchableOpacity
                    key={s.stopId}
                    onPress={() => {
                      setSourceStopId(s.stopId);
                      setShowSourcePicker(false);
                      setSourceSearch('');
                      setShowResults(false);
                    }}
                    activeOpacity={0.7}
                    style={[
                      styles.dropdownItem,
                      sourceStopId === s.stopId && styles.dropdownItemActive
                    ]}
                  >
                    <Text style={[
                      styles.dropdownItemText,
                      sourceStopId === s.stopId && styles.dropdownItemTextActive
                    ]}>
                      {s.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
        </View>

        {/* Destination Stop Selection */}
        <View style={styles.pickerSection}>
          <Text style={styles.label}>To (Destination)</Text>
          <TouchableOpacity
            onPress={() => {
              setShowDestPicker(!showDestPicker);
              setShowSourcePicker(false);
            }}
            activeOpacity={0.8}
            style={styles.pickerButton}
          >
            <View style={styles.pickerLeft}>
              <MapPin size={20} color={Theme.Colors.primaryRed} />
              <Text style={styles.pickerText}>{getStopName(destStopId)}</Text>
            </View>
            <Text style={styles.pickerChangeText}>Change</Text>
          </TouchableOpacity>

          {showDestPicker && (
            <View style={styles.dropdown}>
              <View style={styles.searchBarBox}>
                <Search size={14} color={Theme.Colors.textSecondary} />
                <TextInput
                  placeholder="Type to filter stops..."
                  value={destSearch}
                  onChangeText={setDestSearch}
                  style={styles.searchDropdownInput}
                />
              </View>
              <ScrollView style={{ maxHeight: 180 }} keyboardShouldPersistTaps="handled">
                {filteredDestStops.map(s => (
                  <TouchableOpacity
                    key={s.stopId}
                    onPress={() => {
                      setDestStopId(s.stopId);
                      setShowDestPicker(false);
                      setDestSearch('');
                      setShowResults(false);
                    }}
                    activeOpacity={0.7}
                    style={[
                      styles.dropdownItem,
                      destStopId === s.stopId && styles.dropdownItemActive
                    ]}
                  >
                    <Text style={[
                      styles.dropdownItemText,
                      destStopId === s.stopId && styles.dropdownItemTextActive
                    ]}>
                      {s.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
        </View>

        {/* Passenger Category Selector */}
        <View style={styles.pickerSection}>
          <Text style={styles.label}>Passenger Type (Fare Category)</Text>
          <View style={styles.segmentedContainer}>
            {(['regular', 'student', 'senior'] as const).map(type => (
              <TouchableOpacity
                key={type}
                onPress={() => setPassengerType(type)}
                style={[
                  styles.segmentBtn,
                  passengerType === type ? styles.segmentBtnActive : styles.segmentBtnInactive
                ]}
              >
                <Text style={[
                  styles.segmentBtnText,
                  passengerType === type ? styles.textWhite : styles.textSecondary
                ]}>
                  {type.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Plan Route Trigger */}
        <KMTButton
          title="Calculate Best Route & Fare"
          onPress={handlePlanRoute}
          variant="primaryGreen"
          style={styles.planBtn}
        />

        {/* Route Calculation Results Card */}
        {showResults && calculatedRoute && (
          <KMTCard style={styles.resultsCard} elevation="md">
            <Text style={styles.resultsTitle}>Optimal Journey Route</Text>

            {/* Travel stats */}
            <View style={styles.statsContainer}>
              <View style={styles.statColumn}>
                <Text style={styles.statLabel}>Bus Number</Text>
                <Text style={styles.statValueRoute}>{calculatedRoute.routeNumber}</Text>
              </View>
              <View style={[styles.statColumn, styles.statColumnBorder]}>
                <Text style={styles.statLabel}>Fare ({passengerType})</Text>
                <Text style={styles.statValue}>₹{calculatedFare}</Text>
              </View>
              <View style={styles.statColumn}>
                <Text style={styles.statLabel}>Travel Time</Text>
                <Text style={styles.statValue}>{travelTime}</Text>
              </View>
            </View>

            {/* Intermediate Stop Sequence list */}
            <Text style={styles.sequenceTitle}>
              Route Stop Sequence ({stopsList.length} stops)
            </Text>

            <View style={styles.timelineContainer}>
              <View style={styles.timelineLine} />
              
              {stopsList.map((stop, index) => {
                const isStart = index === 0;
                const isEnd = index === stopsList.length - 1;
                return (
                  <View key={stop.stopId} style={styles.timelineItem}>
                    <View style={[
                      styles.timelineDot,
                      isStart ? styles.timelineDotStart : isEnd ? styles.timelineDotEnd : styles.timelineDotMid
                    ]} />
                    <Text style={[
                      styles.timelineText,
                      (isStart || isEnd) ? styles.timelineTextActive : styles.timelineTextInactive
                    ]}>
                      {stop.name}
                    </Text>
                  </View>
                );
              })}
            </View>

            {/* Action buttons */}
            <View style={styles.resultsFooter}>
              <KMTButton
                title="Purchase QR Ticket"
                onPress={() => navigation.navigate('TicketPurchase', {
                  routeId: calculatedRoute.routeId,
                  source: getStopName(sourceStopId),
                  destination: getStopName(destStopId),
                  fare: calculatedFare,
                  passengerType
                })}
                variant="primaryRed"
                style={styles.actionBtn}
              />
              
              {/* Find active buses on this route */}
              {(() => {
                const activeTrips = trips.filter(t => t.routeId === calculatedRoute.routeId && t.status === 'active');
                if (activeTrips.length > 0) {
                  return (
                    <KMTButton
                      title={`Track Bus Live (${activeTrips.length} active)`}
                      onPress={() => navigation.navigate('LiveTracking', {
                        tripId: activeTrips[0].tripId
                      })}
                      variant="outline"
                      style={[styles.actionBtn, { marginTop: Theme.Spacing.sm }]}
                    />
                  );
                }
                return null;
              })()}
            </View>
          </KMTCard>
        )}

        {/* AI Recommendations & Alternates Section */}
        {showResults && recommendations.length > 0 && (
          <View style={styles.recommendationsSection}>
            <Text style={styles.sectionTitle}>AI Journey Recommendations</Text>
            {recommendations.map((rec, index) => {
              const isPrimary = rec.route.routeId === calculatedRoute?.routeId;
              return (
                <KMTCard 
                  key={rec.route.routeId} 
                  style={[
                    styles.recCard,
                    isPrimary ? styles.recCardPrimary : styles.recCardAlternate
                  ]}
                  elevation="sm"
                >
                  <View style={styles.recHeader}>
                    <View style={styles.recRouteInfo}>
                      <Text style={styles.recRouteNumber}>Route {rec.route.routeNumber}</Text>
                      <Text style={styles.recRoutePath} numberOfLines={1}>
                        {rec.route.source.split(' ')[0]} to {rec.route.destination.split(' ')[0]}
                      </Text>
                    </View>
                    <View style={styles.recScoreBadge}>
                      <Text style={styles.recScoreLabel}>Match Score</Text>
                      <Text style={styles.recScoreVal}>{rec.recommendationScore}%</Text>
                    </View>
                  </View>

                  <View style={styles.recMetaRow}>
                    <View style={styles.recMetaItem}>
                      <Text style={styles.recMetaLabel}>Est. Time</Text>
                      <Text style={styles.recMetaVal}>{rec.estimatedTravelTimeMin} Mins</Text>
                    </View>
                    <View style={styles.recMetaItem}>
                      <Text style={styles.recMetaLabel}>AI Crowd</Text>
                      <Text style={[
                        styles.recMetaVal,
                        rec.crowdLevel.toLowerCase() === 'high' && styles.textRed,
                        rec.crowdLevel.toLowerCase() === 'medium' && styles.textGold,
                        rec.crowdLevel.toLowerCase() === 'low' && styles.textGreen
                      ]}>
                        {rec.crowdLevel}
                      </Text>
                    </View>
                    <View style={styles.recMetaItem}>
                      <Text style={styles.recMetaLabel}>Status</Text>
                      <Text style={[
                        styles.recMetaVal,
                        rec.isDelayed ? styles.textRed : styles.textGreen
                      ]}>
                        {rec.isDelayed ? 'Delayed' : 'On Time'}
                      </Text>
                    </View>
                  </View>

                  {rec.isDelayed && rec.delayReason && (
                    <View style={styles.recDelayBanner}>
                      <Info size={12} color="#DC2626" />
                      <Text style={styles.recDelayText} numberOfLines={2}>
                        {rec.delayReason}
                      </Text>
                    </View>
                  )}

                  {!isPrimary && (
                    <KMTButton
                      title="Select Alternate Route"
                      variant="outline"
                      style={styles.selectAltBtn}
                      onPress={() => {
                        // Switch calculated route to this alternate route
                        const srcIdx = rec.route.stops.indexOf(sourceStopId);
                        const dstIdx = rec.route.stops.indexOf(destStopId);
                        let routeStopsIds = rec.route.stops.slice(srcIdx, dstIdx + 1);
                        const seqStops = routeStopsIds
                          .map(id => stops.find(s => s.stopId === id))
                          .filter(Boolean) as Stop[];
                        setStopsList(seqStops);
                        setCalculatedRoute(rec.route);
                        const fare = fareEngine.calculateTicketFare(rec.route, sourceStopId, destStopId, passengerType);
                        setCalculatedFare(fare);
                        setTravelTime(`${rec.estimatedTravelTimeMin} Mins`);
                      }}
                    />
                  )}
                </KMTCard>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Location Explanation Modal */}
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
  scrollContent: {
    paddingHorizontal: Theme.Spacing.lg,
    paddingTop: Theme.Spacing.md,
    paddingBottom: Theme.Spacing.xl,
    backgroundColor: Theme.Colors.background,
  },
  pickerSection: {
    marginBottom: Theme.Spacing.md,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Theme.Spacing.xs,
  },
  label: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: Theme.Colors.textSecondary,
    marginBottom: Theme.Spacing.xs,
    letterSpacing: 0.5,
  },
  locateTextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  navigationIcon: {
    marginRight: 4,
  },
  locateText: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightSemiBold,
    color: Theme.Colors.primaryGreen,
  },
  pickerButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: 52,
    borderWidth: 1.5,
    borderColor: Theme.Colors.border,
    borderRadius: Theme.BorderRadius.md,
    paddingHorizontal: Theme.Spacing.md,
    backgroundColor: '#FFFFFF',
  },
  pickerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  pickerText: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textPrimary,
    fontWeight: Theme.Typography.fontWeightBold,
    marginLeft: Theme.Spacing.sm,
    flex: 1,
  },
  pickerChangeText: {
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
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  searchBarBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Theme.Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F6',
    backgroundColor: '#F9FAFB',
    height: 42,
  },
  searchDropdownInput: {
    flex: 1,
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textPrimary,
    marginLeft: 6,
    padding: 0,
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
  segmentedContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Theme.BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  segmentBtnActive: {
    backgroundColor: Theme.Colors.primaryGreen,
    borderColor: Theme.Colors.primaryGreen,
  },
  segmentBtnInactive: {
    backgroundColor: '#FFFFFF',
    borderColor: Theme.Colors.border,
  },
  segmentBtnText: {
    fontSize: 10,
    fontWeight: '900',
  },
  textWhite: {
    color: '#FFFFFF',
  },
  textSecondary: {
    color: Theme.Colors.textSecondary,
  },
  planBtn: {
    width: '100%',
    marginTop: Theme.Spacing.sm,
    marginBottom: Theme.Spacing.lg,
  },
  resultsCard: {
    padding: Theme.Spacing.lg,
    marginBottom: Theme.Spacing.lg,
  },
  resultsTitle: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    marginBottom: Theme.Spacing.md,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#F9FAFB',
    borderRadius: Theme.BorderRadius.md,
    paddingVertical: Theme.Spacing.md,
    paddingHorizontal: Theme.Spacing.sm,
    borderWidth: 1,
    borderColor: Theme.Colors.border,
    marginBottom: Theme.Spacing.lg,
  },
  statColumn: {
    flex: 1,
    alignItems: 'center',
  },
  statColumnBorder: {
    borderLeftWidth: 1,
    borderLeftColor: Theme.Colors.border,
    borderRightWidth: 1,
    borderRightColor: Theme.Colors.border,
  },
  statLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: Theme.Colors.textMuted,
    textTransform: 'uppercase',
  },
  statValueRoute: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: '900',
    color: Theme.Colors.primaryRed,
    marginTop: 4,
  },
  statValue: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: '900',
    color: Theme.Colors.textPrimary,
    marginTop: 4,
  },
  sequenceTitle: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: Theme.Colors.textSecondary,
    marginBottom: Theme.Spacing.md,
  },
  timelineContainer: {
    position: 'relative',
    paddingLeft: Theme.Spacing.md,
    marginBottom: Theme.Spacing.lg,
  },
  timelineLine: {
    position: 'absolute',
    left: 20,
    top: 6,
    bottom: 6,
    width: 2.5,
    backgroundColor: '#E5E7EB',
  },
  timelineItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: Theme.Spacing.xs,
    height: 28,
  },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: Theme.Spacing.md,
    zIndex: 10,
  },
  timelineDotStart: {
    backgroundColor: Theme.Colors.success,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
  },
  timelineDotMid: {
    backgroundColor: '#D1D5DB',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  timelineDotEnd: {
    backgroundColor: Theme.Colors.primaryRed,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
  },
  timelineText: {
    fontSize: Theme.Typography.fontSizeXs,
  },
  timelineTextActive: {
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
  },
  timelineTextInactive: {
    color: Theme.Colors.textSecondary,
  },
  resultsFooter: {
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingTop: Theme.Spacing.lg,
  },
  actionBtn: {
    width: '100%',
  },
  recommendationsSection: {
    marginTop: Theme.Spacing.md,
    gap: Theme.Spacing.md,
    marginBottom: Theme.Spacing.lg,
  },
  sectionTitle: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    marginBottom: Theme.Spacing.xs,
  },
  recCard: {
    padding: Theme.Spacing.md,
    borderWidth: 1.5,
  },
  recCardPrimary: {
    borderColor: Theme.Colors.primaryGreen,
    backgroundColor: '#F0FDF4',
  },
  recCardAlternate: {
    borderColor: Theme.Colors.border,
    backgroundColor: '#FFFFFF',
  },
  recHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Theme.Spacing.sm,
  },
  recRouteInfo: {
    flex: 1,
  },
  recRouteNumber: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: '900',
    color: Theme.Colors.textPrimary,
  },
  recRoutePath: {
    fontSize: 10,
    color: Theme.Colors.textSecondary,
    marginTop: 2,
  },
  recScoreBadge: {
    alignItems: 'flex-end',
  },
  recScoreLabel: {
    fontSize: 8,
    color: Theme.Colors.textMuted,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  recScoreVal: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: '900',
    color: Theme.Colors.primaryGreen,
  },
  recMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#F9FAFB',
    borderColor: '#EEF2F6',
    borderWidth: 1,
    borderRadius: Theme.BorderRadius.sm,
    padding: Theme.Spacing.sm,
    marginBottom: Theme.Spacing.sm,
  },
  recMetaItem: {
    alignItems: 'center',
    flex: 1,
  },
  recMetaLabel: {
    fontSize: 8,
    color: Theme.Colors.textMuted,
    fontWeight: '700',
  },
  recMetaVal: {
    fontSize: 10,
    fontWeight: '800',
    color: Theme.Colors.textPrimary,
    marginTop: 2,
  },
  recDelayBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    padding: Theme.Spacing.xs,
    borderRadius: Theme.BorderRadius.sm,
    gap: 6,
    marginBottom: Theme.Spacing.sm,
  },
  recDelayText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#DC2626',
    flex: 1,
  },
  selectAltBtn: {
    marginTop: Theme.Spacing.xs,
    width: '100%',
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

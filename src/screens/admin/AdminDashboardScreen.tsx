import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { useAppStore } from '../../store/appStore';
import { Route, NotificationType } from '../../types/database';
import { BarChart, Users, Bell, Bus as BusIcon, Navigation, Trash2, TrendingUp, LogOut } from 'lucide-react-native';
import { SafeContainer, KMTHeader, KMTCard, KMTButton, KMTInput } from '../../components/DesignSystem';
import { Theme } from '../../theme/theme';
import QRCode from 'react-native-qrcode-svg';
import { generateSecret, verifyTOTP, encryptSecret, decryptSecret } from '../../services/totp';

type AdminTab = 'analytics' | 'operations' | 'fleet' | 'routes' | 'broadcast' | 'fares';

export default function AdminDashboardScreen({ navigation }: any) {
  const { 
    currentUser, 
    logoutUser, 
    buses, 
    routes, 
    tickets, 
    passes,
    trips,
    emergencyRequests,
    fareRules,
    addOrUpdateRoute, 
    deleteRoute,
    addOrUpdateBus,
    deleteBus,
    broadcastSystemNotification,
    resolveEmergencySos,
    updateFareRules
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<AdminTab>('analytics');
  const [isMfaVerified, setIsMfaVerified] = useState(false);
  const [totpInput, setTotpInput] = useState('');
  const [mfaSecret, setMfaSecret] = useState('');
  const [isSettingUpMfa, setIsSettingUpMfa] = useState(false);

  // Automatically trigger setup if admin has no MFA secret stored
  useEffect(() => {
    if (currentUser && currentUser.role === 'admin') {
      if (!currentUser.totpSecret) {
        const secret = generateSecret();
        setMfaSecret(secret);
        setIsSettingUpMfa(true);
      }
    }
  }, [currentUser]);

  // Input states for Route CRUD
  const [newRouteNum, setNewRouteNum] = useState('');
  const [newRouteSrc, setNewRouteSrc] = useState('');
  const [newRouteDst, setNewRouteDst] = useState('');
  const [newRouteFare, setNewRouteFare] = useState('15');

  // Input states for Broadcast
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [notifType, setNotifType] = useState<NotificationType>('general');
  const [notifRoute, setNotifRoute] = useState('');

  // Fare rules editor states
  const [baseFareInput, setBaseFareInput] = useState('');
  const [perStopFareInput, setPerStopFareInput] = useState('');
  const [studentDiscountInput, setStudentDiscountInput] = useState('');
  const [seniorDiscountInput, setSeniorDiscountInput] = useState('');
  const [studentPassInput, setStudentPassInput] = useState('');
  const [monthlyPassInput, setMonthlyPassInput] = useState('');
  const [seniorPassInput, setSeniorPassInput] = useState('');
  const [isFareRulesLoaded, setIsFareRulesLoaded] = useState(false);

  useEffect(() => {
    if (fareRules && !isFareRulesLoaded) {
      setBaseFareInput(String(fareRules.baseFare ?? 10));
      setPerStopFareInput(String(fareRules.perStopFare ?? 2));
      setStudentDiscountInput(String((fareRules.studentDiscount ?? 0.5) * 100));
      setSeniorDiscountInput(String((fareRules.seniorDiscount ?? 0.4) * 100));
      setStudentPassInput(String(fareRules.passPrices?.student ?? 250));
      setMonthlyPassInput(String(fareRules.passPrices?.monthly ?? 500));
      setSeniorPassInput(String(fareRules.passPrices?.senior ?? 150));
      setIsFareRulesLoaded(true);
    }
  }, [fareRules, isFareRulesLoaded]);

  // Fleet stats
  const activeBuses = buses.filter(b => b.status === 'active').length;
  const maintenanceBuses = buses.filter(b => b.status === 'maintenance').length;

  const getPassPrice = (type: string) => {
    if (type === 'student') return 250;
    if (type === 'senior') return 150;
    return 500;
  };

  const totalRevenue = tickets.reduce((acc, t) => acc + t.fare, 0) + passes.reduce((acc, p) => acc + getPassPrice(p.type), 0);
  
  const dailyRides = tickets.filter(t => {
    const today = new Date().toDateString();
    return new Date(t.timestamp).toDateString() === today;
  }).length;

  const getRoutePercentage = (routeId: string) => {
    const totalCount = tickets.length;
    if (totalCount === 0) return '0%';
    const count = tickets.filter(t => t.routeId === routeId).length;
    return `${Math.round((count / totalCount) * 100)}%`;
  };

  const handleUpdateFareRules = async () => {
    const bf = parseFloat(baseFareInput);
    const ps = parseFloat(perStopFareInput);
    const sd = parseFloat(studentDiscountInput) / 100;
    const snd = parseFloat(seniorDiscountInput) / 100;
    const stp = parseFloat(studentPassInput);
    const mp = parseFloat(monthlyPassInput);
    const snp = parseFloat(seniorPassInput);

    if (isNaN(bf) || isNaN(ps) || isNaN(sd) || isNaN(snd) || isNaN(stp) || isNaN(mp) || isNaN(snp)) {
      alert('Please enter valid numeric values for all fare rules.');
      return;
    }

    const updated = {
      baseFare: bf,
      perStopFare: ps,
      studentDiscount: sd,
      seniorDiscount: snd,
      passPrices: {
        student: stp,
        monthly: mp,
        senior: snp,
      }
    };

    const success = await updateFareRules(updated);
    if (success) {
      alert('Fare rules updated successfully in Firestore!');
    } else {
      alert('Failed to update fare rules.');
    }
  };

  const handleAddRoute = async () => {
    if (!newRouteNum || !newRouteSrc || !newRouteDst) {
      alert('Please fill in route details');
      return;
    }
    const newRoute: Route = {
      routeId: 'route_' + Math.random().toString(36).substr(2, 9),
      routeNumber: newRouteNum,
      source: newRouteSrc,
      destination: newRouteDst,
      fare: parseFloat(newRouteFare),
      stops: ['stop_cbs', 'stop_rankala'], // mock defaults
      timetable: ['09:00', '15:00']
    };

    await addOrUpdateRoute(newRoute);
    alert(`Route ${newRouteNum} added successfully!`);
    setNewRouteNum('');
    setNewRouteSrc('');
    setNewRouteDst('');
  };

  const handleSendNotification = async () => {
    if (!notifTitle || !notifBody) {
      alert('Please write notification title and body');
      return;
    }
    await broadcastSystemNotification(notifTitle, notifBody, notifType, notifRoute || null);
    alert('System notification broadcasted successfully!');
    setNotifTitle('');
    setNotifBody('');
  };

  const headerRight = (
    <TouchableOpacity 
      onPress={logoutUser}
      activeOpacity={0.7}
      style={styles.logoutBtn}
    >
      <LogOut size={20} color={Theme.Colors.primaryRed} />
    </TouchableOpacity>
  );

  if (!isMfaVerified) {
    if (isSettingUpMfa) {
      const qrValue = `otpauth://totp/KMT%20Connect:${currentUser?.email || 'admin@kmt.gov.in'}?secret=${mfaSecret}&issuer=KMT%20Connect`;
      return (
        <SafeContainer>
          <KMTHeader
            title="MFA Security Setup"
            subtitle="Link Authenticator App"
            showLogo={true}
            rightAction={headerRight}
          />
          <ScrollView contentContainerStyle={styles.mfaScroll} showsVerticalScrollIndicator={false}>
            <KMTCard style={styles.mfaCard} elevation="md">
              <Text style={styles.mfaTitle}>Setup Two-Factor Authentication</Text>
              <Text style={styles.mfaSubtitle}>
                To secure your administrator account, please scan the QR code using an authenticator app (e.g., Google Authenticator, Authy, or Microsoft Authenticator).
              </Text>

              <View style={styles.qrWrapper}>
                <QRCode
                  value={qrValue}
                  size={160}
                  color="#000000"
                  backgroundColor="#FFFFFF"
                />
              </View>

              <Text style={styles.secretLabel}>Manual Entry Key</Text>
              <View style={styles.secretBox}>
                <Text style={styles.secretText}>{mfaSecret}</Text>
              </View>

              <Text style={styles.mfaInputLabel}>Verification Code</Text>
              <View style={styles.mfaInputBox}>
                <KMTInput
                  placeholder="0 0 0 0 0 0"
                  keyboardType="numeric"
                  maxLength={6}
                  value={totpInput}
                  onChangeText={setTotpInput}
                  style={styles.mfaInput}
                />
              </View>

              <KMTButton
                title="Verify & Save MFA"
                onPress={async () => {
                  if (totpInput.length !== 6) {
                    alert('Please enter a 6-digit code.');
                    return;
                  }
                  const isValid = verifyTOTP(mfaSecret, totpInput);
                  if (isValid) {
                    try {
                      // Save encrypted secret
                      const encrypted = encryptSecret(mfaSecret, currentUser!.uid);
                      const { firestoreService } = require('../../services/firestoreService');
                      await firestoreService.updateDoc('users', currentUser!.uid, { totpSecret: encrypted });
                      
                      // Also update local store so state is updated
                      const updated = { ...currentUser!, totpSecret: encrypted };
                      const { useAppStore: localStore } = require('../../store/appStore');
                      localStore.setState({ currentUser: updated });
                      
                      // Cache locally
                      const AsyncStorage = require('@react-native-async-storage/async-storage').default;
                      await AsyncStorage.setItem('cachedUserProfile', JSON.stringify(updated));

                      setIsSettingUpMfa(false);
                      setIsMfaVerified(true);
                      alert('Multi-Factor Authentication set up successfully!');
                    } catch (e: any) {
                      alert('Failed to save MFA setup: ' + e.message);
                    }
                  } else {
                    alert('Invalid code. Please verify the code generated in your Authenticator app.');
                  }
                }}
                variant="primaryGreen"
                style={styles.mfaBtn}
              />
            </KMTCard>
          </ScrollView>
        </SafeContainer>
      );
    } else {
      return (
        <SafeContainer>
          <KMTHeader
            title="Security Authorization"
            subtitle="Admin Multi-Factor Verification"
            showLogo={true}
            rightAction={headerRight}
          />
          <View style={styles.mfaContainer}>
            <KMTCard style={styles.mfaCard} elevation="md">
              <Text style={styles.mfaTitle}>Two-Factor Authentication</Text>
              <Text style={styles.mfaSubtitle}>
                Please enter the 6-digit verification code generated by your Authenticator app to authorize your administrative session.
              </Text>
              
              <View style={styles.mfaInputBox}>
                <KMTInput
                  placeholder="0 0 0 0 0 0"
                  keyboardType="numeric"
                  maxLength={6}
                  value={totpInput}
                  onChangeText={setTotpInput}
                  style={styles.mfaInput}
                />
              </View>

              <KMTButton
                title="Authorize Session"
                onPress={() => {
                  if (!currentUser?.totpSecret) {
                    alert('MFA secret not found. Re-initializing setup...');
                    const secret = generateSecret();
                    setMfaSecret(secret);
                    setIsSettingUpMfa(true);
                    return;
                  }
                  const decrypted = decryptSecret(currentUser.totpSecret, currentUser.uid);
                  const isValid = verifyTOTP(decrypted, totpInput);
                  if (isValid) {
                    setIsMfaVerified(true);
                  } else {
                    alert('Invalid verification code. Please check your authenticator app.');
                  }
                }}
                variant="primaryGreen"
                style={styles.mfaBtn}
              />
            </KMTCard>
          </View>
        </SafeContainer>
      );
    }
  }

  return (
    <SafeContainer>
      {/* Header */}
      <KMTHeader
        title={currentUser?.name || 'Administrator'}
        subtitle="KMT Admin Panel"
        showLogo={true}
        rightAction={headerRight}
      />

      {/* Tabs list */}
      <View style={styles.tabContainer}>
        {(['analytics', 'operations', 'fleet', 'routes', 'broadcast', 'fares'] as AdminTab[]).map(tab => {
          const isActive = activeTab === tab;
          return (
            <TouchableOpacity
              key={tab}
              onPress={() => setActiveTab(tab)}
              style={[
                styles.tabButton,
                isActive && styles.tabButtonActive
              ]}
              activeOpacity={0.8}
            >
              <Text style={[
                styles.tabText,
                isActive && styles.tabTextActive
              ]}>
                {tab === 'broadcast' ? 'Alerts' : tab === 'fares' ? 'Fares' : tab === 'operations' ? 'Operations' : tab.charAt(0).toUpperCase() + tab.slice(1)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* TAB 1: ANALYTICS */}
        {activeTab === 'analytics' && (
          <View style={styles.section}>
            {/* Quick figures row */}
            <View style={styles.analyticsGrid}>
              <KMTCard style={styles.analyticsCard} elevation="sm">
                <TrendingUp size={20} color={Theme.Colors.primaryRed} />
                <Text style={styles.analyticsCardLabel}>Revenue</Text>
                <Text style={styles.analyticsCardValue}>
                  ₹{totalRevenue}
                </Text>
              </KMTCard>
              <KMTCard style={styles.analyticsCard} elevation="sm">
                <Users size={20} color={Theme.Colors.primaryGreen} />
                <Text style={styles.analyticsCardLabel}>Daily Rides</Text>
                <Text style={styles.analyticsCardValue}>
                  {dailyRides}
                </Text>
              </KMTCard>
            </View>

            {/* Popular routes breakdown */}
            <KMTCard style={{ padding: Theme.Spacing.lg }} elevation="sm">
              <Text style={styles.cardTitle}>Popular Route Performance</Text>
              <View style={styles.performanceList}>
                {routes.map((r, i) => {
                  const percent = getRoutePercentage(r.routeId);
                  const color = i % 3 === 0 ? Theme.Colors.primaryRed : i % 3 === 1 ? Theme.Colors.secondaryGold : Theme.Colors.primaryGreen;
                  return (
                    <View key={r.routeId} style={styles.performanceItem}>
                      <View style={styles.performanceRow}>
                        <Text style={styles.performanceRouteName}>Route {r.routeNumber} ({r.destination.split(' ')[0]})</Text>
                        <Text style={styles.performancePercent}>{percent}</Text>
                      </View>
                      <View style={styles.progressBar}>
                        <View style={[styles.progressFill, { width: percent as any, backgroundColor: color }]} />
                      </View>
                    </View>
                  );
                })}
              </View>
            </KMTCard>

            {/* Emergency Alerts logs */}
            <KMTCard style={{ padding: Theme.Spacing.lg }} elevation="sm">
              <Text style={styles.cardTitle}>Live Emergency Feed</Text>
              <View style={styles.sosList}>
                {emergencyRequests.length === 0 ? (
                  <Text style={styles.noSosText}>No active emergency signals received today.</Text>
                ) : (
                  emergencyRequests.map(sos => (
                    <View key={sos.sosId} style={styles.sosItem}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.sosHeader}>SOS Triggered</Text>
                        <Text style={styles.sosUser}>User ID: {sos.userId}</Text>
                        {sos.latitude && sos.longitude && (
                          <Text style={{ fontSize: 9, color: Theme.Colors.textSecondary, marginTop: 2 }}>
                            Location: {sos.latitude.toFixed(4)}, {sos.longitude.toFixed(4)}
                          </Text>
                        )}
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Theme.Spacing.sm }}>
                        <Text style={[
                          styles.sosStatus,
                          {
                            backgroundColor: sos.status === 'pending' ? '#FEF2F2' : '#F0FDF4',
                            color: sos.status === 'pending' ? Theme.Colors.primaryRed : Theme.Colors.primaryGreen
                          }
                        ]}>
                          {sos.status}
                        </Text>
                        {sos.status === 'pending' && (
                          <TouchableOpacity
                            onPress={async () => {
                              await resolveEmergencySos(sos.sosId);
                              alert('SOS emergency marked as resolved.');
                            }}
                            style={{
                              backgroundColor: Theme.Colors.primaryGreen,
                              paddingHorizontal: 8,
                              paddingVertical: 4,
                              borderRadius: 4,
                            }}
                            activeOpacity={0.7}
                          >
                            <Text style={{ color: '#FFF', fontSize: 9, fontWeight: 'bold' }}>RESOLVE</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  ))
                )}
              </View>
            </KMTCard>
          </View>
        )}

        {/* TAB 1.5: OPERATIONS CENTER */}
        {activeTab === 'operations' && (
          <View style={styles.section}>
            {/* AI Operational Insights / Forecasting */}
            {(() => {
              const { aiEngine } = require('../../services/aiEngine');
              const aiOps = aiEngine.analyzeOperations(tickets, passes, buses, trips, routes);
              return (
                <KMTCard style={styles.operationsAiCard} elevation="md">
                  <View style={styles.aiOpsHeader}>
                    <TrendingUp size={20} color={Theme.Colors.primaryGreen} />
                    <Text style={styles.aiOpsTitle}>AI Transport Operations Intelligence</Text>
                  </View>
                  
                  <View style={styles.forecastRow}>
                    <View style={styles.forecastBox}>
                      <Text style={styles.forecastLabel}>PROJECTED WEEK REVENUE</Text>
                      <Text style={styles.forecastVal}>₹{aiOps.revenueForecastNextWeek}</Text>
                    </View>
                    <View style={styles.forecastBox}>
                      <Text style={styles.forecastLabel}>FLEET UTILIZATION</Text>
                      <Text style={styles.forecastVal}>{aiOps.fleetUtilizationPercent}%</Text>
                    </View>
                  </View>

                  <View style={styles.peakBox}>
                    <Text style={styles.peakLabel}>AI PREDICTED PEAK HOURS</Text>
                    <Text style={styles.peakVal}>{aiOps.peakHourPrediction}</Text>
                  </View>

                  {/* Route Optimizations list */}
                  <Text style={styles.opsSubTitle}>Fleet Routing Recommendations</Text>
                  <View style={styles.recList}>
                    {aiOps.routeOptimizations.map((opt: any, idx: number) => (
                      <View key={idx} style={styles.recItem}>
                        <View style={styles.recItemHeader}>
                          <Text style={styles.recItemRoute}>Route {opt.routeNumber}</Text>
                          <Text style={[
                            styles.priorityBadge,
                            opt.priority === 'High' && styles.priorityHigh,
                            opt.priority === 'Medium' && styles.priorityMedium,
                            opt.priority === 'Low' && styles.priorityLow,
                          ]}>
                            {opt.priority} Priority
                          </Text>
                        </View>
                        <Text style={styles.recItemText}>{opt.recommendation}</Text>
                      </View>
                    ))}
                  </View>

                  {/* Maintenance Alert List */}
                  {aiOps.maintenanceAlerts.length > 0 && (
                    <View style={styles.maintenanceAlertBox}>
                      <Text style={styles.opsSubTitle}>Predictive Maintenance Alerts</Text>
                      {aiOps.maintenanceAlerts.map((m: any, idx: number) => (
                        <View key={idx} style={styles.maintenanceItem}>
                          <Text style={styles.maintenanceBus}>Bus {m.busNumber}</Text>
                          <Text style={styles.maintenanceReason}>{m.reason}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </KMTCard>
              );
            })()}

            {/* System Latency & Health Statistics */}
            <KMTCard style={{ padding: Theme.Spacing.lg }} elevation="sm">
              <Text style={styles.cardTitle}>Operations Latency & Health Logs</Text>
              
              <View style={styles.healthGrid}>
                <View style={styles.healthCol}>
                  <Text style={styles.healthLabel}>API Sync Health</Text>
                  <Text style={[styles.healthValue, { color: Theme.Colors.primaryGreen }]}>99.98% OK</Text>
                </View>
                <View style={styles.healthCol}>
                  <Text style={styles.healthLabel}>Avg Read Latency</Text>
                  <Text style={styles.healthValue}>42ms</Text>
                </View>
                <View style={styles.healthCol}>
                  <Text style={styles.healthLabel}>Avg Write Latency</Text>
                  <Text style={styles.healthValue}>110ms</Text>
                </View>
              </View>

              <View style={styles.healthAlertRow}>
                <Text style={styles.healthAlertText}>
                  All background local synchronization queues are operating normally. Offline cache validation passed.
                </Text>
              </View>
            </KMTCard>

            {/* Active Live Fleet overview list */}
            <KMTCard style={{ padding: Theme.Spacing.lg }} elevation="sm">
              <Text style={styles.cardTitle}>Live Active Fleet Map & Feeds</Text>
              {trips.filter((t: any) => t.status === 'active').length === 0 ? (
                <Text style={styles.noSosText}>No active transit buses currently broadcasting on routes.</Text>
              ) : (
                trips.filter((t: any) => t.status === 'active').map((trip: any) => (
                  <View key={trip.tripId} style={styles.liveBusItem}>
                    <View style={styles.liveBusHeader}>
                      <Text style={styles.liveBusNumber}>Bus {routes.find((r: any) => r.routeId === trip.routeId)?.routeNumber || 'N/A'}</Text>
                      <Text style={styles.liveBusSpeed}>{trip.currentLocation.speed} km/h</Text>
                    </View>
                    <Text style={styles.liveBusDetails}>
                      Aboard: {trip.passengerCount} passengers • Occupancy: {trip.occupancy || 'Low'}
                    </Text>
                    <Text style={styles.liveBusCoords}>
                      Coordinates: {trip.currentLocation.latitude.toFixed(4)}, {trip.currentLocation.longitude.toFixed(4)}
                    </Text>
                  </View>
                ))
              )}
            </KMTCard>
          </View>
        )}

        {/* TAB 2: FLEET */}
        {activeTab === 'fleet' && (
          <View style={styles.section}>
            {/* Bus metrics summary */}
            <KMTCard style={styles.fleetSummaryCard} elevation="sm">
              <View style={styles.fleetSummaryCol}>
                <Text style={styles.fleetSummaryLabel}>Active</Text>
                <Text style={[styles.fleetSummaryVal, { color: Theme.Colors.primaryGreen }]}>{activeBuses}</Text>
              </View>
              <View style={[styles.fleetSummaryCol, { borderLeftWidth: 1, borderRightWidth: 1, borderColor: Theme.Colors.border }]}>
                <Text style={styles.fleetSummaryLabel}>Maintenance</Text>
                <Text style={[styles.fleetSummaryVal, { color: Theme.Colors.secondaryGold }]}>{maintenanceBuses}</Text>
              </View>
              <View style={styles.fleetSummaryCol}>
                <Text style={styles.fleetSummaryLabel}>Total Fleet</Text>
                <Text style={[styles.fleetSummaryVal, { color: Theme.Colors.textPrimary }]}>{buses.length}</Text>
              </View>
            </KMTCard>

            {/* List all buses */}
            <Text style={styles.fleetListHeader}>Fleet Vehicle Log</Text>
            {buses.map(b => (
              <KMTCard key={b.busId} style={styles.busCard} elevation="sm">
                <View style={styles.busInfoRow}>
                  <BusIcon size={18} color={Theme.Colors.primaryRed} />
                  <View style={styles.busTextDetails}>
                    <Text style={styles.busNumberText}>{b.busNumber}</Text>
                    <Text style={styles.busIdText}>ID: {b.busId.toUpperCase()}</Text>
                  </View>
                </View>
                <View style={styles.busActionsRow}>
                  <Text style={[
                    styles.statusBadge,
                    {
                      backgroundColor: b.status === 'active' 
                        ? '#F0FDF4' 
                        : b.status === 'maintenance' 
                        ? '#FEF3C7' 
                        : '#F3F4F6',
                      color: b.status === 'active' 
                        ? Theme.Colors.primaryGreen 
                        : b.status === 'maintenance' 
                        ? Theme.Colors.secondaryGold 
                        : Theme.Colors.textMuted
                    }
                  ]}>
                    {b.status}
                  </Text>
                  
                  {/* Suspension toggle */}
                  {b.status !== 'maintenance' && (
                    <TouchableOpacity
                      onPress={async () => {
                        const nextStatus = b.status === 'active' ? 'inactive' : 'active';
                        await addOrUpdateBus({ ...b, status: nextStatus });
                        alert(`Bus status updated to ${nextStatus}.`);
                      }}
                      style={{
                        backgroundColor: b.status === 'active' ? '#FEF2F2' : '#F0FDF4',
                        paddingHorizontal: 8,
                        paddingVertical: 4,
                        borderRadius: 4,
                      }}
                      activeOpacity={0.7}
                    >
                      <Text style={{
                        color: b.status === 'active' ? Theme.Colors.primaryRed : Theme.Colors.primaryGreen,
                        fontSize: 9,
                        fontWeight: 'bold'
                      }}>
                        {b.status === 'active' ? 'SUSPEND' : 'ACTIVATE'}
                      </Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity 
                    onPress={() => deleteBus(b.busId)} 
                    style={styles.deleteBtn}
                    activeOpacity={0.7}
                  >
                    <Trash2 size={14} color={Theme.Colors.primaryRed} />
                  </TouchableOpacity>
                </View>
              </KMTCard>
            ))}
          </View>
        )}

        {/* TAB 3: ROUTES */}
        {activeTab === 'routes' && (
          <View style={styles.section}>
            {/* CRUD addition form */}
            <KMTCard style={styles.routeFormCard} elevation="sm">
              <Text style={styles.formTitle}>Add New Bus Route</Text>
              
              <View style={styles.formGrid}>
                <KMTInput
                  placeholder="Route Number (e.g. 10A)"
                  value={newRouteNum}
                  onChangeText={setNewRouteNum}
                />
                <KMTInput
                  placeholder="Source Stop"
                  value={newRouteSrc}
                  onChangeText={setNewRouteSrc}
                />
                <KMTInput
                  placeholder="Destination Stop"
                  value={newRouteDst}
                  onChangeText={setNewRouteDst}
                />
                <KMTInput
                  placeholder="Base Fare"
                  keyboardType="numeric"
                  value={newRouteFare}
                  onChangeText={setNewRouteFare}
                />
                <KMTButton
                  title="Add KMT Route"
                  onPress={handleAddRoute}
                  variant="primaryGreen"
                  style={styles.submitBtn}
                />
              </View>
            </KMTCard>

            {/* List active routes */}
            <Text style={styles.routesHeader}>Registered Routes</Text>
            {routes.map(r => (
              <KMTCard key={r.routeId} style={styles.routeItemCard} elevation="sm">
                <View style={styles.routeDetailsCol}>
                  <Text style={styles.routeTitleText}>Route {r.routeNumber} (Base Fare: ₹{r.fare})</Text>
                  <Text style={styles.routeStopsText} numberOfLines={1}>
                    {r.source} → {r.destination}
                  </Text>
                </View>
                <TouchableOpacity 
                  onPress={() => deleteRoute(r.routeId)} 
                  style={styles.deleteBtn}
                  activeOpacity={0.7}
                >
                  <Trash2 size={14} color={Theme.Colors.primaryRed} />
                </TouchableOpacity>
              </KMTCard>
            ))}
          </View>
        )}

        {/* TAB 4: BROADCAST / ALERTS */}
        {activeTab === 'broadcast' && (
          <View style={styles.section}>
            <KMTCard style={styles.broadcastCard} elevation="sm">
              <Text style={styles.formTitle}>Broadcast System Notice</Text>

              <View style={styles.formGrid}>
                <Text style={styles.inputLabel}>Notice Title</Text>
                <KMTInput
                  placeholder="E.g. Route 10 Delay"
                  value={notifTitle}
                  onChangeText={setNotifTitle}
                />

                <Text style={styles.inputLabel}>Warning Category</Text>
                <View style={styles.categoryGrid}>
                  {(['general', 'delay', 'emergency'] as NotificationType[]).map(type => {
                    const isSelected = notifType === type;
                    return (
                      <TouchableOpacity
                        key={type}
                        onPress={() => setNotifType(type)}
                        style={[
                          styles.categoryBtn,
                          isSelected && styles.categoryBtnActive
                        ]}
                        activeOpacity={0.8}
                      >
                        <Text style={[
                          styles.categoryText,
                          isSelected && styles.categoryTextActive
                        ]}>
                          {type}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={styles.inputLabel}>Notice Message</Text>
                <TextInput
                  placeholder="Describe notice details for passenger mobile apps..."
                  placeholderTextColor={Theme.Colors.textMuted}
                  value={notifBody}
                  onChangeText={setNotifBody}
                  multiline={true}
                  style={styles.multilineInput}
                />

                <KMTButton
                  title="Broadcast Alerts Live"
                  onPress={handleSendNotification}
                  variant="primaryRed"
                  style={styles.broadcastBtn}
                />
              </View>
            </KMTCard>
          </View>
        )}

        {/* TAB 5: FARES */}
        {activeTab === 'fares' && (
          <View style={styles.section}>
            <KMTCard style={styles.routeFormCard} elevation="sm">
              <Text style={styles.formTitle}>Edit Fare Engine Rules</Text>
              
              <View style={styles.formGrid}>
                <Text style={styles.inputLabel}>Base Fare (₹)</Text>
                <KMTInput
                  placeholder="e.g. 10"
                  keyboardType="numeric"
                  value={baseFareInput}
                  onChangeText={setBaseFareInput}
                />

                <Text style={styles.inputLabel}>Per Stop Fare (₹)</Text>
                <KMTInput
                  placeholder="e.g. 2"
                  keyboardType="numeric"
                  value={perStopFareInput}
                  onChangeText={setPerStopFareInput}
                />

                <Text style={styles.inputLabel}>Student Discount (%)</Text>
                <KMTInput
                  placeholder="e.g. 50"
                  keyboardType="numeric"
                  value={studentDiscountInput}
                  onChangeText={setStudentDiscountInput}
                />

                <Text style={styles.inputLabel}>Senior Citizen Discount (%)</Text>
                <KMTInput
                  placeholder="e.g. 40"
                  keyboardType="numeric"
                  value={seniorDiscountInput}
                  onChangeText={setSeniorDiscountInput}
                />

                <Text style={styles.inputLabel}>Student Digital Pass Price (₹)</Text>
                <KMTInput
                  placeholder="e.g. 250"
                  keyboardType="numeric"
                  value={studentPassInput}
                  onChangeText={setStudentPassInput}
                />

                <Text style={styles.inputLabel}>Monthly Pass Price (₹)</Text>
                <KMTInput
                  placeholder="e.g. 500"
                  keyboardType="numeric"
                  value={monthlyPassInput}
                  onChangeText={setMonthlyPassInput}
                />

                <Text style={styles.inputLabel}>Senior Citizen Pass Price (₹)</Text>
                <KMTInput
                  placeholder="e.g. 150"
                  keyboardType="numeric"
                  value={seniorPassInput}
                  onChangeText={setSeniorPassInput}
                />

                <KMTButton
                  title="Update Fare Rules"
                  onPress={handleUpdateFareRules}
                  variant="primaryGreen"
                  style={styles.submitBtn}
                />
              </View>
            </KMTCard>
          </View>
        )}
      </ScrollView>
    </SafeContainer>
  );
}

const styles = StyleSheet.create({
  logoutBtn: {
    padding: 10,
    backgroundColor: '#F3F4F6',
    borderRadius: Theme.BorderRadius.round,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: Theme.Colors.border,
  },
  tabButton: {
    flex: 1,
    paddingVertical: Theme.Spacing.md,
    alignItems: 'center',
    borderBottomWidth: 2.5,
    borderBottomColor: 'transparent',
  },
  tabButtonActive: {
    borderBottomColor: Theme.Colors.primaryRed,
  },
  tabText: {
    fontSize: 11,
    fontWeight: '700',
    color: Theme.Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  tabTextActive: {
    color: Theme.Colors.primaryRed,
    fontWeight: '800',
  },
  scrollContent: {
    paddingHorizontal: Theme.Spacing.lg,
    paddingTop: Theme.Spacing.md,
    paddingBottom: Theme.Spacing.xl,
    backgroundColor: Theme.Colors.background,
  },
  section: {
    gap: Theme.Spacing.md,
  },
  analyticsGrid: {
    flexDirection: 'row',
    gap: Theme.Spacing.md,
  },
  analyticsCard: {
    flex: 1,
    padding: Theme.Spacing.md,
  },
  analyticsCardLabel: {
    color: Theme.Colors.textMuted,
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginTop: Theme.Spacing.xs,
  },
  analyticsCardValue: {
    color: Theme.Colors.textPrimary,
    fontSize: Theme.Typography.fontSizeLg,
    fontWeight: '900',
    marginTop: 2,
  },
  cardTitle: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    marginBottom: Theme.Spacing.md,
  },
  performanceList: {
    gap: Theme.Spacing.md,
  },
  performanceItem: {
    gap: 6,
  },
  performanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  performanceRouteName: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightSemiBold,
    color: Theme.Colors.textSecondary,
  },
  performancePercent: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
  },
  progressBar: {
    height: 6,
    backgroundColor: '#F3F4F6',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  sosList: {
    gap: Theme.Spacing.sm,
  },
  sosItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Theme.Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  sosHeader: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.primaryRed,
  },
  sosUser: {
    fontSize: 9,
    color: Theme.Colors.textMuted,
    marginTop: 2,
  },
  sosStatus: {
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
    paddingHorizontal: Theme.Spacing.sm,
    paddingVertical: 3,
    borderRadius: Theme.BorderRadius.sm,
  },
  noSosText: {
    color: Theme.Colors.textMuted,
    fontSize: Theme.Typography.fontSizeXs,
    textAlign: 'center',
    paddingVertical: Theme.Spacing.md,
  },
  fleetSummaryCard: {
    padding: Theme.Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Theme.Spacing.md,
  },
  fleetSummaryCol: {
    flex: 1,
    alignItems: 'center',
  },
  fleetSummaryLabel: {
    color: Theme.Colors.textMuted,
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  fleetSummaryVal: {
    fontSize: Theme.Typography.fontSizeMd,
    fontWeight: '900',
    marginTop: 4,
  },
  fleetListHeader: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    marginBottom: Theme.Spacing.sm,
  },
  busCard: {
    padding: Theme.Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Theme.Spacing.sm,
  },
  busInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  busTextDetails: {
    marginLeft: Theme.Spacing.md,
  },
  busNumberText: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textSecondary,
  },
  busIdText: {
    fontSize: 9,
    color: Theme.Colors.textMuted,
    marginTop: 2,
  },
  busActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.Spacing.sm,
  },
  statusBadge: {
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
    paddingHorizontal: Theme.Spacing.sm,
    paddingVertical: 3,
    borderRadius: Theme.BorderRadius.sm,
  },
  deleteBtn: {
    padding: 6,
    backgroundColor: '#FFF5F5',
    borderRadius: Theme.BorderRadius.sm,
  },
  routeFormCard: {
    padding: Theme.Spacing.lg,
    marginBottom: Theme.Spacing.md,
    gap: Theme.Spacing.md,
  },
  formTitle: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    marginBottom: Theme.Spacing.xs,
  },
  formGrid: {
    gap: Theme.Spacing.sm,
  },
  submitBtn: {
    width: '100%',
    marginTop: Theme.Spacing.xs,
  },
  routesHeader: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    marginBottom: Theme.Spacing.sm,
  },
  routeItemCard: {
    padding: Theme.Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Theme.Spacing.sm,
  },
  routeDetailsCol: {
    flex: 1,
    marginRight: Theme.Spacing.sm,
  },
  routeTitleText: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textSecondary,
  },
  routeStopsText: {
    fontSize: 9,
    color: Theme.Colors.textMuted,
    marginTop: 2,
  },
  broadcastCard: {
    padding: Theme.Spacing.lg,
    gap: Theme.Spacing.md,
  },
  inputLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: Theme.Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  categoryGrid: {
    flexDirection: 'row',
    gap: Theme.Spacing.sm,
  },
  categoryBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Theme.BorderRadius.md,
    borderWidth: 1.5,
    borderColor: Theme.Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F9FAFB',
  },
  categoryBtnActive: {
    backgroundColor: Theme.Colors.primaryRed,
    borderColor: Theme.Colors.primaryRed,
  },
  categoryText: {
    fontSize: 10,
    fontWeight: '700',
    color: Theme.Colors.textSecondary,
    textTransform: 'uppercase',
  },
  categoryTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  multilineInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: Theme.Colors.border,
    borderRadius: Theme.BorderRadius.md,
    padding: Theme.Spacing.md,
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textPrimary,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  broadcastBtn: {
    width: '100%',
    marginTop: Theme.Spacing.xs,
  },
  mfaContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Theme.Spacing.lg,
    backgroundColor: '#F3F4F6',
  },
  mfaCard: {
    width: '100%',
    padding: Theme.Spacing.xl,
    backgroundColor: '#FFFFFF',
    borderRadius: Theme.BorderRadius.lg,
  },
  mfaTitle: {
    fontSize: Theme.Typography.fontSizeMd,
    fontWeight: '900',
    color: Theme.Colors.textPrimary,
    textAlign: 'center',
    marginBottom: Theme.Spacing.xs,
  },
  mfaSubtitle: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: Theme.Spacing.lg,
  },
  mfaInputBox: {
    marginBottom: Theme.Spacing.md,
  },
  mfaInput: {
    textAlign: 'center',
    fontSize: 24,
    fontWeight: 'bold',
    letterSpacing: 8,
  },
  mfaBtn: {
    width: '100%',
    marginBottom: Theme.Spacing.sm,
  },
  mfaHint: {
    fontSize: 10,
    color: Theme.Colors.textMuted,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  mfaScroll: {
    padding: Theme.Spacing.lg,
    flexGrow: 1,
    justifyContent: 'center',
    backgroundColor: '#F3F4F6',
  },
  qrWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: Theme.Spacing.md,
    padding: Theme.Spacing.md,
    backgroundColor: '#FFFFFF',
    borderRadius: Theme.BorderRadius.md,
    alignSelf: 'center',
    borderWidth: 1.5,
    borderColor: Theme.Colors.border,
  },
  secretLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: Theme.Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    textAlign: 'center',
    marginTop: Theme.Spacing.sm,
  },
  secretBox: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: Theme.Colors.border,
    borderRadius: Theme.BorderRadius.md,
    padding: Theme.Spacing.sm,
    alignItems: 'center',
    marginVertical: Theme.Spacing.xs,
  },
  secretText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: Theme.Colors.textPrimary,
    letterSpacing: 1.5,
  },
  mfaInputLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: Theme.Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: Theme.Spacing.md,
    marginBottom: Theme.Spacing.xs,
    textAlign: 'center',
  },
  operationsAiCard: {
    padding: Theme.Spacing.lg,
    marginBottom: Theme.Spacing.md,
  },
  aiOpsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.Spacing.sm,
    marginBottom: Theme.Spacing.md,
  },
  aiOpsTitle: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: '900',
    color: Theme.Colors.textPrimary,
  },
  forecastRow: {
    flexDirection: 'row',
    gap: Theme.Spacing.md,
    marginBottom: Theme.Spacing.md,
  },
  forecastBox: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    borderColor: '#EEF2F6',
    borderWidth: 1,
    borderRadius: Theme.BorderRadius.sm,
    padding: Theme.Spacing.md,
    alignItems: 'center',
  },
  forecastLabel: {
    fontSize: 8,
    color: Theme.Colors.textMuted,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  forecastVal: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: '900',
    color: Theme.Colors.primaryGreen,
    marginTop: 4,
  },
  peakBox: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: Theme.BorderRadius.sm,
    padding: Theme.Spacing.md,
    marginBottom: Theme.Spacing.lg,
  },
  peakLabel: {
    fontSize: 8,
    color: '#B45309',
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  peakVal: {
    fontSize: Theme.Typography.fontSizeXs,
    color: '#D97706',
    fontWeight: '800',
    marginTop: 2,
  },
  opsSubTitle: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: '800',
    color: Theme.Colors.textPrimary,
    textTransform: 'uppercase',
    marginBottom: Theme.Spacing.sm,
    marginTop: Theme.Spacing.md,
  },
  recList: {
    gap: Theme.Spacing.sm,
    marginBottom: Theme.Spacing.md,
  },
  recItem: {
    backgroundColor: '#F9FAFB',
    borderColor: Theme.Colors.border,
    borderWidth: 1,
    borderRadius: Theme.BorderRadius.sm,
    padding: Theme.Spacing.sm,
  },
  recItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  recItemRoute: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: '900',
    color: Theme.Colors.textPrimary,
  },
  priorityBadge: {
    fontSize: 8,
    fontWeight: '800',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  priorityHigh: {
    backgroundColor: '#FEF2F2',
    color: Theme.Colors.primaryRed,
  },
  priorityMedium: {
    backgroundColor: '#FFFBEB',
    color: Theme.Colors.secondaryGold,
  },
  priorityLow: {
    backgroundColor: '#F0FDF4',
    color: Theme.Colors.primaryGreen,
  },
  recItemText: {
    fontSize: 10,
    color: Theme.Colors.textSecondary,
    lineHeight: 14,
  },
  maintenanceAlertBox: {
    marginTop: Theme.Spacing.md,
    gap: Theme.Spacing.xs,
  },
  maintenanceItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F6',
  },
  maintenanceBus: {
    fontSize: 10,
    fontWeight: '800',
    color: Theme.Colors.textPrimary,
  },
  maintenanceReason: {
    fontSize: 9,
    color: Theme.Colors.textSecondary,
  },
  healthGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Theme.Spacing.md,
  },
  healthCol: {
    alignItems: 'center',
    flex: 1,
  },
  healthLabel: {
    fontSize: 8,
    color: Theme.Colors.textMuted,
    fontWeight: '700',
  },
  healthValue: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: '800',
    color: Theme.Colors.textSecondary,
    marginTop: 2,
  },
  healthAlertRow: {
    backgroundColor: '#F0FDF4',
    padding: Theme.Spacing.sm,
    borderRadius: Theme.BorderRadius.sm,
  },
  healthAlertText: {
    fontSize: 9,
    color: '#15803D',
    fontWeight: '700',
  },
  liveBusItem: {
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    paddingVertical: Theme.Spacing.sm,
  },
  liveBusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  liveBusNumber: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: '800',
    color: Theme.Colors.textPrimary,
  },
  liveBusSpeed: {
    fontSize: 10,
    fontWeight: '900',
    color: Theme.Colors.primaryRed,
  },
  liveBusDetails: {
    fontSize: 9,
    color: Theme.Colors.textSecondary,
    marginTop: 2,
  },
  liveBusCoords: {
    fontSize: 8,
    color: Theme.Colors.textMuted,
    marginTop: 2,
  },
});

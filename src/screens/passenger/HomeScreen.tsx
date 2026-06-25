import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { useAppStore } from '../../store/appStore';
import { MapPin, Search, QrCode, CreditCard, ShieldAlert, Bell, LogOut, ArrowRight } from 'lucide-react-native';
import { SafeContainer, KMTHeader, KMTCard } from '../../components/DesignSystem';
import { Theme } from '../../theme/theme';
import { permissionManager, PermissionStatus } from '../../services/permissionManager';
import { PermissionEducationModal } from '../../components/PermissionEducationModal';
import * as Notifications from 'expo-notifications';
import { firestoreService } from '../../services/firestoreService';

export default function HomeScreen({ navigation }: any) {
  const { currentUser, logoutUser, stops, trips, triggerEmergencySos, notifications } = useAppStore();
  const [sosActive, setSosActive] = useState(false);

  // Permission states
  const [showEducationModal, setShowEducationModal] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<PermissionStatus>('undetermined');

  const registerPushToken = async () => {
    try {
      const tokenResult = await Notifications.getExpoPushTokenAsync();
      const token = tokenResult.data;
      if (token && currentUser) {
        const userProfile = await firestoreService.getDoc('users', currentUser.uid);
        const currentTokens = userProfile?.pushTokens || [];
        if (!currentTokens.includes(token)) {
          const updatedTokens = [...currentTokens, token];
          await firestoreService.updateDoc('users', currentUser.uid, {
            pushTokens: updatedTokens
          });
          console.log("Successfully registered push token in Firestore:", token);
        }
      }
    } catch (err) {
      console.warn("Failed to register push token:", err);
    }
  };

  useEffect(() => {
    const checkNotificationPermission = async () => {
      const status = await permissionManager.checkPermission('notifications');
      setPermissionStatus(status);
      if (status === 'granted') {
        registerPushToken();
      } else if (status === 'undetermined' || status === 'denied') {
        // Show modal once on mount
        setShowEducationModal(true);
      }
    };
    checkNotificationPermission();
  }, []);

  const handleConfirmPermission = async () => {
    setShowEducationModal(false);
    const status = await permissionManager.requestPermission('notifications');
    setPermissionStatus(status);
    if (status === 'granted') {
      alert("Notifications enabled! You'll receive real-time bus alerts.");
      registerPushToken();
    }
  };

  const handleOpenSettings = async () => {
    setShowEducationModal(false);
    await permissionManager.openSettings();
  };

  const activeNotifs = notifications.length;

  const handleSos = async () => {
    Alert.alert(
      "EMERGENCY SOS",
      "This will immediately report your live GPS coordinates to KMT Dispatch and contact emergency services. Proceed?",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "YES, TRIGGER", 
          style: "destructive",
          onPress: async () => {
            setSosActive(true);
            // Simulate Passenger location (near CBS stop)
            await triggerEmergencySos(16.7026, 74.2400);
            Alert.alert("SOS Triggered", "Emergency team is notified. Please stay where you are. Assistance is on the way.");
            setTimeout(() => setSosActive(false), 5000);
          } 
        }
      ]
    );
  };

  // Header Right Actions (Bell & Logout)
  const headerRight = (
    <View style={styles.headerRightContainer}>
      <TouchableOpacity 
        onPress={() => navigation.navigate('Notifications')}
        activeOpacity={0.7}
        style={styles.headerIconButton}
      >
        <Bell size={20} color={Theme.Colors.textPrimary} />
        {activeNotifs > 0 && (
          <View style={styles.notificationDot} />
        )}
      </TouchableOpacity>

      <TouchableOpacity 
        onPress={logoutUser}
        activeOpacity={0.7}
        style={styles.headerIconButton}
      >
        <LogOut size={20} color={Theme.Colors.primaryRed} />
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeContainer>
      {/* Top Header */}
      <KMTHeader
        title={currentUser?.name || 'KMT Passenger'}
        subtitle="Welcome back"
        showLogo={true}
        rightAction={headerRight}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Route Planner Search Mockup */}
        <KMTCard 
          onPress={() => navigation.navigate('RoutePlanner')} 
          style={styles.searchCard}
          elevation="sm"
        >
          <Search size={22} color={Theme.Colors.primaryRed} />
          <View style={styles.searchInfo}>
            <Text style={styles.searchTitle}>Where are you heading?</Text>
            <Text style={styles.searchSubtitle}>Search route by source & destination stops</Text>
          </View>
        </KMTCard>

        {/* Quick Actions Grid */}
        <Text style={styles.sectionTitle}>Quick Services</Text>
        <View style={styles.grid}>
          {/* Live Tracking */}
          <KMTCard
            onPress={() => navigation.navigate('LiveTracking')}
            style={styles.gridItem}
            elevation="sm"
          >
            <View style={[styles.iconBox, { backgroundColor: '#FFF5F5' }]}>
              <MapPin size={22} color={Theme.Colors.primaryRed} />
            </View>
            <Text style={styles.gridItemTitle}>Live Tracking</Text>
            <Text style={styles.gridItemDesc}>Locate active KMT buses</Text>
          </KMTCard>

          {/* Buy Ticket */}
          <KMTCard
            onPress={() => navigation.navigate('TicketPurchase')}
            style={styles.gridItem}
            elevation="sm"
          >
            <View style={[styles.iconBox, { backgroundColor: '#FEF3C7' }]}>
              <QrCode size={22} color={Theme.Colors.secondaryGold} />
            </View>
            <Text style={styles.gridItemTitle}>QR Ticketing</Text>
            <Text style={styles.gridItemDesc}>Single trip digital ticket</Text>
          </KMTCard>

          {/* Digital Pass */}
          <KMTCard
            onPress={() => navigation.navigate('PassesTab')}
            style={styles.gridItem}
            elevation="sm"
          >
            <View style={[styles.iconBox, { backgroundColor: '#EFF6FF' }]}>
              <CreditCard size={22} color="#1D4ED8" />
            </View>
            <Text style={styles.gridItemTitle}>Digital Pass</Text>
            <Text style={styles.gridItemDesc}>Student, Monthly, Senior</Text>
          </KMTCard>

          {/* Nearby Stops */}
          <KMTCard
            onPress={() => navigation.navigate('BusStops')}
            style={styles.gridItem}
            elevation="sm"
          >
            <View style={[styles.iconBox, { backgroundColor: '#ECFDF5' }]}>
              <MapPin size={22} color={Theme.Colors.success} />
            </View>
            <Text style={styles.gridItemTitle}>Bus Stops</Text>
            <Text style={styles.gridItemDesc}>Find nearby stops & ETAs</Text>
          </KMTCard>
        </View>

        {/* Emergency SOS Banner */}
        <TouchableOpacity
          onPress={handleSos}
          activeOpacity={0.9}
          style={[
            styles.sosBanner,
            sosActive ? styles.sosBannerActive : styles.sosBannerInactive
          ]}
        >
          <View style={styles.sosLeft}>
            <ShieldAlert size={28} color={sosActive ? "#FFFFFF" : Theme.Colors.primaryRed} />
            <View style={styles.sosTextContainer}>
              <Text style={[styles.sosTitle, sosActive ? styles.textWhite : styles.textRed]}>
                EMERGENCY SOS BUTTON
              </Text>
              <Text style={[styles.sosSubtitle, sosActive ? styles.textRedLight : styles.textRedDark]}>
                Tap to broadcast location to dispatchers
              </Text>
            </View>
          </View>
          <ArrowRight size={18} color={sosActive ? "#FFFFFF" : Theme.Colors.primaryRed} />
        </TouchableOpacity>

        {/* Nearby Stops Preview */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitleNoMargin}>Nearby Stops</Text>
          <TouchableOpacity onPress={() => navigation.navigate('BusStops')} activeOpacity={0.7}>
            <Text style={styles.viewAllText}>View All</Text>
          </TouchableOpacity>
        </View>

        {stops.slice(0, 3).map((stop) => {
          const arrivingCount = trips.filter(t => t.status === 'active').length;
          return (
            <KMTCard
              key={stop.stopId}
              onPress={() => navigation.navigate('BusStops')}
              style={styles.stopCard}
              elevation="sm"
            >
              <View style={styles.stopLeft}>
                <View style={styles.stopIconBox}>
                  <MapPin size={18} color={Theme.Colors.textSecondary} />
                </View>
                <View style={styles.stopInfo}>
                  <Text style={styles.stopName} numberOfLines={1}>
                    {stop.name}
                  </Text>
                  <Text style={styles.stopDesc}>
                    {arrivingCount > 0 ? `${arrivingCount} buses arriving soon` : 'No active buses arriving'}
                  </Text>
                </View>
              </View>
              <View style={styles.stopDistanceBadge}>
                <Text style={styles.stopDistanceText}>~200m</Text>
              </View>
            </KMTCard>
          );
        })}

        {/* Rate KMT Feedback Quick Link */}
        <KMTCard
          onPress={() => navigation.navigate('Feedback')}
          style={styles.feedbackCard}
          elevation="sm"
        >
          <View>
            <Text style={styles.feedbackTitle}>Submit Transit Feedback</Text>
            <Text style={styles.feedbackSubtitle}>Help KMT improve services & buses</Text>
          </View>
          <Text style={styles.feedbackAction}>Rate & Report</Text>
        </KMTCard>
      </ScrollView>

      {/* Permission Explanation Modal */}
      <PermissionEducationModal
        visible={showEducationModal}
        type="notifications"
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
    gap: Theme.Spacing.sm,
  },
  headerIconButton: {
    padding: 10,
    backgroundColor: '#F3F4F6',
    borderRadius: Theme.BorderRadius.round,
    position: 'relative',
  },
  notificationDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: Theme.Colors.primaryRed,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  scrollContent: {
    paddingHorizontal: Theme.Spacing.lg,
    paddingTop: Theme.Spacing.md,
    paddingBottom: Theme.Spacing.xl,
  },
  searchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Theme.Spacing.md,
    marginBottom: Theme.Spacing.lg,
  },
  searchInfo: {
    marginLeft: Theme.Spacing.md,
    flex: 1,
  },
  searchTitle: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
  },
  searchSubtitle: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textMuted,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: Theme.Typography.fontSizeMd,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    marginBottom: Theme.Spacing.sm,
  },
  sectionTitleNoMargin: {
    fontSize: Theme.Typography.fontSizeMd,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Theme.Spacing.md,
    marginBottom: Theme.Spacing.lg,
  },
  gridItem: {
    flex: 1,
    minWidth: '45%',
    padding: Theme.Spacing.md,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: Theme.BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Theme.Spacing.sm,
  },
  gridItemTitle: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
  },
  gridItemDesc: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textSecondary,
    marginTop: 2,
  },
  sosBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Theme.Spacing.md,
    borderRadius: Theme.BorderRadius.lg,
    borderWidth: 1.5,
    marginBottom: Theme.Spacing.lg,
  },
  sosBannerActive: {
    backgroundColor: Theme.Colors.danger,
    borderColor: Theme.Colors.danger,
  },
  sosBannerInactive: {
    backgroundColor: '#FFF5F5',
    borderColor: '#FEE2E2',
  },
  sosLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  sosTextContainer: {
    marginLeft: Theme.Spacing.sm,
    flex: 1,
  },
  sosTitle: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
  },
  sosSubtitle: {
    fontSize: Theme.Typography.fontSizeXs,
    marginTop: 2,
  },
  textWhite: {
    color: '#FFFFFF',
  },
  textRed: {
    color: Theme.Colors.primaryRed,
  },
  textRedLight: {
    color: '#FEE2E2',
  },
  textRedDark: {
    color: '#EF4444',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Theme.Spacing.sm,
  },
  viewAllText: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.primaryGreen,
  },
  stopCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Theme.Spacing.md,
    marginBottom: Theme.Spacing.sm,
  },
  stopLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  stopIconBox: {
    backgroundColor: '#F3F4F6',
    padding: Theme.Spacing.sm,
    borderRadius: Theme.BorderRadius.md,
  },
  stopInfo: {
    marginLeft: Theme.Spacing.md,
    flex: 1,
  },
  stopName: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
  },
  stopDesc: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textSecondary,
    marginTop: 2,
  },
  stopDistanceBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: Theme.Spacing.sm,
    paddingVertical: 4,
    borderRadius: Theme.BorderRadius.round,
    marginLeft: Theme.Spacing.xs,
  },
  stopDistanceText: {
    color: Theme.Colors.success,
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
  },
  feedbackCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Theme.Spacing.md,
    marginTop: Theme.Spacing.md,
  },
  feedbackTitle: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
  },
  feedbackSubtitle: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textSecondary,
    marginTop: 2,
  },
  feedbackAction: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.primaryGreen,
  },
});


import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { SafeContainer, KMTHeader, KMTCard, KMTButton } from '../../components/DesignSystem';
import { Theme } from '../../theme/theme';
import { ShieldCheck, MapPin, Camera, Bell, Eye, Settings } from 'lucide-react-native';
import { permissionManager, PermissionStatus } from '../../services/permissionManager';
import { useIsFocused } from '@react-navigation/native';

export default function PrivacyScreen({ navigation }: any) {
  const isFocused = useIsFocused();
  const [loading, setLoading] = useState(true);
  const [statuses, setStatuses] = useState<{
    location: PermissionStatus;
    camera: PermissionStatus;
    notifications: PermissionStatus;
  }>({
    location: 'undetermined',
    camera: 'undetermined',
    notifications: 'undetermined',
  });

  const checkAllPermissions = async () => {
    setLoading(true);
    const location = await permissionManager.checkPermission('location');
    const camera = await permissionManager.checkPermission('camera');
    const notifications = await permissionManager.checkPermission('notifications');
    
    setStatuses({ location, camera, notifications });
    setLoading(false);
  };

  useEffect(() => {
    if (isFocused) {
      checkAllPermissions();
    }
  }, [isFocused]);

  const handleOpenSettings = async () => {
    await permissionManager.openSettings();
  };

  const getStatusColor = (status: PermissionStatus) => {
    switch (status) {
      case 'granted':
        return { bg: '#ECFDF5', text: '#059669', label: 'Enabled' };
      case 'blocked':
        return { bg: '#FEF2F2', text: '#DC2626', label: 'Blocked' };
      case 'denied':
        return { bg: '#FFFBEB', text: '#D97706', label: 'Denied' };
      default:
        return { bg: '#F3F4F6', text: '#6B7280', label: 'Not Requested' };
    }
  };

  return (
    <SafeContainer>
      <KMTHeader 
        title="Privacy & Permissions" 
        showBack={true} 
        onBackPress={() => navigation.goBack()} 
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Intro */}
        <KMTCard style={styles.introCard} elevation="sm">
          <View style={styles.iconContainer}>
            <ShieldCheck size={32} color={Theme.Colors.primaryGreen} />
          </View>
          <Text style={styles.introTitle}>Your Privacy is Secured</Text>
          <Text style={styles.introText}>
            Kolhapur Municipal Transport (KMT) is committed to protecting your security. We collect minimal information and use device resources strictly when necessary for transit features.
          </Text>
        </KMTCard>

        {/* Live Permission Dashboard */}
        <Text style={styles.sectionTitle}>App Permissions Dashboard</Text>
        
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color={Theme.Colors.primaryRed} />
            <Text style={styles.loadingText}>Fetching permissions status...</Text>
          </View>
        ) : (
          <View style={styles.dashboardContainer}>
            {/* Location */}
            <KMTCard style={styles.permCard} elevation="sm">
              <View style={styles.permHeader}>
                <View style={styles.permTitleRow}>
                  <MapPin size={20} color={Theme.Colors.primaryRed} />
                  <View style={styles.permTitleCol}>
                    <Text style={styles.permName}>Location Tracking</Text>
                    <Text style={styles.permDesc}>Required for live bus tracking, nearby stops, and ETA calculations.</Text>
                  </View>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: getStatusColor(statuses.location).bg }]}>
                  <Text style={[styles.statusBadgeText, { color: getStatusColor(statuses.location).text }]}>
                    {getStatusColor(statuses.location).label}
                  </Text>
                </View>
              </View>
            </KMTCard>

            {/* Camera */}
            <KMTCard style={styles.permCard} elevation="sm">
              <View style={styles.permHeader}>
                <View style={styles.permTitleRow}>
                  <Camera size={20} color={Theme.Colors.primaryRed} />
                  <View style={styles.permTitleCol}>
                    <Text style={styles.permName}>Camera Scanner</Text>
                    <Text style={styles.permDesc}>Required for conductors to scan passenger ticket barcodes and passes.</Text>
                  </View>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: getStatusColor(statuses.camera).bg }]}>
                  <Text style={[styles.statusBadgeText, { color: getStatusColor(statuses.camera).text }]}>
                    {getStatusColor(statuses.camera).label}
                  </Text>
                </View>
              </View>
            </KMTCard>

            {/* Notifications */}
            <KMTCard style={styles.permCard} elevation="sm">
              <View style={styles.permHeader}>
                <View style={styles.permTitleRow}>
                  <Bell size={20} color={Theme.Colors.primaryRed} />
                  <View style={styles.permTitleCol}>
                    <Text style={styles.permName}>Push Alerts & Notices</Text>
                    <Text style={styles.permDesc}>Used to push bus delay alerts, cancel route notices, and ticket receipts.</Text>
                  </View>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: getStatusColor(statuses.notifications).bg }]}>
                  <Text style={[styles.statusBadgeText, { color: getStatusColor(statuses.notifications).text }]}>
                    {getStatusColor(statuses.notifications).label}
                  </Text>
                </View>
              </View>
            </KMTCard>

            {/* Open Settings button */}
            <KMTButton
              title="Manage Settings Manually"
              onPress={handleOpenSettings}
              variant="outline"
              icon={<Settings size={18} color={Theme.Colors.textSecondary} />}
              style={styles.settingsBtn}
            />
          </View>
        )}

        {/* Data Clause Card */}
        <Text style={styles.sectionTitle}>Privacy Clauses & Disclosures</Text>
        <KMTCard style={styles.clauseCard} elevation="sm">
          <View style={styles.clauseItem}>
            <View style={styles.clauseTitleRow}>
              <Eye size={16} color={Theme.Colors.primaryGreen} />
              <Text style={styles.clauseTitle}>1. Data Collection & Security</Text>
            </View>
            <Text style={styles.clauseText}>
              All user logins, purchases, and payments are processed via Google Firebase Authentication and Cloud Firestore. We store emails, names, and phone numbers securely. We never share your data.
            </Text>
          </View>

          <View style={[styles.clauseItem, styles.clauseBorder]}>
            <View style={styles.clauseTitleRow}>
              <Eye size={16} color={Theme.Colors.primaryGreen} />
              <Text style={styles.clauseTitle}>2. Location Telemetry usage</Text>
            </View>
            <Text style={styles.clauseText}>
              Location coordinate telemetry is read only when actively loading tracking dashboards or planner maps. Coordinate data is never persistently archived or logged on servers.
            </Text>
          </View>

          <View style={[styles.clauseItem, styles.clauseBorder]}>
            <View style={styles.clauseTitleRow}>
              <Eye size={16} color={Theme.Colors.primaryGreen} />
              <Text style={styles.clauseTitle}>3. Storage & Camera usage</Text>
            </View>
            <Text style={styles.clauseText}>
              Camera captures are executed locally inside conductor terminals for barcode reading. Storage directories are accessed locally to download receipt documents.
            </Text>
          </View>
        </KMTCard>
      </ScrollView>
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
  introCard: {
    padding: Theme.Spacing.lg,
    alignItems: 'center',
    marginBottom: Theme.Spacing.lg,
  },
  iconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#ECFDF5',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Theme.Spacing.md,
  },
  introTitle: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    marginBottom: Theme.Spacing.xs,
  },
  introText: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  sectionTitle: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: '800',
    textTransform: 'uppercase',
    color: Theme.Colors.textSecondary,
    marginBottom: Theme.Spacing.sm,
    letterSpacing: 0.5,
  },
  loadingContainer: {
    paddingVertical: Theme.Spacing.xl,
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textMuted,
  },
  dashboardContainer: {
    gap: Theme.Spacing.sm,
    marginBottom: Theme.Spacing.lg,
  },
  permCard: {
    padding: Theme.Spacing.md,
  },
  permHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  permTitleRow: {
    flexDirection: 'row',
    flex: 1,
    marginRight: Theme.Spacing.md,
  },
  permTitleCol: {
    marginLeft: Theme.Spacing.md,
    flex: 1,
  },
  permName: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
  },
  permDesc: {
    fontSize: 10,
    color: Theme.Colors.textMuted,
    marginTop: 4,
    lineHeight: 14,
  },
  statusBadge: {
    paddingHorizontal: Theme.Spacing.sm,
    paddingVertical: 4,
    borderRadius: Theme.BorderRadius.sm,
    alignSelf: 'flex-start',
  },
  statusBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  settingsBtn: {
    width: '100%',
    marginTop: Theme.Spacing.xs,
  },
  clauseCard: {
    padding: Theme.Spacing.lg,
  },
  clauseItem: {
    gap: 6,
  },
  clauseBorder: {
    borderTopWidth: 1,
    borderTopColor: Theme.Colors.border,
    paddingTop: Theme.Spacing.md,
    marginTop: Theme.Spacing.md,
  },
  clauseTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  clauseTitle: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    marginLeft: Theme.Spacing.sm,
  },
  clauseText: {
    fontSize: 10,
    color: Theme.Colors.textSecondary,
    lineHeight: 15,
  },
});

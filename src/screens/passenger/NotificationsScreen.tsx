import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useAppStore } from '../../store/appStore';
import { Clock, ShieldAlert, AlertTriangle, Info } from 'lucide-react-native';
import { SafeContainer, KMTHeader, KMTEmptyState } from '../../components/DesignSystem';
import { Theme } from '../../theme/theme';

export default function NotificationsScreen({ navigation }: any) {
  const { notifications } = useAppStore();

  const getNotifIcon = (type: string) => {
    if (type === 'delay') return <Clock size={20} color={Theme.Colors.secondaryGold} />;
    if (type === 'emergency') return <ShieldAlert size={20} color={Theme.Colors.primaryRed} />;
    if (type === 'route_change') return <AlertTriangle size={20} color={Theme.Colors.info} />;
    return <Info size={20} color={Theme.Colors.textSecondary} />;
  };

  const getNotifStyles = (type: string) => {
    if (type === 'delay') return { bg: '#FEF3C7', border: '#FDE68A' };
    if (type === 'emergency') return { bg: '#FEE2E2', border: '#FCA5A5' };
    if (type === 'route_change') return { bg: '#EFF6FF', border: '#BFDBFE' };
    return { bg: '#F3F4F6', border: '#E5E7EB' };
  };

  return (
    <SafeContainer>
      {/* Header */}
      <KMTHeader
        title="KMT Notifications"
        showBack={true}
        onBackPress={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {notifications.length === 0 ? (
          <KMTEmptyState
            title="No Notifications"
            description="You are up to date! System alerts will appear here."
            icon={<Info size={36} color={Theme.Colors.textMuted} />}
          />
        ) : (
          notifications.map((notif) => {
            const time = new Date(notif.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            const stylesNotif = getNotifStyles(notif.type);
            return (
              <View
                key={notif.notificationId}
                style={[
                  styles.notifCard,
                  { backgroundColor: stylesNotif.bg, borderColor: stylesNotif.border }
                ]}
              >
                <View style={styles.iconWrapper}>
                  {getNotifIcon(notif.type)}
                </View>
                <View style={styles.notifBody}>
                  <View style={styles.notifHeader}>
                    <Text style={styles.notifTitle} numberOfLines={1}>{notif.title}</Text>
                    <Text style={styles.notifTime}>{time}</Text>
                  </View>
                  <Text style={styles.notifText}>{notif.body}</Text>
                </View>
              </View>
            );
          })
        )}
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
  notifCard: {
    padding: Theme.Spacing.md,
    borderRadius: Theme.BorderRadius.lg,
    borderWidth: 1,
    marginBottom: Theme.Spacing.sm,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  iconWrapper: {
    padding: Theme.Spacing.sm,
    backgroundColor: '#FFFFFF',
    borderRadius: Theme.BorderRadius.md,
    marginRight: Theme.Spacing.md,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 1,
    elevation: 1,
  },
  notifBody: {
    flex: 1,
  },
  notifHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  notifTitle: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    flex: 1,
    marginRight: Theme.Spacing.sm,
  },
  notifTime: {
    fontSize: 9,
    color: Theme.Colors.textMuted,
    fontWeight: Theme.Typography.fontWeightSemiBold,
  },
  notifText: {
    fontSize: Theme.Typography.fontSizeSm,
    color: Theme.Colors.textSecondary,
    lineHeight: 18,
    marginTop: 6,
  },
});


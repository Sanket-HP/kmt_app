import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity } from 'react-native';
import { Theme } from '../theme/theme';
import { KMTCard, KMTButton } from './DesignSystem';
import { MapPin, Camera, Bell, FolderDown, ShieldAlert } from 'lucide-react-native';
import { PermissionType, PermissionStatus } from '../services/permissionManager';

interface PermissionEducationModalProps {
  visible: boolean;
  type: PermissionType;
  status: PermissionStatus;
  onCancel: () => void;
  onConfirm: () => void;
  onOpenSettings: () => void;
}

export function PermissionEducationModal({
  visible,
  type,
  status,
  onCancel,
  onConfirm,
  onOpenSettings
}: PermissionEducationModalProps) {
  
  const getContent = () => {
    const isBlocked = status === 'blocked';
    
    switch (type) {
      case 'location':
        return {
          icon: <MapPin size={36} color={Theme.Colors.primaryRed} />,
          title: "Location Permission Required",
          description: isBlocked
            ? "Location permission is permanently denied. To search nearby bus stops, track active bus positions on the map, and get arrival ETAs, please enable location services in your phone settings."
            : "Allow location access to find nearby bus stops, calculate route durations, and watch live bus tracking. KMT Connect uses this to deliver accurate travel timetables.",
          benefits: ["Find nearest bus terminal", "Live bus position maps", "Accurate arrival ETA updates"],
          actionLabel: isBlocked ? "Open System Settings" : "Enable Location Access",
        };
      case 'camera':
        return {
          icon: <Camera size={36} color={Theme.Colors.primaryRed} />,
          title: "Camera Access Required",
          description: isBlocked
            ? "Camera permission is permanently denied. To scan passenger QR tickets and digital passes, please grant camera access in your phone settings."
            : "Enable camera access to scan physical or mobile bus tickets, verify digital passes instantly, and process scanned ticket logs.",
          benefits: ["Scan bus tickets", "Verify passenger digital passes", "Scan promotion QR codes"],
          actionLabel: isBlocked ? "Open System Settings" : "Grant Camera Access",
        };
      case 'notifications':
        return {
          icon: <Bell size={36} color={Theme.Colors.primaryRed} />,
          title: "Enable Alerts & Notifications",
          description: isBlocked
            ? "Notifications are permanently disabled. To receive real-time bus delay alerts, route change notices, and ticket receipts, please enable notifications in your phone settings."
            : "Turn on notifications to stay up-to-date with bus delay alerts, route modifications, service cancellations, and ticket receipt receipts.",
          benefits: ["Real-time bus delays alerts", "Route cancellations/change alerts", "Ticket purchase receipts"],
          actionLabel: isBlocked ? "Open System Settings" : "Subscribe to Notifications",
        };
      case 'storage':
        return {
          icon: <FolderDown size={36} color={Theme.Colors.primaryRed} />,
          title: "Storage Access Required",
          description: isBlocked
            ? "Storage permission is permanently blocked. To save tickets and travel receipts directly to your device photo gallery, please enable storage access in your settings."
            : "Allow storage access to download and save booking receipts, ticket receipts, and travel schedule files directly to your device.",
          benefits: ["Save physical ticket copy", "Download transit invoices", "Export route map images"],
          actionLabel: isBlocked ? "Open System Settings" : "Grant Storage Access",
        };
      default:
        return {
          icon: <ShieldAlert size={36} color={Theme.Colors.primaryRed} />,
          title: "Permission Needed",
          description: "This feature requires specific device capabilities to run successfully.",
          benefits: ["Full feature usability", "Secure transactions"],
          actionLabel: isBlocked ? "Open System Settings" : "Allow Access",
        };
    }
  };

  const content = getContent();
  const isBlocked = status === 'blocked';

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.overlay}>
        <KMTCard style={styles.modalCard} elevation="lg">
          {/* Icon */}
          <View style={styles.iconContainer}>
            {content.icon}
          </View>

          {/* Title */}
          <Text style={styles.title}>{content.title}</Text>

          {/* Explanation */}
          <Text style={styles.description}>{content.description}</Text>

          {/* Bullet Benefits */}
          <View style={styles.benefitsContainer}>
            {content.benefits.map((benefit, index) => (
              <View key={index} style={styles.benefitRow}>
                <View style={styles.bulletDot} />
                <Text style={styles.benefitText}>{benefit}</Text>
              </View>
            ))}
          </View>

          {/* Privacy Guarantee */}
          <View style={styles.privacyBox}>
            <Text style={styles.privacyText}>
              🔒 KMT Privacy Assurance: Your device access information is never stored publicly or shared with third parties.
            </Text>
          </View>

          {/* Actions */}
          <View style={styles.actionRow}>
            <TouchableOpacity 
              onPress={onCancel} 
              style={styles.cancelBtn}
              activeOpacity={0.7}
            >
              <Text style={styles.cancelBtnText}>Not Now</Text>
            </TouchableOpacity>

            <KMTButton
              title={content.actionLabel}
              onPress={isBlocked ? onOpenSettings : onConfirm}
              variant="primaryGreen"
              style={styles.confirmBtn}
            />
          </View>
        </KMTCard>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Theme.Spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    padding: Theme.Spacing.lg,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  iconContainer: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FFF5F5',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Theme.Spacing.md,
  },
  title: {
    fontSize: Theme.Typography.fontSizeMd,
    fontWeight: '800',
    color: Theme.Colors.textPrimary,
    textAlign: 'center',
    marginBottom: Theme.Spacing.sm,
  },
  description: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: Theme.Spacing.md,
  },
  benefitsContainer: {
    width: '100%',
    backgroundColor: '#F9FAFB',
    padding: Theme.Spacing.md,
    borderRadius: Theme.BorderRadius.md,
    marginBottom: Theme.Spacing.md,
    gap: 8,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Theme.Colors.primaryRed,
    marginRight: Theme.Spacing.sm,
  },
  benefitText: {
    fontSize: 11,
    color: Theme.Colors.textSecondary,
    fontWeight: '600',
  },
  privacyBox: {
    marginBottom: Theme.Spacing.lg,
  },
  privacyText: {
    fontSize: 9,
    color: Theme.Colors.textMuted,
    textAlign: 'center',
    lineHeight: 13,
  },
  actionRow: {
    flexDirection: 'row',
    width: '100%',
    gap: Theme.Spacing.sm,
  },
  cancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: Theme.BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
  },
  cancelBtnText: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textSecondary,
    fontWeight: Theme.Typography.fontWeightBold,
  },
  confirmBtn: {
    flex: 1.8,
    height: 48,
  },
});
export default PermissionEducationModal;

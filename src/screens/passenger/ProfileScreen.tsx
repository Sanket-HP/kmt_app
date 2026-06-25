import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Image, TouchableOpacity, Modal, Alert, ActivityIndicator } from 'react-native';
import { useAppStore } from '../../store/appStore';
import { UserRole } from '../../types/database';
import { User, Mail, Phone, Shield, LogOut, RefreshCw, UserCheck, Camera, Key, Trash2, Edit, X, HelpCircle } from 'lucide-react-native';
import { SafeContainer, KMTHeader, KMTCard, KMTButton, KMTRoleBadge, KMTInput } from '../../components/DesignSystem';
import { Theme } from '../../theme/theme';
import * as ImagePicker from 'expo-image-picker';

export default function ProfileScreen({ navigation }: any) {
  const { 
    currentUser, 
    logoutUser, 
    setUserRole, 
    updateUserProfile, 
    changeUserPassword, 
    deleteAccount 
  } = useAppStore();

  // Modal States
  const [isEditProfileVisible, setIsEditProfileVisible] = useState(false);
  const [isChangePasswordVisible, setIsChangePasswordVisible] = useState(false);

  // Edit Profile Form States
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [updatingProfile, setUpdatingProfile] = useState(false);

  // Change Password Form States
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);

  // Role Swap Sandbox
  const handleRoleSwap = (role: UserRole) => {
    setUserRole(role);
    alert(`Role successfully switched to: ${role.toUpperCase()}. You will navigate accordingly.`);
  };

  // Image Picker Logic
  const handleSelectPhoto = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Please allow KMT Connect to access your library to change your profile picture.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const photoUri = result.assets[0].uri;
        setUpdatingProfile(true);
        const success = await updateUserProfile(currentUser?.name || 'KMT User', currentUser?.phone || '', photoUri);
        setUpdatingProfile(false);
        if (success) {
          Alert.alert('Success', 'Profile photo updated successfully!');
        } else {
          Alert.alert('Error', 'Failed to update profile photo.');
        }
      }
    } catch (err: any) {
      setUpdatingProfile(false);
      Alert.alert('Error', err.message || 'Failed to select image');
    }
  };

  // Edit Profile Handler
  const openEditProfile = () => {
    setEditName(currentUser?.name || '');
    setEditPhone(currentUser?.phone || '');
    setIsEditProfileVisible(true);
  };

  const handleUpdateProfile = async () => {
    if (!editName.trim()) {
      Alert.alert('Validation Error', 'Name cannot be empty.');
      return;
    }
    if (!editPhone || editPhone.length < 10) {
      Alert.alert('Validation Error', 'Please enter a valid 10-digit phone number.');
      return;
    }

    setUpdatingProfile(true);
    const success = await updateUserProfile(editName, editPhone);
    setUpdatingProfile(false);
    if (success) {
      setIsEditProfileVisible(false);
      Alert.alert('Success', 'Profile updated successfully!');
    }
  };

  // Change Password Handler
  const handleChangePassword = async () => {
    if (newPassword.length < 6) {
      Alert.alert('Validation Error', 'Password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Validation Error', 'Passwords do not match.');
      return;
    }

    setUpdatingPassword(true);
    const success = await changeUserPassword(newPassword);
    setUpdatingPassword(false);
    if (success) {
      setIsChangePasswordVisible(false);
      setNewPassword('');
      setConfirmPassword('');
      Alert.alert('Success', 'Password updated successfully!');
    }
  };

  // Delete Account Handler
  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'Are you sure you want to permanently delete your KMT Connect account? This will erase all your tickets, passes, and profile data. This action is irreversible.',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: async () => {
            setUpdatingProfile(true);
            const success = await deleteAccount();
            setUpdatingProfile(false);
            if (success) {
              Alert.alert('Account Deleted', 'Your account has been successfully removed.');
            }
          }
        }
      ]
    );
  };

  return (
    <SafeContainer>
      {/* Header */}
      <KMTHeader title="My Profile" />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* User Card with Photo Change */}
        <KMTCard style={styles.userCard} elevation="sm">
          <TouchableOpacity onPress={handleSelectPhoto} activeOpacity={0.8} style={styles.avatarBox}>
            {currentUser?.photoURL ? (
              <Image source={{ uri: currentUser.photoURL }} style={styles.avatarImage} />
            ) : (
              <User size={36} color={Theme.Colors.primaryRed} />
            )}
            <View style={styles.cameraIconBadge}>
              <Camera size={12} color="#FFFFFF" />
            </View>
          </TouchableOpacity>
          <Text style={styles.userName}>{currentUser?.name || 'KMT User'}</Text>
          <View style={styles.badgeWrapper}>
            <KMTRoleBadge role={currentUser?.role || 'passenger'} />
          </View>
        </KMTCard>

        {/* User Details with Edit Trigger */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionLabel}>Account Details</Text>
          <TouchableOpacity onPress={openEditProfile} activeOpacity={0.7} style={styles.editButton}>
            <Edit size={14} color={Theme.Colors.primaryGreen} />
            <Text style={styles.editLinkText}>Edit Profile</Text>
          </TouchableOpacity>
        </View>

        <KMTCard style={styles.detailsCard} elevation="sm">
          <View style={styles.detailItem}>
            <View style={styles.detailItemLeft}>
              <Mail size={16} color={Theme.Colors.textSecondary} />
              <Text style={styles.detailItemLabel}>Email</Text>
            </View>
            <Text style={styles.detailItemValue}>{currentUser?.email || 'N/A'}</Text>
          </View>

          <View style={[styles.detailItem, styles.detailBorder]}>
            <View style={styles.detailItemLeft}>
              <Phone size={16} color={Theme.Colors.textSecondary} />
              <Text style={styles.detailItemLabel}>Phone</Text>
            </View>
            <Text style={styles.detailItemValue}>+91 {currentUser?.phone || 'N/A'}</Text>
          </View>

          <View style={[styles.detailItem, styles.detailBorder]}>
            <View style={styles.detailItemLeft}>
              <Shield size={16} color={Theme.Colors.textSecondary} />
              <Text style={styles.detailItemLabel}>Account Type</Text>
            </View>
            <Text style={[styles.detailItemValue, { textTransform: 'capitalize' }]}>
              {currentUser?.role || 'Passenger'}
            </Text>
          </View>
        </KMTCard>

        {/* Security Section */}
        <Text style={styles.sectionLabel}>Security & Preferences</Text>
        <KMTCard style={styles.detailsCard} elevation="sm">
          <TouchableOpacity 
            onPress={() => setIsChangePasswordVisible(true)} 
            style={styles.actionRow} 
            activeOpacity={0.7}
          >
            <View style={styles.detailItemLeft}>
              <Key size={16} color={Theme.Colors.textSecondary} />
              <Text style={styles.actionRowLabel}>Change Account Password</Text>
            </View>
            <Text style={styles.actionRowArrow}>&gt;</Text>
          </TouchableOpacity>
        </KMTCard>

        {/* Tester Role Switcher */}
        <KMTCard style={styles.sandboxCard} elevation="sm">
          <View style={styles.sandboxHeader}>
            <UserCheck size={18} color={Theme.Colors.primaryRed} />
            <Text style={styles.sandboxTitle}>Sandbox Role Switcher</Text>
          </View>
          <Text style={styles.sandboxText}>
            Test other segments of this production app immediately. Swapping roles automatically routes your active session.
          </Text>

          <View style={styles.roleSwapGrid}>
            {(['passenger', 'driver', 'conductor', 'admin'] as UserRole[]).map(role => {
              const isActive = currentUser?.role === role;
              return (
                <TouchableOpacity
                  key={role}
                  onPress={() => handleRoleSwap(role)}
                  activeOpacity={0.8}
                  style={[
                    styles.roleSwapItem,
                    isActive ? styles.roleSwapItemActive : styles.roleSwapItemInactive
                  ]}
                >
                  <Text style={[styles.roleSwapText, isActive ? styles.textActive : styles.textInactive]}>
                    {role} Dashboard
                  </Text>
                  {isActive ? (
                    <Text style={styles.currentText}>CURRENT</Text>
                  ) : (
                    <RefreshCw size={12} color={Theme.Colors.textSecondary} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </KMTCard>

        {/* About & Settings Screen Card */}
        <KMTCard style={styles.aboutCard} elevation="sm">
          <View style={styles.aboutHeader}>
            <Image
              source={require('../../../assets/KMT_Logo.png')}
              style={styles.aboutLogo as any}
              resizeMode="contain"
            />
            <View>
              <Text style={styles.aboutTitle}>About KMT Connect</Text>
              <Text style={styles.aboutSubtitle}>Smart Public Transport System</Text>
            </View>
          </View>
          
          <View style={styles.aboutStats}>
            <View style={styles.aboutRow}>
              <Text style={styles.aboutLabel}>App Version</Text>
              <Text style={styles.aboutValue}>v1.0.0 (Production)</Text>
            </View>
            <View style={styles.aboutRow}>
              <Text style={styles.aboutLabel}>Authority</Text>
              <Text style={styles.aboutValue}>Kolhapur Municipal Transport</Text>
            </View>
            <View style={styles.aboutRow}>
              <Text style={styles.aboutLabel}>Contact Support</Text>
              <Text style={[styles.aboutValue, { color: Theme.Colors.primaryGreen }]}>support@kmt.gov.in</Text>
            </View>
          </View>
        </KMTCard>

        {/* Privacy & Permissions Link */}
        <KMTButton
          title="Privacy & Permissions Dashboard"
          onPress={() => navigation.navigate('Privacy')}
          variant="outline"
          icon={<Shield size={18} color={Theme.Colors.primaryGreen} />}
          style={styles.privacyBtn}
        />

        {/* Help & Support Center Link */}
        <KMTButton
          title="Help & Support Center"
          onPress={() => navigation.navigate('HelpCenter')}
          variant="outline"
          icon={<HelpCircle size={18} color={Theme.Colors.primaryGreen} />}
          style={styles.helpBtn}
        />

        {/* Logout */}
        <KMTButton
          title="Log Out Profile"
          onPress={logoutUser}
          variant="outline"
          icon={<LogOut size={18} color={Theme.Colors.primaryRed} />}
          style={styles.logoutBtn}
        />

        {/* Delete Account */}
        <KMTButton
          title="Delete My Account"
          onPress={handleDeleteAccount}
          variant="outline"
          icon={<Trash2 size={18} color={Theme.Colors.primaryRed} />}
          style={styles.deleteBtn}
        />
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={isEditProfileVisible}
        onRequestClose={() => setIsEditProfileVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <KMTCard style={styles.modalContent} elevation="lg">
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Profile Info</Text>
              <TouchableOpacity onPress={() => setIsEditProfileVisible(false)} activeOpacity={0.7}>
                <X size={20} color={Theme.Colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <Text style={styles.modalLabel}>Display Name</Text>
              <KMTInput
                placeholder="Enter display name"
                value={editName}
                onChangeText={setEditName}
                style={styles.modalInput}
              />

              <Text style={styles.modalLabel}>Mobile Number</Text>
              <KMTInput
                placeholder="Enter 10-digit mobile number"
                keyboardType="phone-pad"
                maxLength={10}
                value={editPhone}
                onChangeText={setEditPhone}
                style={styles.modalInput}
              />

              <KMTButton
                title="Update Profile"
                onPress={handleUpdateProfile}
                loading={updatingProfile}
                variant="primaryGreen"
                style={styles.modalSubmitBtn}
              />
            </View>
          </KMTCard>
        </View>
      </Modal>

      {/* Change Password Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={isChangePasswordVisible}
        onRequestClose={() => setIsChangePasswordVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <KMTCard style={styles.modalContent} elevation="lg">
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Change Password</Text>
              <TouchableOpacity onPress={() => setIsChangePasswordVisible(false)} activeOpacity={0.7}>
                <X size={20} color={Theme.Colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <Text style={styles.modalLabel}>New Password</Text>
              <KMTInput
                placeholder="Min 6 characters"
                secureTextEntry={true}
                value={newPassword}
                onChangeText={setNewPassword}
                style={styles.modalInput}
              />

              <Text style={styles.modalLabel}>Confirm Password</Text>
              <KMTInput
                placeholder="Retype new password"
                secureTextEntry={true}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                style={styles.modalInput}
              />

              <KMTButton
                title="Update Password"
                onPress={handleChangePassword}
                loading={updatingPassword}
                variant="primaryGreen"
                style={styles.modalSubmitBtn}
              />
            </View>
          </KMTCard>
        </View>
      </Modal>

      {/* Global Activity Loader for operations */}
      {updatingProfile && (
        <View style={styles.globalLoader}>
          <ActivityIndicator size="large" color={Theme.Colors.primaryGreen} />
        </View>
      )}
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
  userCard: {
    padding: Theme.Spacing.lg,
    alignItems: 'center',
    marginBottom: Theme.Spacing.lg,
  },
  avatarBox: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#FFF5F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Theme.Spacing.sm,
    borderWidth: 1.5,
    borderColor: '#FEE2E2',
    position: 'relative',
    overflow: 'visible',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 40,
  },
  cameraIconBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: Theme.Colors.primaryGreen,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  userName: {
    fontSize: Theme.Typography.fontSizeMd,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
  },
  badgeWrapper: {
    marginTop: Theme.Spacing.xs,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Theme.Spacing.xs,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: Theme.Colors.textSecondary,
    marginBottom: Theme.Spacing.xs,
    letterSpacing: 0.5,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  editLinkText: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightSemiBold,
    color: Theme.Colors.primaryGreen,
  },
  detailsCard: {
    padding: Theme.Spacing.md,
    marginBottom: Theme.Spacing.lg,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Theme.Spacing.xs,
  },
  detailBorder: {
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingTop: Theme.Spacing.sm,
    marginTop: Theme.Spacing.xs,
  },
  detailItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailItemLabel: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textSecondary,
    marginLeft: Theme.Spacing.sm,
    fontWeight: Theme.Typography.fontWeightSemiBold,
  },
  detailItemValue: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textPrimary,
    fontWeight: Theme.Typography.fontWeightBold,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Theme.Spacing.xs,
  },
  actionRowLabel: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textPrimary,
    marginLeft: Theme.Spacing.sm,
    fontWeight: Theme.Typography.fontWeightSemiBold,
  },
  actionRowArrow: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textSecondary,
  },
  sandboxCard: {
    padding: Theme.Spacing.lg,
    marginBottom: Theme.Spacing.lg,
  },
  sandboxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Theme.Spacing.sm,
  },
  sandboxTitle: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    marginLeft: Theme.Spacing.xs,
  },
  sandboxText: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textSecondary,
    lineHeight: 18,
    marginBottom: Theme.Spacing.md,
  },
  roleSwapGrid: {
    gap: Theme.Spacing.xs,
  },
  roleSwapItem: {
    padding: Theme.Spacing.sm,
    borderRadius: Theme.BorderRadius.md,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  roleSwapItemActive: {
    backgroundColor: '#FFF5F5',
    borderColor: Theme.Colors.primaryRed,
  },
  roleSwapItemInactive: {
    backgroundColor: '#F9FAFB',
    borderColor: Theme.Colors.border,
  },
  roleSwapText: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    textTransform: 'capitalize',
  },
  textActive: {
    color: Theme.Colors.primaryRed,
  },
  textInactive: {
    color: Theme.Colors.textSecondary,
  },
  currentText: {
    fontSize: 9,
    fontWeight: '900',
    color: Theme.Colors.primaryRed,
  },
  aboutCard: {
    padding: Theme.Spacing.lg,
    marginBottom: Theme.Spacing.lg,
  },
  aboutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Theme.Spacing.md,
  },
  aboutLogo: {
    width: 44,
    height: 44,
    marginRight: Theme.Spacing.md,
  },
  aboutTitle: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
  },
  aboutSubtitle: {
    fontSize: 10,
    color: Theme.Colors.textMuted,
  },
  aboutStats: {
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingTop: Theme.Spacing.md,
    gap: Theme.Spacing.xs,
  },
  aboutRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  aboutLabel: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textSecondary,
  },
  aboutValue: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textPrimary,
    fontWeight: Theme.Typography.fontWeightBold,
  },
  logoutBtn: {
    borderColor: '#FCA5A5',
    backgroundColor: '#FFF5F5',
    width: '100%',
    marginBottom: Theme.Spacing.md,
  },
  privacyBtn: {
    borderColor: Theme.Colors.primaryGreen,
    width: '100%',
    marginBottom: Theme.Spacing.sm,
  },
  helpBtn: {
    borderColor: Theme.Colors.primaryGreen,
    width: '100%',
    marginBottom: Theme.Spacing.sm,
  },
  deleteBtn: {
    borderColor: '#EF4444',
    backgroundColor: '#FEF2F2',
    width: '100%',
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
  modalInput: {
    marginBottom: Theme.Spacing.xs,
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
});

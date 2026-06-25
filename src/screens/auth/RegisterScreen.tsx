import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useAppStore } from '../../store/appStore';
import { UserRole } from '../../types/database';
import { User as UserIcon, Mail, Phone, Lock } from 'lucide-react-native';
import { SafeContainer, KMTButton, KMTInput, KMTCard } from '../../components/DesignSystem';
import { Theme } from '../../theme/theme';

export default function RegisterScreen({ navigation }: any) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('passenger');

  const { authLoading } = useAppStore();

  const handleRegister = async () => {
    if (!name || !email || !phone || !password) {
      alert('Please fill out all fields');
      return;
    }
    if (phone.length < 10) {
      alert('Please enter a valid 10-digit mobile number');
      return;
    }

    // Trigger OTP Mobile Verification
    navigation.navigate('OtpVerification', {
      phone,
      name,
      email,
      role: selectedRole,
      password,
      mode: 'register'
    });
  };

  return (
    <SafeContainer edges={['top', 'bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>KMT Connect</Text>
          <Text style={styles.subtitle}>Create your KMT Smart Account</Text>
        </View>

        {/* Form Card */}
        <KMTCard style={styles.formCard} elevation="md">
          {/* Role selector */}
          <View style={styles.roleContainer}>
            <Text style={styles.label}>Select Profile Role</Text>
            <View style={styles.roleGrid}>
              {(['passenger', 'driver', 'conductor'] as UserRole[]).map((role) => {
                const isSelected = selectedRole === role;
                return (
                  <TouchableOpacity
                    key={role}
                    onPress={() => setSelectedRole(role)}
                    activeOpacity={0.8}
                    style={[
                      styles.roleCard,
                      isSelected ? styles.roleCardActive : styles.roleCardInactive,
                    ]}
                  >
                    <Text style={[styles.roleText, isSelected ? styles.roleTextActive : styles.roleTextInactive]}>
                      {role}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Name */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Full Name</Text>
            <KMTInput
              placeholder="E.g. Ramesh Patil"
              value={name}
              onChangeText={setName}
              leadingIcon={<UserIcon size={20} color={Theme.Colors.textSecondary} />}
            />
          </View>

          {/* Email */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email Address</Text>
            <KMTInput
              placeholder="ramesh@gmail.com"
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              leadingIcon={<Mail size={20} color={Theme.Colors.textSecondary} />}
            />
          </View>

          {/* Phone */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Mobile Number</Text>
            <KMTInput
              placeholder="10-digit mobile number"
              keyboardType="phone-pad"
              maxLength={10}
              value={phone}
              onChangeText={setPhone}
              leadingIcon={<Phone size={20} color={Theme.Colors.textSecondary} />}
            />
          </View>

          {/* Password */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Password</Text>
            <KMTInput
              placeholder="••••••••"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              leadingIcon={<Lock size={20} color={Theme.Colors.textSecondary} />}
            />
          </View>

          {/* Register Button */}
          <KMTButton
            title="Verify Mobile & Register"
            onPress={handleRegister}
            loading={authLoading}
            variant="primaryGreen"
            style={styles.submitBtn}
          />
        </KMTCard>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Already registered?</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Login')} activeOpacity={0.7}>
            <Text style={styles.loginLink}>Sign In</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: Theme.Spacing.lg,
    paddingVertical: Theme.Spacing.xl,
    backgroundColor: Theme.Colors.background,
  },
  header: {
    alignItems: 'center',
    marginTop: Theme.Spacing.md,
    marginBottom: Theme.Spacing.lg,
  },
  title: {
    fontSize: Theme.Typography.fontSizeXl,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.primaryGreen,
  },
  subtitle: {
    fontSize: Theme.Typography.fontSizeSm,
    color: Theme.Colors.textSecondary,
    marginTop: Theme.Spacing.xs,
  },
  formCard: {
    padding: Theme.Spacing.lg,
  },
  roleContainer: {
    marginBottom: Theme.Spacing.md,
  },
  roleGrid: {
    flexDirection: 'row',
    gap: Theme.Spacing.sm,
    marginTop: Theme.Spacing.xs,
  },
  roleCard: {
    flex: 1,
    height: 44,
    borderRadius: Theme.BorderRadius.md,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleCardActive: {
    backgroundColor: Theme.Colors.primaryGreen,
    borderColor: Theme.Colors.primaryGreen,
  },
  roleCardInactive: {
    backgroundColor: '#F9FAFB',
    borderColor: Theme.Colors.border,
  },
  roleText: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightBold,
    textTransform: 'capitalize',
  },
  roleTextActive: {
    color: '#FFFFFF',
  },
  roleTextInactive: {
    color: Theme.Colors.textSecondary,
  },
  inputGroup: {
    marginBottom: Theme.Spacing.md,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: Theme.Colors.textSecondary,
    marginBottom: Theme.Spacing.xs,
    letterSpacing: 0.5,
  },
  submitBtn: {
    marginTop: Theme.Spacing.sm,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: Theme.Spacing.xl,
    marginBottom: Theme.Spacing.md,
  },
  footerText: {
    color: Theme.Colors.textSecondary,
    marginRight: Theme.Spacing.xs,
    fontSize: Theme.Typography.fontSizeSm,
  },
  loginLink: {
    color: Theme.Colors.primaryGreen,
    fontWeight: Theme.Typography.fontWeightBold,
    fontSize: Theme.Typography.fontSizeSm,
  },
});


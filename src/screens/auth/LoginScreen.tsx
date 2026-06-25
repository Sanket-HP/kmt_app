import React, { useState } from 'react';
import { View, Text, Image, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { useAppStore } from '../../store/appStore';
import { UserRole } from '../../types/database';
import { Mail, Lock, Phone, UserCheck } from 'lucide-react-native';
import { SafeContainer, KMTButton, KMTInput, KMTCard } from '../../components/DesignSystem';
import { Theme } from '../../theme/theme';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';

export default function LoginScreen({ navigation }: any) {
  const [email, setEmail] = useState('rahul@gmail.com');
  const [password, setPassword] = useState('KmtConnect123!');
  const [phone, setPhone] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('passenger');
  const [isOtpMode, setIsOtpMode] = useState(false);

  const { loginUser, authLoading, authError, sendPasswordReset, loginWithGoogle } = useAppStore();

  React.useEffect(() => {
    try {
      GoogleSignin.configure({
        webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '666108401238-clvobv43g7qevgdrh7g7p19m0s2o9kgl.apps.googleusercontent.com',
      });
    } catch (e) {
      console.warn("GoogleSignin configuration error:", e);
    }
  }, []);

  const handleForgotPassword = async () => {
    if (!email) {
      alert("Please enter your email address to reset your password.");
      return;
    }
    const success = await sendPasswordReset(email);
    if (success) {
      alert("Password reset email sent! Check your inbox.");
    } else {
      alert("Failed to send password reset email. Please verify your email address.");
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      await GoogleSignin.hasPlayServices();
      const response = await GoogleSignin.signIn();
      const idToken = (response as any).data?.idToken || (response as any).idToken;
      if (!idToken) {
        throw new Error("No ID token returned from Google Sign-In.");
      }
      const success = await loginWithGoogle(idToken, selectedRole);
      if (!success) {
        alert(authError || 'Google Sign-In failed to authenticate with Firebase.');
      }
    } catch (error: any) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED) {
        console.log("User cancelled Google Sign-In");
      } else if (error.code === statusCodes.IN_PROGRESS) {
        console.log("Google Sign-In already in progress");
      } else if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        alert("Google Play Services are not available on this device.");
      } else {
        console.error("Google Sign-In error:", error);
        alert(error.message || "An error occurred during Google Sign-In.");
      }
    }
  };

  const handleLogin = async () => {
    if (isOtpMode) {
      if (!phone || phone.length < 10) {
        alert('Please enter a valid 10-digit phone number');
        return;
      }
      // Send OTP and navigate to verification screen
      navigation.navigate('OtpVerification', {
        phone,
        role: selectedRole,
        mode: 'login'
      });
    } else {
      if (!email || !password) {
        alert('Please enter your email and password');
        return;
      }
      const success = await loginUser(email, password, selectedRole);
      if (!success) {
        alert(authError || 'Login failed. Please check credentials.');
      }
    }
  };

  // Quick select helper for evaluating different roles
  const handleQuickSelect = (role: UserRole) => {
    setSelectedRole(role);
    setIsOtpMode(false);
    if (role === 'passenger') {
      setEmail('rahul@gmail.com');
    } else if (role === 'driver') {
      setEmail('sanjay@kmt.gov.in');
    } else if (role === 'conductor') {
      setEmail('anil@kmt.gov.in');
    } else if (role === 'admin') {
      setEmail('admin@kmt.gov.in');
    }
  };

  return (
    <SafeContainer edges={['top', 'bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Header Logo */}
        <View style={styles.header}>
          <Image
            source={require('../../../assets/KMT_Logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={styles.title}>KMT Connect</Text>
          <Text style={styles.subtitle}>Kolhapur Municipal Transport</Text>
        </View>

        {/* Role Selector Tabs */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Select Your Role</Text>
          <View style={styles.roleGrid}>
            {(['passenger', 'driver', 'conductor', 'admin'] as UserRole[]).map((role) => {
              const isSelected = selectedRole === role;
              return (
                <TouchableOpacity
                  key={role}
                  onPress={() => handleQuickSelect(role)}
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

        {/* Form Card */}
        <KMTCard style={styles.formCard} elevation="md">
          {/* OTP Mode Toggle */}
          <View style={styles.toggleRow}>
            <TouchableOpacity onPress={() => setIsOtpMode(!isOtpMode)} activeOpacity={0.7}>
              <Text style={styles.toggleText}>
                {isOtpMode ? 'Use Email & Password' : 'Use OTP Mobile Login'}
              </Text>
            </TouchableOpacity>
          </View>

          {isOtpMode ? (
            // Mobile OTP Flow
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Mobile Number</Text>
              <KMTInput
                placeholder="Enter 10-digit mobile number"
                keyboardType="phone-pad"
                maxLength={10}
                value={phone}
                onChangeText={setPhone}
                leadingIcon={<Phone size={20} color={Theme.Colors.textSecondary} />}
              />
            </View>
          ) : (
            // Email Password Flow
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Email Address</Text>
              <KMTInput
                placeholder="name@domain.com"
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
                leadingIcon={<Mail size={20} color={Theme.Colors.textSecondary} />}
                style={styles.fieldSpacing}
              />

              <Text style={styles.label}>Password</Text>
              <KMTInput
                placeholder="••••••••"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
                leadingIcon={<Lock size={20} color={Theme.Colors.textSecondary} />}
              />
              <TouchableOpacity onPress={handleForgotPassword} style={styles.forgotPasswordContainer} activeOpacity={0.7}>
                <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Submit Button */}
          <KMTButton
            title={isOtpMode ? 'Send Verification OTP' : 'Sign In'}
            onPress={handleLogin}
            loading={authLoading}
            variant="primaryGreen"
            style={styles.submitBtn}
          />

          {!isOtpMode && (
            <>
              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>OR</Text>
                <View style={styles.dividerLine} />
              </View>

              <KMTButton
                title="Continue with Google"
                onPress={handleGoogleSignIn}
                variant="outline"
                icon={<Image source={require('../../../assets/favicon.png')} style={{ width: 18, height: 18 }} />}
                style={styles.googleBtn}
              />
            </>
          )}
        </KMTCard>

        {/* Register Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Don't have an account?</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Register')} activeOpacity={0.7}>
            <Text style={styles.registerLink}>Register</Text>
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
  logo: {
    width: 96,
    height: 96,
    marginBottom: Theme.Spacing.md,
  },
  title: {
    fontSize: Theme.Typography.fontSizeXl,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
  },
  subtitle: {
    fontSize: Theme.Typography.fontSizeSm,
    color: Theme.Colors.textSecondary,
    marginTop: Theme.Spacing.xs,
  },
  section: {
    marginBottom: Theme.Spacing.lg,
  },
  sectionTitle: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightSemiBold,
    color: Theme.Colors.textSecondary,
    marginBottom: Theme.Spacing.sm,
  },
  roleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Theme.Spacing.sm,
  },
  roleCard: {
    flex: 1,
    minWidth: '45%',
    height: 48,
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
    backgroundColor: Theme.Colors.cardBg,
    borderColor: Theme.Colors.border,
  },
  roleText: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightSemiBold,
    textTransform: 'capitalize',
  },
  roleTextActive: {
    color: '#FFFFFF',
  },
  roleTextInactive: {
    color: Theme.Colors.textSecondary,
  },
  formCard: {
    padding: Theme.Spacing.lg,
  },
  toggleRow: {
    alignItems: 'flex-end',
    marginBottom: Theme.Spacing.md,
  },
  toggleText: {
    color: Theme.Colors.primaryGreen,
    fontWeight: Theme.Typography.fontWeightSemiBold,
    fontSize: Theme.Typography.fontSizeSm,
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
  fieldSpacing: {
    marginBottom: Theme.Spacing.md,
  },
  submitBtn: {
    marginTop: Theme.Spacing.sm,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: Theme.Spacing.xl,
  },
  footerText: {
    color: Theme.Colors.textSecondary,
    marginRight: Theme.Spacing.xs,
    fontSize: Theme.Typography.fontSizeSm,
  },
  registerLink: {
    color: Theme.Colors.primaryGreen,
    fontWeight: Theme.Typography.fontWeightBold,
    fontSize: Theme.Typography.fontSizeSm,
  },
  forgotPasswordContainer: {
    alignSelf: 'flex-end',
    marginTop: Theme.Spacing.xs,
    marginBottom: Theme.Spacing.sm,
  },
  forgotPasswordText: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: Theme.Typography.fontWeightSemiBold,
    color: Theme.Colors.primaryGreen,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: Theme.Spacing.md,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Theme.Colors.border,
  },
  dividerText: {
    fontSize: 10,
    fontWeight: '700',
    color: Theme.Colors.textMuted,
    marginHorizontal: Theme.Spacing.sm,
  },
  googleBtn: {
    width: '100%',
    height: 52,
    borderColor: Theme.Colors.border,
  },
});

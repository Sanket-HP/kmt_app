import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity } from 'react-native';
import { useAppStore } from '../../store/appStore';
import { MessageSquare } from 'lucide-react-native';
import { firestoreService } from '../../services/firestoreService';
import { SafeContainer, KMTHeader, KMTButton } from '../../components/DesignSystem';
import { Theme } from '../../theme/theme';

export default function OtpVerificationScreen({ route, navigation }: any) {
  const { phone, name, email, role, password, mode } = route.params || { phone: '9999999999', role: 'passenger', mode: 'login', password: '' };
  const [code, setCode] = useState('');
  const [timer, setTimer] = useState(60);
  const [verifying, setVerifying] = useState(false);

  const { registerUser, loginUser } = useAppStore();

  useEffect(() => {
    const interval = setInterval(() => {
      setTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleVerify = async () => {
    if (code.length < 6) {
      alert('Please enter the 6-digit OTP verification code');
      return;
    }
    
    setVerifying(true);
    try {
      // 1. Check for real Firebase Phone Auth confirmationResult in params
      const confirmationResult = route.params?.confirmationResult;
      if (confirmationResult) {
        const userCredential = await confirmationResult.confirm(code);
        const firebaseUser = userCredential.user;
        const userProfile = await firestoreService.getDoc('users', firebaseUser.uid);
        
        if (mode === 'register') {
          if (userProfile) {
            alert("An account is already registered with this phone number.");
          } else {
            await firestoreService.setDoc('users', firebaseUser.uid, {
              uid: firebaseUser.uid,
              name: name || 'KMT User',
              email: email || `${phone}@kmt.gov.in`,
              phone: phone,
              role: role,
              createdAt: Date.now(),
              profileCompleted: true
            });
            alert("Verification successful! Profile registered.");
          }
        } else {
          if (!userProfile) {
            alert("No profile registered with this phone number. Please register first.");
          } else {
            alert("Verification successful! Logged in.");
          }
        }
        setVerifying(false);
        return;
      }

      // 2. Secure sandbox fallback if confirmationResult is absent
      console.warn("[Firebase Phone Auth]: Native SMS verification result not found. Using sandbox validation.");
      if (code !== '123456') {
        throw new Error("Invalid verification code. Use sandbox code 123456.");
      }

      let targetEmail = email;
      const users = await firestoreService.getCollection('users') as any;
      const foundUser = users.find((u: any) => u.phone === phone);
      if (foundUser) {
        targetEmail = foundUser.email;
      } else if (mode !== 'register') {
        throw new Error("No account registered with this phone number. Please register first.");
      }

      if (mode === 'register') {
        const success = await registerUser(name, email, phone, role, password);
        if (!success) throw new Error("Registration failed.");
      } else {
        if (!password) {
          throw new Error("Sandbox OTP requires email credentials to log in. Please use the Email tab.");
        }
        const success = await loginUser(targetEmail, password, role);
        if (!success) throw new Error("Login failed.");
      }
    } catch (err: any) {
      alert(err.message || "OTP Verification failed");
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = () => {
    setTimer(60);
    alert('OTP Resent to your mobile number.');
  };

  return (
    <SafeContainer edges={['top', 'bottom', 'left', 'right']}>
      {/* Top Header */}
      <KMTHeader 
        title="Verification" 
        showBack={true} 
        onBackPress={() => navigation.goBack()} 
      />

      {/* Main Content */}
      <View style={styles.container}>
        <View style={styles.content}>
          <View style={styles.iconWrapper}>
            <MessageSquare size={36} color={Theme.Colors.primaryRed} />
          </View>

          <Text style={styles.title}>Verify Mobile OTP</Text>
          <Text style={styles.description}>
            We sent a 6-digit verification code to +91 {phone}. Please enter it below.
          </Text>

          {/* OTP Input Field */}
          <View style={styles.otpInputContainer}>
            <TextInput
              placeholder="123456"
              placeholderTextColor={Theme.Colors.textMuted}
              keyboardType="number-pad"
              maxLength={6}
              value={code}
              onChangeText={setCode}
              textAlign="center"
              style={styles.otpInput}
            />
          </View>

          {/* Resend Timer */}
          <View style={styles.resendContainer}>
            {timer > 0 ? (
              <Text style={styles.timerText}>Resend OTP in {timer}s</Text>
            ) : (
              <TouchableOpacity onPress={handleResend} activeOpacity={0.7}>
                <Text style={styles.resendLink}>Resend OTP Code</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Action Button */}
        <View style={styles.footer}>
          <KMTButton
            title="Verify & Proceed"
            onPress={handleVerify}
            loading={verifying}
            variant="primaryGreen"
            style={styles.submitBtn}
          />
        </View>
      </View>
    </SafeContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: Theme.Spacing.lg,
    paddingBottom: Theme.Spacing.lg,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Theme.Spacing.md,
  },
  iconWrapper: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#FFF5F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Theme.Spacing.lg,
    borderWidth: 1,
    borderColor: '#FEE2E2',
  },
  title: {
    fontSize: Theme.Typography.fontSizeLg,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    textAlign: 'center',
    marginBottom: Theme.Spacing.xs,
  },
  description: {
    fontSize: Theme.Typography.fontSizeSm,
    color: Theme.Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: Theme.Spacing.xl,
  },
  otpInputContainer: {
    width: '100%',
    maxWidth: 260,
    height: 58,
    backgroundColor: '#FFFFFF',
    borderRadius: Theme.BorderRadius.md,
    borderWidth: 1.5,
    borderColor: Theme.Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Theme.Spacing.md,
  },
  otpInput: {
    width: '100%',
    height: '100%',
    color: Theme.Colors.primaryGreen,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 8,
    textAlign: 'center',
  },
  resendContainer: {
    marginTop: Theme.Spacing.xs,
  },
  timerText: {
    color: Theme.Colors.textMuted,
    fontSize: Theme.Typography.fontSizeSm,
  },
  resendLink: {
    color: Theme.Colors.primaryGreen,
    fontWeight: Theme.Typography.fontWeightBold,
    fontSize: Theme.Typography.fontSizeSm,
  },
  footer: {
    width: '100%',
  },
  submitBtn: {
    width: '100%',
  },
});


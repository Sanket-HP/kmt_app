import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, StyleSheet } from 'react-native';
import { useAppStore } from '../../store/appStore';
import { SafeContainer } from '../../components/DesignSystem';
import { Theme } from '../../theme/theme';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function SplashScreen({ navigation }: any) {
  const initData = useAppStore((state) => state.initData);

  // Animation values
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.95)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const subtitleOpacity = useRef(new Animated.Value(0)).current;
  const bottomOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Initialise dynamic data
    initData();

    // Animation sequence
    Animated.sequence([
      // 1. Fade in and scale logo
      Animated.parallel([
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(logoScale, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
      ]),
      // 2. Fade in app title
      Animated.timing(titleOpacity, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      // 3. Fade in subtitle
      Animated.timing(subtitleOpacity, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      // 4. Fade in bottom tag
      Animated.timing(bottomOpacity, {
        toValue: 0.8,
        duration: 500,
        useNativeDriver: true,
      }),
    ]).start(async () => {
      // Check onboarding persistence
      try {
        const hasOnboarded = await AsyncStorage.getItem('hasCompletedOnboarding');
        setTimeout(() => {
          if (hasOnboarded === 'true') {
            navigation.replace('Login');
          } else {
            navigation.replace('Onboarding');
          }
        }, 1500);
      } catch (err) {
        setTimeout(() => {
          navigation.replace('Onboarding');
        }, 1500);
      }
    });
  }, []);

  return (
    <SafeContainer bg="#FFFFFF" edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.container}>
        <View style={styles.content}>
          {/* Animated Logo */}
          <Animated.Image
            source={require('../../../assets/KMT_Logo.png')}
            style={[
              styles.logo as any,
              {
                opacity: logoOpacity,
                transform: [{ scale: logoScale }],
              },
            ]}
            resizeMode="contain"
          />

          {/* Animated App Name */}
          <Animated.Text
            style={[
              styles.title,
              {
                opacity: titleOpacity,
              },
            ]}
          >
            KMT Connect
          </Animated.Text>

          {/* Animated Subtitle */}
          <Animated.Text
            style={[
              styles.subtitle,
              {
                opacity: subtitleOpacity,
              },
            ]}
          >
            Kolhapur Municipal Transport
          </Animated.Text>
        </View>

        {/* Animated Bottom Tagline */}
        <Animated.View
          style={[
            styles.bottomContainer,
            {
              opacity: bottomOpacity,
            },
          ]}
        >
          <Text style={styles.bottomText}>Smart Public Transport</Text>
        </Animated.View>
      </View>
    </SafeContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Theme.Spacing.xl,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: Theme.Spacing.xl,
  },
  logo: {
    width: 200,
    height: 200,
    marginBottom: Theme.Spacing.lg,
  },
  title: {
    fontSize: Theme.Typography.fontSizeXl,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.primaryGreen,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightSemiBold,
    color: Theme.Colors.textSecondary,
    textAlign: 'center',
    marginTop: Theme.Spacing.sm,
    letterSpacing: 0.2,
  },
  bottomContainer: {
    alignItems: 'center',
  },
  bottomText: {
    fontSize: Theme.Typography.fontSizeXs,
    fontWeight: '700',
    color: Theme.Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 2,
  },
});

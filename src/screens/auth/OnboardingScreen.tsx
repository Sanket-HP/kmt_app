import React, { useState } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { MapPin, QrCode, ShieldAlert } from 'lucide-react-native';
import { SafeContainer, KMTButton } from '../../components/DesignSystem';
import { Theme } from '../../theme/theme';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width } = Dimensions.get('window');

const SLIDES = [
  {
    title: 'Live Bus Tracking',
    description: 'Track KMT buses in real-time, see exact route timelines, and check ETAs for your nearby stops.',
    icon: MapPin,
  },
  {
    title: 'Digital Passes & Tickets',
    description: 'Purchase Student, Senior, or Monthly passes in seconds. Show QR tickets directly to the bus conductor.',
    icon: QrCode,
  },
  {
    title: 'Emergency SOS Safety',
    description: 'Travel safely. One-tap SOS button immediately broadcasts your GPS location to emergency dispatchers.',
    icon: ShieldAlert,
  },
];

export default function OnboardingScreen({ navigation }: any) {
  const [currentSlide, setCurrentSlide] = useState(0);

  const handleNext = async () => {
    if (currentSlide < SLIDES.length - 1) {
      setCurrentSlide(currentSlide + 1);
    } else {
      try {
        await AsyncStorage.setItem('hasCompletedOnboarding', 'true');
      } catch (err) {
        console.warn("AsyncStorage save failed:", err);
      }
      navigation.replace('Login');
    }
  };

  const handleSkip = async () => {
    try {
      await AsyncStorage.setItem('hasCompletedOnboarding', 'true');
    } catch (err) {
      console.warn("AsyncStorage save failed:", err);
    }
    navigation.replace('Login');
  };

  const IconComponent = SLIDES[currentSlide].icon;

  return (
    <SafeContainer bg="#FFFFFF" edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.container}>
        {/* Top Header */}
        <View style={styles.header}>
          <View style={styles.headerLogoContainer}>
            <Image
              source={require('../../../assets/KMT_Logo.png')}
              style={styles.logo}
              resizeMode="contain"
            />
            <Text style={styles.headerTitle}>KMT Connect</Text>
          </View>
          <TouchableOpacity onPress={handleSkip} activeOpacity={0.7}>
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        </View>

        {/* Slide Content */}
        <View style={styles.content}>
          <View style={styles.iconWrapper}>
            <IconComponent size={64} color={Theme.Colors.primaryRed} />
          </View>

          <Text style={styles.slideTitle}>
            {SLIDES[currentSlide].title}
          </Text>

          <Text style={styles.slideDescription}>
            {SLIDES[currentSlide].description}
          </Text>
        </View>

        {/* Footer controls */}
        <View style={styles.footer}>
          {/* Indicators */}
          <View style={styles.indicatorContainer}>
            {SLIDES.map((_, idx) => (
              <View
                key={idx}
                style={[
                  styles.indicator,
                  idx === currentSlide ? styles.indicatorActive : styles.indicatorInactive
                ]}
              />
            ))}
          </View>

          {/* Button */}
          <KMTButton
            title={currentSlide === SLIDES.length - 1 ? 'Get Started' : 'Next'}
            onPress={handleNext}
            variant="primaryGreen"
            style={styles.actionButton}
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
    paddingVertical: Theme.Spacing.lg,
    paddingHorizontal: Theme.Spacing.lg,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Theme.Spacing.xs,
  },
  headerLogoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logo: {
    width: 36,
    height: 36,
    marginRight: Theme.Spacing.sm,
  },
  headerTitle: {
    color: Theme.Colors.textPrimary,
    fontWeight: Theme.Typography.fontWeightBold,
    fontSize: Theme.Typography.fontSizeMd,
  },
  skipText: {
    color: Theme.Colors.textSecondary,
    fontWeight: Theme.Typography.fontWeightSemiBold,
    fontSize: Theme.Typography.fontSizeSm,
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: Theme.Spacing.md,
  },
  iconWrapper: {
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: '#FFF5F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Theme.Spacing.xl,
    borderWidth: 1,
    borderColor: '#FEE2E2',
  },
  slideTitle: {
    fontSize: Theme.Typography.fontSizeLg,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    textAlign: 'center',
    marginBottom: Theme.Spacing.md,
  },
  slideDescription: {
    fontSize: Theme.Typography.fontSizeSm,
    color: Theme.Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  footer: {
    paddingHorizontal: Theme.Spacing.xs,
  },
  indicatorContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: Theme.Spacing.xl,
  },
  indicator: {
    height: 8,
    borderRadius: Theme.BorderRadius.round,
    marginHorizontal: 4,
  },
  indicatorActive: {
    width: 24,
    backgroundColor: Theme.Colors.primaryGreen,
  },
  indicatorInactive: {
    width: 8,
    backgroundColor: Theme.Colors.border,
  },
  actionButton: {
    width: '100%',
  },
});

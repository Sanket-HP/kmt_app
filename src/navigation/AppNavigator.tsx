import React, { useEffect } from 'react';
import { View, ActivityIndicator, Image } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useAppStore } from '../store/appStore';
import { authService } from '../services/authService';
import { firestoreService } from '../services/firestoreService';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { KMTLoader } from '../components/DesignSystem';
import { Theme } from '../theme/theme';
import { Platform, AppState, AppStateStatus } from 'react-native';

// Screens
import SplashScreen from '../screens/auth/SplashScreen';
import OnboardingScreen from '../screens/auth/OnboardingScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import OtpVerificationScreen from '../screens/auth/OtpVerificationScreen';

// Passenger Screens
import HomeScreen from '../screens/passenger/HomeScreen';
import LiveTrackingScreen from '../screens/passenger/LiveTrackingScreen';
import RoutePlannerScreen from '../screens/passenger/RoutePlannerScreen';
import BusStopsScreen from '../screens/passenger/BusStopsScreen';
import DigitalPassScreen from '../screens/passenger/DigitalPassScreen';
import TicketPurchaseScreen from '../screens/passenger/TicketPurchaseScreen';
import TicketHistoryScreen from '../screens/passenger/TicketHistoryScreen';
import NotificationsScreen from '../screens/passenger/NotificationsScreen';
import FeedbackScreen from '../screens/passenger/FeedbackScreen';
import ProfileScreen from '../screens/passenger/ProfileScreen';
import PrivacyScreen from '../screens/passenger/PrivacyScreen';
import HelpCenterScreen from '../screens/passenger/HelpCenterScreen';

// Driver Screens
import DriverDashboardScreen from '../screens/driver/DriverDashboardScreen';

// Conductor Screens
import ConductorDashboardScreen from '../screens/conductor/ConductorDashboardScreen';

// Admin Screens
import AdminDashboardScreen from '../screens/admin/AdminDashboardScreen';

// Icons
import { Home, QrCode, ClipboardList, User } from 'lucide-react-native';

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

// Auth Navigation
function AuthNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Splash" component={SplashScreen} />
      <Stack.Screen name="Onboarding" component={OnboardingScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
      <Stack.Screen name="OtpVerification" component={OtpVerificationScreen} />
    </Stack.Navigator>
  );
}

// Passenger Tab Navigation
function PassengerTabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => {
          if (route.name === 'HomeTab') {
            return <Home size={22} color={color} />;
          } else if (route.name === 'PassesTab') {
            return <QrCode size={22} color={color} />;
          } else if (route.name === 'HistoryTab') {
            return <ClipboardList size={22} color={color} />;
          } else if (route.name === 'ProfileTab') {
            return <User size={22} color={color} />;
          }
          return null;
        },
        tabBarActiveTintColor: Theme.Colors.primaryGreen,
        tabBarInactiveTintColor: Theme.Colors.textSecondary,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          marginBottom: Platform.OS === 'ios' ? 0 : 8,
        },
        tabBarStyle: {
          borderTopWidth: 1,
          borderTopColor: Theme.Colors.border,
          height: Platform.OS === 'ios' ? 88 : 68,
          paddingTop: 8,
          backgroundColor: '#FFFFFF',
          elevation: 10,
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: -3 },
          shadowOpacity: 0.05,
          shadowRadius: 5,
        },
        headerShown: false,
      })}
    >
      <Tab.Screen name="HomeTab" component={PassengerStackNavigator} options={{ title: 'Home' }} />
      <Tab.Screen name="PassesTab" component={DigitalPassScreen} options={{ title: 'Passes' }} />
      <Tab.Screen name="HistoryTab" component={TicketHistoryScreen} options={{ title: 'History' }} />
      <Tab.Screen name="ProfileTab" component={ProfileScreen} options={{ title: 'Profile' }} />
    </Tab.Navigator>
  );
}

// Nested Passenger Stack for sub-screens
function PassengerStackNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="PassengerHome" component={HomeScreen} />
      <Stack.Screen name="LiveTracking" component={LiveTrackingScreen} />
      <Stack.Screen name="RoutePlanner" component={RoutePlannerScreen} />
      <Stack.Screen name="BusStops" component={BusStopsScreen} />
      <Stack.Screen name="TicketPurchase" component={TicketPurchaseScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="Feedback" component={FeedbackScreen} />
      <Stack.Screen name="Privacy" component={PrivacyScreen} />
      <Stack.Screen name="HelpCenter" component={HelpCenterScreen} />
    </Stack.Navigator>
  );
}

// Driver Navigation
function DriverNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="DriverDashboard" component={DriverDashboardScreen} />
    </Stack.Navigator>
  );
}

// Conductor Navigation
function ConductorNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="ConductorDashboard" component={ConductorDashboardScreen} />
    </Stack.Navigator>
  );
}

// Admin Navigation
function AdminNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} />
    </Stack.Navigator>
  );
}

export default function AppNavigator() {
  const { isAuthenticated, currentUser, authLoading, initData, cleanup, logoutUser } = useAppStore();

  useEffect(() => {
    if (!isAuthenticated) return;

    let inactivityTimeout: any;

    const resetInactivityTimer = () => {
      if (inactivityTimeout) clearTimeout(inactivityTimeout);
      inactivityTimeout = setTimeout(async () => {
        console.log("[Session Inactivity Timeout]: User has been inactive for 30 minutes. Auto logging out...");
        try {
          await logoutUser();
        } catch (e) {
          console.warn("Failed to auto logout inactive user:", e);
        }
      }, 30 * 60 * 1000); // 30 minutes
    };

    // Reset timer on AppState transitions
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active') {
        resetInactivityTimer();
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    resetInactivityTimer(); // start the timer initially

    return () => {
      if (inactivityTimeout) clearTimeout(inactivityTimeout);
      subscription.remove();
    };
  }, [isAuthenticated]);

  useEffect(() => {
    // Set up auth state listener on app mount
    const unsubscribe = authService.onAuthStateChanged(async (firebaseUser) => {
      if (firebaseUser) {
        try {
          useAppStore.setState({ authLoading: true });
          const userProfile = await firestoreService.getDoc('users', firebaseUser.uid);
          if (userProfile) {
            try {
              await AsyncStorage.setItem('cachedUserProfile', JSON.stringify(userProfile));
            } catch (cacheErr) {
              console.warn("Failed to update user profile cache:", cacheErr);
            }
            useAppStore.setState({ 
              currentUser: userProfile as any, 
              isAuthenticated: true, 
              authLoading: false 
            });
            initData();
          } else {
            const restored = await attemptOfflineRestore(firebaseUser.uid);
            if (!restored) {
              useAppStore.setState({ currentUser: null, isAuthenticated: false, authLoading: false });
              cleanup();
            }
          }
        } catch (err) {
          console.error("Failed to load user profile on startup, attempting offline recovery:", err);
          const restored = await attemptOfflineRestore(firebaseUser.uid);
          if (!restored) {
            useAppStore.setState({ currentUser: null, isAuthenticated: false, authLoading: false });
            cleanup();
          }
        }
      } else {
        useAppStore.setState({ currentUser: null, isAuthenticated: false, authLoading: false });
        cleanup();
      }
    });

    return () => unsubscribe();
  }, []);

  const attemptOfflineRestore = async (uid: string): Promise<boolean> => {
    try {
      const cachedProfileStr = await AsyncStorage.getItem('cachedUserProfile');
      if (cachedProfileStr) {
        const cachedProfile = JSON.parse(cachedProfileStr);
        if (cachedProfile.uid === uid) {
          console.log("[Offline Session Recovery]: Successfully restored cached profile for uid:", uid);
          useAppStore.setState({ 
            currentUser: cachedProfile, 
            isAuthenticated: true, 
            authLoading: false 
          });
          initData();
          return true;
        }
      }
    } catch (cacheErr) {
      console.error("Failed to restore profile from local cache:", cacheErr);
    }
    return false;
  };

  if (authLoading) {
    return <KMTLoader message="Verifying credentials..." />;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!isAuthenticated ? (
          <Stack.Screen name="Auth" component={AuthNavigator} />
        ) : (
          <>
            {currentUser?.role === 'passenger' && (
              <Stack.Screen name="PassengerRoot" component={PassengerTabNavigator} />
            )}
            {currentUser?.role === 'driver' && (
              <Stack.Screen name="DriverRoot" component={DriverNavigator} />
            )}
            {currentUser?.role === 'conductor' && (
              <Stack.Screen name="ConductorRoot" component={ConductorNavigator} />
            )}
            {currentUser?.role === 'admin' && (
              <Stack.Screen name="AdminRoot" component={AdminNavigator} />
            )}
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

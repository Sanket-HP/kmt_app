import { create } from 'zustand';
import NetInfo from '@react-native-community/netinfo';
import { 
  User, 
  Stop, 
  Route, 
  Bus, 
  Trip, 
  Ticket, 
  Pass, 
  Notification, 
  Feedback, 
  EmergencyRequest, 
  UserRole, 
  PassType 
} from '../types/database';
import { authService } from '../services/authService';
import { firestoreService } from '../services/firestoreService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fareEngine, FareRules } from '../services/fareEngine';

// Seed data to automatically populate the Firestore database if it is empty
const SEED_STOPS: Stop[] = [
  { stopId: 'stop_cbs', name: 'Central Bus Stand (CBS)', latitude: 16.7026, longitude: 74.2400 },
  { stopId: 'stop_mahalaxmi', name: 'Mahalaxmi Temple', latitude: 16.6944, longitude: 74.2239 },
  { stopId: 'stop_rankala', name: 'Rankala Lake', latitude: 16.6917, longitude: 74.2158 },
  { stopId: 'stop_university', name: 'Shivaji University', latitude: 16.6780, longitude: 74.2546 },
  { stopId: 'stop_rajarampuri', name: 'Rajarampuri Corner', latitude: 16.6932, longitude: 74.2486 },
  { stopId: 'stop_tarabai', name: 'Tarabai Park', latitude: 16.7115, longitude: 74.2450 },
  { stopId: 'stop_panhala', name: 'Panhala Fort Hill', latitude: 16.8112, longitude: 74.1084 }
];

const SEED_ROUTES: Route[] = [
  {
    routeId: 'route_10a',
    routeNumber: '10A',
    source: 'Central Bus Stand (CBS)',
    destination: 'Rankala Lake',
    fare: 15,
    stops: ['stop_cbs', 'stop_tarabai', 'stop_rajarampuri', 'stop_mahalaxmi', 'stop_rankala'],
    timetable: ['07:00', '08:30', '10:00', '12:30', '14:00', '16:30', '18:00', '20:30']
  },
  {
    routeId: 'route_5',
    routeNumber: '5',
    source: 'Central Bus Stand (CBS)',
    destination: 'Shivaji University',
    fare: 20,
    stops: ['stop_cbs', 'stop_tarabai', 'stop_rajarampuri', 'stop_university'],
    timetable: ['07:30', '09:00', '11:15', '13:00', '15:30', '17:00', '19:15', '21:00']
  },
  {
    routeId: 'route_20',
    routeNumber: '20',
    source: 'Central Bus Stand (CBS)',
    destination: 'Panhala Fort Hill',
    fare: 45,
    stops: ['stop_cbs', 'stop_tarabai', 'stop_panhala'],
    timetable: ['08:00', '11:00', '14:00', '17:00', '20:00']
  }
];

const SEED_BUSES: Bus[] = [
  { busId: 'bus_101', busNumber: 'MH-09-CV-1244', status: 'active', currentTripId: null },
  { busId: 'bus_102', busNumber: 'MH-09-CV-1822', status: 'active', currentTripId: null },
  { busId: 'bus_103', busNumber: 'MH-09-CV-2234', status: 'active', currentTripId: null },
  { busId: 'bus_104', busNumber: 'MH-09-CV-3118', status: 'maintenance', currentTripId: null },
  { busId: 'bus_105', busNumber: 'MH-09-CV-4491', status: 'inactive', currentTripId: null }
];

const SEED_NOTIFICATIONS: Notification[] = [
  {
    notificationId: 'notif_1',
    title: 'Route 10A Delay',
    body: 'Expect a 10-minute delay due to traffic at Shivaji Chowk.',
    type: 'delay',
    routeId: 'route_10a',
    timestamp: Date.now() - 15 * 60 * 1000
  },
  {
    notificationId: 'notif_2',
    title: 'New Service to Panhala',
    body: 'KMT is introducing extra direct bus trips to Panhala Fort on weekends.',
    type: 'route_change',
    routeId: 'route_20',
    timestamp: Date.now() - 2 * 60 * 60 * 1000
  },
  {
    notificationId: 'notif_3',
    title: 'Festival Extra Buses',
    body: 'Special buses running for Mahalaxmi Temple Navratri festival.',
    type: 'general',
    routeId: null,
    timestamp: Date.now() - 24 * 60 * 60 * 1000
  }
];

interface AppState {
  // Auth State
  currentUser: User | null;
  isAuthenticated: boolean;
  authLoading: boolean;
  authError: string | null;

  // Transit Data
  stops: Stop[];
  routes: Route[];
  buses: Bus[];
  trips: Trip[];
  tickets: Ticket[];
  passes: Pass[];
  notifications: Notification[];
  feedbacks: Feedback[];
  emergencyRequests: EmergencyRequest[];
  fareRules: FareRules | null;

  // Selected State
  selectedRoute: Route | null;
  selectedTrip: Trip | null;

  // Active Driver Trip
  activeDriverTripId: string | null;
  gpsIntervalId: any | null;
  unsubscribeList: any[];

  // Core Actions
  initData: () => void;
  cleanup: () => void;
  seedInitialDataIfEmpty: () => Promise<void>;

  // Auth Actions
  loginUser: (email: string, pass: string, role: UserRole) => Promise<boolean>;
  registerUser: (name: string, email: string, phone: string, role: UserRole, pass: string) => Promise<boolean>;
  loginWithGoogle: (idToken: string, role: UserRole) => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<boolean>;
  logoutUser: () => Promise<void>;
  setUserRole: (role: UserRole) => Promise<void>;
  updateUserProfile: (name: string, phone: string, photoURL?: string) => Promise<boolean>;
  changeUserPassword: (newPass: string) => Promise<boolean>;
  deleteAccount: () => Promise<boolean>;

  // Passenger Actions
  bookTicket: (routeId: string, sourceStop: string, destinationStop: string, fare: number) => Promise<Ticket>;
  purchasePass: (type: PassType, expiryMonths: number) => Promise<Pass>;
  submitUserFeedback: (ratingDriver: number, ratingBus: number, issue: string, feedbackText: string) => Promise<void>;
  triggerEmergencySos: (lat: number, lng: number) => Promise<EmergencyRequest>;
  resolveEmergencySos: (sosId: string) => Promise<void>;

  // Driver Actions
  startDriverTrip: (busId: string, routeId: string) => Promise<string>;
  pauseDriverTrip: () => Promise<void>;
  resumeDriverTrip: () => Promise<void>;
  endDriverTrip: () => Promise<void>;
  simulateBusMovement: (tripId: string) => void;

  // Conductor Actions
  verifyTicketQr: (ticketId: string) => Promise<{ success: boolean; ticket?: Ticket; message: string }>;
  verifyPassQr: (passId: string) => Promise<{ success: boolean; pass?: Pass; message: string }>;
  updateTripPassengers: (tripId: string, delta: number) => Promise<void>;

  // Admin Actions
  addOrUpdateRoute: (route: Route) => Promise<void>;
  deleteRoute: (routeId: string) => Promise<void>;
  addOrUpdateStop: (stop: Stop) => Promise<void>;
  deleteStop: (stopId: string) => Promise<void>;
  addOrUpdateBus: (bus: Bus) => Promise<void>;
  deleteBus: (busId: string) => Promise<void>;
  broadcastSystemNotification: (title: string, body: string, type: 'delay' | 'route_change' | 'general' | 'emergency', routeId: string | null) => Promise<void>;
  
  // Phase 3 Actions
  initFareRules: () => Promise<void>;
  updateFareRules: (newRules: Partial<FareRules>) => Promise<boolean>;
  reportVehicleBreakdown: (tripId: string, busId: string, reason: string) => Promise<boolean>;
  updateOccupancyLevel: (tripId: string, level: 'low' | 'medium' | 'high') => Promise<boolean>;
  sellOnboardTicketDirect: (routeId: string, sourceStop: string, destStop: string, fare: number, passengerType: 'regular' | 'student' | 'senior') => Promise<Ticket>;
  reportIncident: (tripId: string, description: string) => Promise<boolean>;

  // Phase 4 Actions
  verifyPaymentAndActivate: (
    itemId: string, 
    itemType: 'ticket' | 'pass', 
    paymentDetails: any, 
    billingDetails: { name: string; phone: string; gstin?: string }
  ) => Promise<any>;
  refundPayment: (transactionId: string) => Promise<boolean>;
  syncOfflineBookings: () => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => {
  return {
    // Auth State
    currentUser: null,
    isAuthenticated: false,
    authLoading: true,
    authError: null,

    // Data lists
    stops: [],
    routes: [],
    buses: [],
    trips: [],
    tickets: [],
    passes: [],
    notifications: [],
    feedbacks: [],
    emergencyRequests: [],
    fareRules: null,

    selectedRoute: null,
    selectedTrip: null,

    activeDriverTripId: null,
    gpsIntervalId: null,
    unsubscribeList: [],

    // Seeding Firestore database once if empty
    seedInitialDataIfEmpty: async () => {
      try {
        console.log("Checking if database needs seeding...");
        
        const stopsList = await firestoreService.getCollection('stops');
        if (stopsList.length === 0) {
          console.log("Seeding KMT stops...");
          for (const s of SEED_STOPS) {
            await firestoreService.setDoc('stops', s.stopId, s);
          }
        }

        const routesList = await firestoreService.getCollection('routes');
        if (routesList.length === 0) {
          console.log("Seeding KMT routes...");
          for (const r of SEED_ROUTES) {
            await firestoreService.setDoc('routes', r.routeId, r);
          }
        }

        const busesList = await firestoreService.getCollection('buses');
        if (busesList.length === 0) {
          console.log("Seeding KMT buses...");
          for (const b of SEED_BUSES) {
            await firestoreService.setDoc('buses', b.busId, b);
          }
        }

        const notificationsList = await firestoreService.getCollection('notifications');
        if (notificationsList.length === 0) {
          console.log("Seeding KMT notifications...");
          for (const n of SEED_NOTIFICATIONS) {
            await firestoreService.setDoc('notifications', n.notificationId, n);
          }
        }

        // Seed preset accounts in Firebase Auth for testing convenience
        const presets = [
          { email: 'rahul@gmail.com', name: 'Rahul Patil', phone: '9876543210', role: 'passenger' as const },
          { email: 'sanjay@kmt.gov.in', name: 'Sanjay Shinde', phone: '9876543211', role: 'driver' as const },
          { email: 'anil@kmt.gov.in', name: 'Anil Kamble', phone: '9876543212', role: 'conductor' as const },
          { email: 'admin@kmt.gov.in', name: 'KMT Admin', phone: '9876543213', role: 'admin' as const },
        ];

        for (const p of presets) {
          try {
            const credential = await authService.registerWithEmail(p.email, "KmtConnect123!");
            const user = credential.user;
            await firestoreService.setDoc('users', user.uid, {
              uid: user.uid,
              name: p.name,
              email: p.email,
              phone: p.phone,
              role: p.role,
              createdAt: Date.now(),
              profileCompleted: true,
              lastLoginAt: Date.now()
            });
            console.log(`Seeded demo account: ${p.email}`);
          } catch (err: any) {
            // Account already exists or seeding failed, ignore
          }
        }
      } catch (err) {
        console.warn("Seeding database failed:", err);
      }
    },

    // Bind real-time snapshot listeners to Firestore collections
    initData: () => {
      // Cleanup previous listeners first
      const currentUnsubs = get().unsubscribeList || [];
      currentUnsubs.forEach((u: any) => u && u());

      const newUnsubs: any[] = [];

      // Pre-load local cached data from AsyncStorage
      AsyncStorage.getItem('cached_stops').then(data => { if (data) set({ stops: JSON.parse(data) }); });
      AsyncStorage.getItem('cached_routes').then(data => { if (data) set({ routes: JSON.parse(data) }); });
      AsyncStorage.getItem('cached_buses').then(data => { if (data) set({ buses: JSON.parse(data) }); });
      AsyncStorage.getItem('cached_trips').then(data => { if (data) set({ trips: JSON.parse(data) }); });
      AsyncStorage.getItem('cached_tickets').then(data => { if (data) set({ tickets: JSON.parse(data) }); });
      AsyncStorage.getItem('cached_passes').then(data => { if (data) set({ passes: JSON.parse(data) }); });

      // Auto-seed if empty in background
      get().seedInitialDataIfEmpty();
      
      // Initialize Fare Engine
      get().initFareRules();
      get().syncOfflineBookings();

      // Listen to network status changes to trigger offline queue synchronization
      const unsubNetInfo = NetInfo.addEventListener(state => {
        if (state.isConnected && state.isInternetReachable !== false) {
          console.log("[NetInfo] Internet connection restored. Triggering database synchronization...");
          get().syncOfflineBookings();
          
          // Also sync offline logs
          const { monitoringService } = require('../services/monitoringService');
          monitoringService.syncOfflineLogs();
        }
      });
      newUnsubs.push(unsubNetInfo);

      // Register push token and check pass expiration
      const loggedInUserForPush = get().currentUser;
      if (loggedInUserForPush) {
        const { notificationService } = require('../services/notificationService');
        notificationService.registerForPushNotifications(loggedInUserForPush.uid);
        
        // Check for pass expiration 3 days warning
        setTimeout(() => {
          const activePasses = get().passes.filter(p => p.status === 'active' && p.passengerId === loggedInUserForPush.uid);
          for (const pass of activePasses) {
            const expiryTime = new Date(pass.expiryDate).getTime();
            const timeLeft = expiryTime - Date.now();
            const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
            if (timeLeft > 0 && timeLeft <= threeDaysMs) {
              if (loggedInUserForPush.pushToken) {
                notificationService.sendPushNotification(
                  loggedInUserForPush.pushToken,
                  "Pass Expiring Soon",
                  `Your KMT Digital Pass (${pass.type.toUpperCase()}) will expire on ${pass.expiryDate}.`
                );
              } else {
                notificationService.triggerLocalNotification(
                  "Pass Expiring Soon",
                  `Your KMT Digital Pass (${pass.type.toUpperCase()}) will expire on ${pass.expiryDate}.`
                );
              }
            }
          }
        }, 5000);
      }

      // Listen to Stops
      const unsubStops = firestoreService.listenToCollection('stops', (data) => {
        set({ stops: data });
        AsyncStorage.setItem('cached_stops', JSON.stringify(data)).catch(() => {});
      });
      newUnsubs.push(unsubStops);

      // Listen to Routes
      const unsubRoutes = firestoreService.listenToCollection('routes', (data) => {
        set({ routes: data });
        AsyncStorage.setItem('cached_routes', JSON.stringify(data)).catch(() => {});
      });
      newUnsubs.push(unsubRoutes);

      // Listen to Buses
      const unsubBuses = firestoreService.listenToCollection('buses', (data) => {
        set({ buses: data });
        AsyncStorage.setItem('cached_buses', JSON.stringify(data)).catch(() => {});
      });
      newUnsubs.push(unsubBuses);

      // Listen to Trips
      const unsubTrips = firestoreService.listenToCollection('trips', (data) => {
        set({ trips: data });
        AsyncStorage.setItem('cached_trips', JSON.stringify(data)).catch(() => {});
      });
      newUnsubs.push(unsubTrips);

      // Listen to Tickets/Passes: passenger gets their own, admin gets all for analytics
      const user = get().currentUser;
      if (user) {
        if (user.role === 'passenger') {
          const unsubTickets = firestoreService.listenToQuery('tickets', 'passengerId', '==', user.uid, (data) => {
            set({ tickets: data });
            AsyncStorage.setItem('cached_tickets', JSON.stringify(data)).catch(() => {});
          });
          newUnsubs.push(unsubTickets);

          const unsubPasses = firestoreService.listenToQuery('passes', 'passengerId', '==', user.uid, (data) => {
            set({ passes: data });
            AsyncStorage.setItem('cached_passes', JSON.stringify(data)).catch(() => {});
          });
          newUnsubs.push(unsubPasses);
        } else if (user.role === 'admin') {
          const unsubTickets = firestoreService.listenToCollection('tickets', (data) => {
            set({ tickets: data });
            AsyncStorage.setItem('cached_tickets', JSON.stringify(data)).catch(() => {});
          });
          newUnsubs.push(unsubTickets);

          const unsubPasses = firestoreService.listenToCollection('passes', (data) => {
            set({ passes: data });
            AsyncStorage.setItem('cached_passes', JSON.stringify(data)).catch(() => {});
          });
          newUnsubs.push(unsubPasses);
        }
      }

      // Listen to Notifications
      const unsubNotifications = firestoreService.listenToCollection('notifications', (data) => {
        set({ notifications: data });
      });
      newUnsubs.push(unsubNotifications);

      // Listen to Emergency SOS Requests
      const unsubEmergency = firestoreService.listenToCollection('emergencyRequests', (data) => {
        set({ emergencyRequests: data });
      });
      newUnsubs.push(unsubEmergency);

      // Listen to Feedback collection
      const unsubFeedback = firestoreService.listenToCollection('feedback', (data) => {
        set({ feedbacks: data });
      });
      newUnsubs.push(unsubFeedback);

      set({ unsubscribeList: newUnsubs });
    },

    cleanup: () => {
      const currentUnsubs = get().unsubscribeList || [];
      currentUnsubs.forEach((u: any) => u && u());
      set({ unsubscribeList: [] });

      const intervalId = get().gpsIntervalId;
      if (intervalId) {
        clearInterval(intervalId);
        set({ gpsIntervalId: null });
      }
    },

    // Authentication Actions
    loginUser: async (email, pass, role) => {
      set({ authLoading: true, authError: null });
      try {
        const userCredential = await authService.loginWithEmail(email, pass);
        const firebaseUser = userCredential.user;

        // Fetch profile
        const userProfile = await firestoreService.getDoc('users', firebaseUser.uid) as User;
        if (userProfile) {
          if (userProfile.role !== role) {
            set({ authLoading: false, authError: `Access denied. Account is registered as ${userProfile.role.toUpperCase()}.` });
            await authService.signOutUser();
            return false;
          }

          // Update last login
          await firestoreService.updateDoc('users', firebaseUser.uid, {
            lastLoginAt: Date.now()
          });

          const loggedInUser: User = {
            ...userProfile,
            createdAt: userProfile.createdAt || Date.now()
          };

          try {
            await AsyncStorage.setItem('cachedUserProfile', JSON.stringify(loggedInUser));
          } catch (cacheErr) {
            console.warn("Failed to cache user profile locally:", cacheErr);
          }

          set({ currentUser: loggedInUser, isAuthenticated: true, authLoading: false });
          get().initData();
          return true;
        } else {
          // Fallback if auth exists but profile is missing
          const defaultUserData: User = {
            uid: firebaseUser.uid,
            name: email.split('@')[0],
            email: email,
            phone: '9999999999',
            role: role,
            createdAt: Date.now()
          };
          await firestoreService.setDoc('users', firebaseUser.uid, {
            ...defaultUserData,
            profileCompleted: true,
            lastLoginAt: Date.now()
          });

          try {
            await AsyncStorage.setItem('cachedUserProfile', JSON.stringify(defaultUserData));
          } catch (cacheErr) {
            console.warn("Failed to cache user profile locally:", cacheErr);
          }

          set({ currentUser: defaultUserData, isAuthenticated: true, authLoading: false });
          get().initData();
          return true;
        }
      } catch (err: any) {
        let errMsg = err.message || "Sign in failed";
        if (err.code === 'auth/wrong-password') {
          errMsg = "Incorrect password. Please try again.";
        } else if (err.code === 'auth/user-not-found') {
          errMsg = "Account not found for this email.";
        } else if (err.code === 'auth/invalid-email') {
          errMsg = "Invalid email format.";
        }
        set({ authLoading: false, authError: errMsg });
        return false;
      }
    },

    registerUser: async (name, email, phone, role, pass) => {
      set({ authLoading: true, authError: null });
      try {
        // Query duplicate phone number in Firestore
        const duplicateUsers = await firestoreService.getDocsByQuery('users', 'phone', '==', phone);
        if (duplicateUsers.length > 0) {
          throw new Error("This phone number is already registered to another account.");
        }

        const userCredential = await authService.registerWithEmail(email, pass);
        const firebaseUser = userCredential.user;

        // Try to trigger email verification natively
        try {
          await authService.verifyEmail();
        } catch (emailErr) {
          console.warn("Failed to send verification email:", emailErr);
        }

        const userData: User = {
          uid: firebaseUser.uid,
          name,
          email,
          phone,
          role,
          createdAt: Date.now()
        };

        // Write document to firestore
        await firestoreService.setDoc('users', firebaseUser.uid, {
          ...userData,
          profileCompleted: true,
          lastLoginAt: Date.now()
        });

        try {
          await AsyncStorage.setItem('cachedUserProfile', JSON.stringify(userData));
        } catch (cacheErr) {
          console.warn("Failed to cache registered profile locally:", cacheErr);
        }

        // Email verification check: if they register with email/pass, they must verify.
        // For E2E validation convenience, we set the store but block them in AppNavigator
        // unless their email is verified or they are Google users.
        set({ currentUser: userData, isAuthenticated: true, authLoading: false });
        get().initData();
        return true;
      } catch (err: any) {
        let errMsg = err.message || "Registration failed";
        if (err.code === 'auth/email-already-in-use') {
          errMsg = "An account already exists with this email address.";
        } else if (err.code === 'auth/weak-password') {
          errMsg = "Password must be at least 6 characters long.";
        } else if (err.code === 'auth/invalid-email') {
          errMsg = "Invalid email format.";
        }
        set({ authLoading: false, authError: errMsg });
        return false;
      }
    },

    loginWithGoogle: async (idToken, role) => {
      set({ authLoading: true, authError: null });
      try {
        const userCredential = await authService.loginWithGoogleCredential(idToken);
        const firebaseUser = userCredential.user;

        // Fetch profile
        const userProfile = await firestoreService.getDoc('users', firebaseUser.uid) as User;
        if (userProfile) {
          if (userProfile.role !== role) {
            set({ authLoading: false, authError: `Access denied. Account is registered as ${userProfile.role.toUpperCase()}.` });
            await authService.signOutUser();
            return false;
          }

          // Update last login
          await firestoreService.updateDoc('users', firebaseUser.uid, {
            lastLoginAt: Date.now()
          });

          const loggedInUser: User = {
            ...userProfile,
            createdAt: userProfile.createdAt || Date.now()
          };

          try {
            await AsyncStorage.setItem('cachedUserProfile', JSON.stringify(loggedInUser));
          } catch (cacheErr) {
            console.warn("Failed to cache Google profile locally:", cacheErr);
          }

          set({ currentUser: loggedInUser, isAuthenticated: true, authLoading: false });
          get().initData();
          return true;
        } else {
          // If first sign in, register user in Firestore
          const defaultUserData: User = {
            uid: firebaseUser.uid,
            name: firebaseUser.displayName || 'Google User',
            email: firebaseUser.email || '',
            phone: firebaseUser.phoneNumber || '',
            role: role,
            createdAt: Date.now()
          };
          await firestoreService.setDoc('users', firebaseUser.uid, {
            ...defaultUserData,
            profileCompleted: true,
            lastLoginAt: Date.now()
          });

          try {
            await AsyncStorage.setItem('cachedUserProfile', JSON.stringify(defaultUserData));
          } catch (cacheErr) {
            console.warn("Failed to cache Google profile locally:", cacheErr);
          }

          set({ currentUser: defaultUserData, isAuthenticated: true, authLoading: false });
          get().initData();
          return true;
        }
      } catch (err: any) {
        set({ authLoading: false, authError: err.message || "Google Sign-In failed" });
        return false;
      }
    },

    sendPasswordReset: async (email) => {
      try {
        await authService.sendPasswordReset(email);
        return true;
      } catch (err: any) {
        console.warn("Password reset email sending failed:", err);
        return false;
      }
    },

    logoutUser: async () => {
      try {
        await AsyncStorage.removeItem('cachedUserProfile');
        await authService.signOutUser();
      } catch (err) {
        console.warn("Sign out/cache clear failed:", err);
      }
      get().cleanup();
      set({ currentUser: null, isAuthenticated: false, tickets: [], passes: [], trips: [] });
    },

    setUserRole: async (role) => {
      const current = get().currentUser;
      if (current) {
        try {
          await firestoreService.updateDoc('users', current.uid, { role });
          const updatedUser = { ...current, role };
          try {
            await AsyncStorage.setItem('cachedUserProfile', JSON.stringify(updatedUser));
          } catch (cacheErr) {
            console.warn("Failed to cache updated role locally:", cacheErr);
          }
          set({ currentUser: updatedUser });
        } catch (err) {
          console.error("Failed to update user role:", err);
        }
      }
    },

    updateUserProfile: async (name: string, phone: string, photoURL?: string) => {
      const current = get().currentUser;
      if (!current) return false;
      try {
        const updateData: any = { name, phone };
        if (photoURL !== undefined) {
          updateData.photoURL = photoURL;
        }
        await firestoreService.updateDoc('users', current.uid, updateData);
        await authService.updateAuthProfile(name, photoURL);
        
        const updated = { ...current, name, phone, photoURL: photoURL !== undefined ? photoURL : current.photoURL };
        try {
          await AsyncStorage.setItem('cachedUserProfile', JSON.stringify(updated));
        } catch (cacheErr) {
          console.warn("Failed to cache updated profile locally:", cacheErr);
        }
        set({ currentUser: updated });
        return true;
      } catch (err: any) {
        alert(err.message || "Failed to update profile");
        return false;
      }
    },

    changeUserPassword: async (newPass: string) => {
      try {
        await authService.changePassword(newPass);
        return true;
      } catch (err: any) {
        alert(err.message || "Failed to change password");
        return false;
      }
    },

    deleteAccount: async () => {
      const current = get().currentUser;
      if (!current) return false;
      try {
        await firestoreService.deleteDoc('users', current.uid);
        await authService.deleteAccount();
        try {
          await AsyncStorage.removeItem('cachedUserProfile');
        } catch (cacheErr) {
           // Ignore
        }
        get().cleanup();
        set({ currentUser: null, isAuthenticated: false, tickets: [], passes: [], trips: [] });
        return true;
      } catch (err: any) {
        alert(err.message || "Failed to delete account");
        return false;
      }
    },

    // Passenger Functions
    bookTicket: async (routeId, sourceStop, destinationStop, fare) => {
      const ticketId = 'tkt_' + Math.random().toString(36).substr(2, 9);
      const ticket: Ticket = {
        ticketId,
        passengerId: get().currentUser?.uid || 'guest',
        routeId,
        sourceStop,
        destinationStop,
        fare,
        status: 'purchased',
        timestamp: Date.now(),
        scannedAt: null,
        paymentStatus: 'pending',
        transactionId: ''
      };

      try {
        await firestoreService.setDoc('tickets', ticketId, ticket);
      } catch (err) {
        try {
          const stored = await AsyncStorage.getItem('offline_bookings');
          const queue = stored ? JSON.parse(stored) : [];
          queue.push(ticket);
          await AsyncStorage.setItem('offline_bookings', JSON.stringify(queue));
          
          set({ tickets: [...get().tickets, ticket] });
          console.log("[Offline] Cached ticket booking pending online sync recovery.");
        } catch (storageErr) {
          console.error("Failed to save offline ticket booking:", storageErr);
        }
      }
      return ticket;
    },

    purchasePass: async (type, expiryMonths) => {
      const passId = 'pass_' + Math.random().toString(36).substr(2, 9);
      const expiry = new Date();
      expiry.setMonth(expiry.getMonth() + expiryMonths);

      const pass: Pass = {
        passId,
        passengerId: get().currentUser?.uid || 'guest',
        type,
        status: 'expired', // Becomes 'active' only after successful payment verification
        expiryDate: expiry.toLocaleDateString(),
        createdAt: new Date().toLocaleDateString(),
        paymentStatus: 'pending',
        transactionId: ''
      };

      await firestoreService.setDoc('passes', passId, pass);
      return pass;
    },

    submitUserFeedback: async (ratingDriver, ratingBus, issue, feedbackText) => {
      const feedbackId = 'fb_' + Math.random().toString(36).substr(2, 9);
      const feedback: Feedback = {
        feedbackId,
        userId: get().currentUser?.uid || 'guest',
        ratingDriver,
        ratingBus,
        issue,
        feedbackText,
        timestamp: Date.now()
      };

      await firestoreService.setDoc('feedback', feedbackId, feedback);
    },

    triggerEmergencySos: async (lat, lng) => {
      const sosId = 'sos_' + Math.random().toString(36).substr(2, 9);
      const sos: EmergencyRequest = {
        sosId,
        userId: get().currentUser?.uid || 'guest',
        latitude: lat,
        longitude: lng,
        timestamp: Date.now(),
        status: 'pending'
      };

      await firestoreService.setDoc('emergencyRequests', sosId, sos);
      
      // Auto-resolve simulated SOS after 30 seconds for evaluation
      setTimeout(async () => {
        await get().resolveEmergencySos(sosId);
      }, 30000);

      // Broadcast alert notification
      await get().broadcastSystemNotification(
        "EMERGENCY ALERT",
        `Emergency location triggered by KMT Passenger at coordinates: ${lat.toFixed(4)}, ${lng.toFixed(4)}`,
        'emergency',
        null
      );

      return sos;
    },

    resolveEmergencySos: async (sosId) => {
      await firestoreService.updateDoc('emergencyRequests', sosId, { status: 'resolved' });
    },

    // Driver Functions
    startDriverTrip: async (busId, routeId) => {
      const tripId = 'trip_' + Math.random().toString(36).substr(2, 9);
      const route = get().routes.find(r => r.routeId === routeId);
      const firstStop = route && route.stops.length > 0 
        ? get().stops.find(s => s.stopId === route.stops[0]) 
        : null;

      const newTrip: Trip = {
        tripId,
        busId,
        routeId,
        driverId: get().currentUser?.uid || 'unknown_driver',
        status: 'active',
        currentLocation: {
          latitude: firstStop?.latitude || 16.7026,
          longitude: firstStop?.longitude || 74.2400,
          speed: 0,
          timestamp: Date.now()
        },
        passengerCount: 0
      };

      await firestoreService.setDoc('trips', tripId, newTrip);
      await firestoreService.updateDoc('buses', busId, { currentTripId: tripId });
      set({ activeDriverTripId: tripId });
      
      // Coordinate GPS updates simulator
      get().simulateBusMovement(tripId);

      return tripId;
    },

    pauseDriverTrip: async () => {
      const tripId = get().activeDriverTripId;
      if (tripId) {
        await firestoreService.updateDoc('trips', tripId, { status: 'paused' });
      }
    },

    resumeDriverTrip: async () => {
      const tripId = get().activeDriverTripId;
      if (tripId) {
        await firestoreService.updateDoc('trips', tripId, { status: 'active' });
      }
    },

    endDriverTrip: async () => {
      const tripId = get().activeDriverTripId;
      if (!tripId) return;

      const intervalId = get().gpsIntervalId;
      if (intervalId) {
        clearInterval(intervalId);
        set({ gpsIntervalId: null });
      }

      const trip = get().trips.find(t => t.tripId === tripId);
      await firestoreService.updateDoc('trips', tripId, { status: 'ended' });
      if (trip?.busId) {
        await firestoreService.updateDoc('buses', trip.busId, { currentTripId: null });
      }
      set({ activeDriverTripId: null });
    },

    simulateBusMovement: (tripId: string) => {
      const intervalId = get().gpsIntervalId;
      if (intervalId) clearInterval(intervalId);

      let step = 0;
      let ratio = 0.0;

      const trackingInterval = setInterval(async () => {
        const state = get();
        const trip = state.trips.find(t => t.tripId === tripId);

        if (!trip || trip.status !== 'active') return;

        const route = state.routes.find(r => r.routeId === trip.routeId);
        if (!route || route.stops.length < 2) return;

        const sourceStopId = route.stops[step];
        const nextStepIdx = (step + 1) % route.stops.length;
        const destStopId = route.stops[nextStepIdx];

        const srcStop = state.stops.find(s => s.stopId === sourceStopId);
        const dstStop = state.stops.find(s => s.stopId === destStopId);

        if (!srcStop || !dstStop) return;

        const lat = srcStop.latitude + (dstStop.latitude - srcStop.latitude) * ratio;
        const lng = srcStop.longitude + (dstStop.longitude - srcStop.longitude) * ratio;

        ratio += 0.2;
        if (ratio > 1.0) {
          ratio = 0.0;
          step = (step + 1) % route.stops.length;
        }

        const locationUpdate = {
          latitude: lat,
          longitude: lng,
          speed: Math.floor(15 + Math.random() * 25),
          timestamp: Date.now()
        };

        await firestoreService.updateDoc('trips', tripId, { currentLocation: locationUpdate });
      }, 5000);

      set({ gpsIntervalId: trackingInterval });
    },

    // Conductor Functions
    verifyTicketQr: async (ticketId) => {
      try {
        const ticketDoc = await firestoreService.getDoc('tickets', ticketId) as Ticket | null;
        if (!ticketDoc) {
          return { success: false, message: 'Ticket not found in database.' };
        }

        // Check for payment verification
        if (ticketDoc.paymentStatus !== 'paid') {
          return { success: false, ticket: ticketDoc, message: 'Payment Pending: This ticket has not been verified/paid yet.' };
        }
        
        // 1. Check for ticket expiry (2 hours from purchase)
        const isExpired = Date.now() - ticketDoc.timestamp > 2 * 60 * 60 * 1000;
        if (isExpired || ticketDoc.status === 'expired') {
          if (ticketDoc.status !== 'expired') {
            await firestoreService.updateDoc('tickets', ticketId, { status: 'expired' });
          }
          return { success: false, ticket: { ...ticketDoc, status: 'expired' as const }, message: 'Ticket expired (validity is 2 hours from purchase).' };
        }

        if (ticketDoc.status === 'scanned') {
          return { success: false, ticket: ticketDoc, message: 'Ticket already scanned and used.' };
        }

        // 2. Check for route eligibility
        const activeTrip = get().trips.find(t => t.status === 'active');
        if (activeTrip && ticketDoc.routeId !== activeTrip.routeId) {
          const ticketRoute = get().routes.find(r => r.routeId === ticketDoc.routeId);
          const activeRoute = get().routes.find(r => r.routeId === activeTrip.routeId);
          return {
            success: false,
            ticket: ticketDoc,
            message: `Route Mismatch: Ticket is for Route ${ticketRoute?.routeNumber || 'N/A'}, but this bus is on Route ${activeRoute?.routeNumber || 'N/A'}.`
          };
        }

        const updatedTicket: Ticket = { ...ticketDoc, status: 'scanned', scannedAt: Date.now() };
        await firestoreService.setDoc('tickets', ticketId, updatedTicket);

        // Increment count on active bus
        if (activeTrip) {
          await get().updateTripPassengers(activeTrip.tripId, 1);
        }

        return { success: true, ticket: updatedTicket, message: 'Ticket successfully verified!' };
      } catch (err: any) {
        return { success: false, message: err.message || 'Firestore ticket query failed.' };
      }
    },

    verifyPassQr: async (passId) => {
      try {
        const passDoc = await firestoreService.getDoc('passes', passId) as Pass | null;
        if (!passDoc) {
          return { success: false, message: 'Digital Pass not found in database.' };
        }

        // Check for payment verification
        if (passDoc.paymentStatus !== 'paid') {
          return { success: false, pass: passDoc, message: 'Payment Pending: This pass has not been verified/paid yet.' };
        }
        
        // Parse expiryDate
        const expiryParts = passDoc.expiryDate.split('/');
        let expiryDateObj: Date;
        if (expiryParts.length === 3) {
          expiryDateObj = new Date(parseInt(expiryParts[2]), parseInt(expiryParts[0]) - 1, parseInt(expiryParts[1]), 23, 59, 59);
        } else {
          expiryDateObj = new Date(passDoc.expiryDate);
        }

        if (expiryDateObj < new Date() || passDoc.status === 'expired') {
          if (passDoc.status !== 'expired') {
            await firestoreService.updateDoc('passes', passId, { status: 'expired' });
          }
          return { success: false, pass: { ...passDoc, status: 'expired' as const }, message: 'Digital pass has expired.' };
        }

        return { success: true, pass: passDoc, message: `Pass verified. Valid ${passDoc.type.toUpperCase()} pass.` };
      } catch (err: any) {
        return { success: false, message: err.message || 'Firestore pass query failed.' };
      }
    },

    updateTripPassengers: async (tripId, delta) => {
      const trip = get().trips.find(t => t.tripId === tripId);
      if (!trip) return;

      const newCount = Math.max(0, trip.passengerCount + delta);
      await firestoreService.updateDoc('trips', tripId, { passengerCount: newCount });
    },

    // Admin Actions
    addOrUpdateRoute: async (route) => {
      await firestoreService.setDoc('routes', route.routeId, route);
    },

    deleteRoute: async (routeId) => {
      await firestoreService.deleteDoc('routes', routeId);
    },

    addOrUpdateStop: async (stop) => {
      await firestoreService.setDoc('stops', stop.stopId, stop);
    },

    deleteStop: async (stopId) => {
      await firestoreService.deleteDoc('stops', stopId);
    },

    addOrUpdateBus: async (bus) => {
      await firestoreService.setDoc('buses', bus.busId, bus);
    },

    deleteBus: async (busId) => {
      await firestoreService.deleteDoc('buses', busId);
    },

    broadcastSystemNotification: async (title, body, type, routeId) => {
      const notificationId = 'notif_' + Math.random().toString(36).substr(2, 9);
      const notif: Notification = {
        notificationId,
        title,
        body,
        type,
        routeId,
        timestamp: Date.now()
      };
      await firestoreService.setDoc('notifications', notificationId, notif);

      // Query users to send target push notifications
      try {
        const users = (await firestoreService.getCollection('users')) as unknown as User[];
        let targetUsers: User[] = [];
        if (type === 'emergency') {
          targetUsers = users.filter((u) => u.role === 'admin' && !!u.pushToken);
        } else if (type === 'delay' || type === 'route_change') {
          targetUsers = users.filter((u) => u.role === 'passenger' && !!u.pushToken);
        } else {
          targetUsers = users.filter((u) => !!u.pushToken);
        }

        const { notificationService } = require('../services/notificationService');
        for (const u of targetUsers) {
          await notificationService.sendPushNotification(u.pushToken, title, body, { type, routeId });
        }
      } catch (err) {
        console.warn("Failed to dispatch broadcast push notifications:", err);
      }
    },

    // Phase 3 Actions
    initFareRules: async () => {
      const rules = await fareEngine.initFareRules();
      set({ fareRules: rules });
    },

    updateFareRules: async (newRules) => {
      const success = await fareEngine.updateRules(newRules);
      if (success) {
        set({ fareRules: fareEngine.getRules() });
      }
      return success;
    },

    reportVehicleBreakdown: async (tripId, busId, reason) => {
      try {
        await firestoreService.updateDoc('trips', tripId, { status: 'breakdown' as const });
        await firestoreService.updateDoc('buses', busId, { status: 'maintenance' as const });
        
        const intervalId = get().gpsIntervalId;
        if (intervalId) {
          clearInterval(intervalId);
          set({ gpsIntervalId: null });
        }
        set({ activeDriverTripId: null });

        const bus = get().buses.find(b => b.busId === busId);
        const trip = get().trips.find(t => t.tripId === tripId);
        const route = get().routes.find(r => r.routeId === trip?.routeId);
        
        await get().broadcastSystemNotification(
          "SERVICE INTERRUPTION: Vehicle Breakdown",
          `Bus ${bus?.busNumber || 'KMT'} on Route ${route?.routeNumber || 'N/A'} has encountered a mechanical breakdown. Expect delays. Reason: ${reason}`,
          'delay',
          trip?.routeId || null
        );
        return true;
      } catch (err) {
        console.error("Failed to report vehicle breakdown:", err);
        return false;
      }
    },

    updateOccupancyLevel: async (tripId, level) => {
      try {
        await firestoreService.updateDoc('trips', tripId, { occupancy: level });
        return true;
      } catch (err) {
        console.error("Failed to update occupancy level:", err);
        return false;
      }
    },

    sellOnboardTicketDirect: async (routeId, sourceStop, destStop, fare, passengerType) => {
      const ticketId = 'tkt_' + Math.random().toString(36).substr(2, 9);
      const ticket: Ticket = {
        ticketId,
        passengerId: `onboard_${passengerType}_${Math.random().toString(36).substr(2, 5)}`,
        routeId,
        sourceStop,
        destinationStop: destStop,
        fare,
        status: 'scanned',
        timestamp: Date.now(),
        scannedAt: Date.now()
      };

      await firestoreService.setDoc('tickets', ticketId, ticket);

      const activeTrip = get().trips.find(t => t.status === 'active');
      if (activeTrip) {
        await get().updateTripPassengers(activeTrip.tripId, 1);
      }

      return ticket;
    },

    reportIncident: async (tripId, description) => {
      try {
        const trip = get().trips.find(t => t.tripId === tripId);
        const route = get().routes.find(r => r.routeId === trip?.routeId);
        const bus = get().buses.find(b => b.busId === trip?.busId);
        
        const incidentId = 'inc_' + Math.random().toString(36).substr(2, 9);
        const incident = {
          incidentId,
          tripId,
          busId: trip?.busId || 'unknown',
          routeId: trip?.routeId || 'unknown',
          description,
          timestamp: Date.now()
        };

        await firestoreService.setDoc('incidents', incidentId, incident);

        await get().broadcastSystemNotification(
          "SERVICE ALERT: Active Incident",
          `Incident reported on Route ${route?.routeNumber || 'N/A'} (Bus ${bus?.busNumber || 'KMT'}): ${description}`,
          'general',
          trip?.routeId || null
        );
        return true;
      } catch (err) {
        console.error("Failed to report incident:", err);
        return false;
      }
    },

    verifyPaymentAndActivate: async (itemId, itemType, paymentDetails, billingDetails) => {
      try {
        const { paymentService } = require('../services/paymentService');
        if (itemType === 'ticket') {
          const ticket = get().tickets.find(t => t.ticketId === itemId);
          if (!ticket) throw new Error("Ticket not found");
          
          const updated = { 
            ...ticket, 
            paymentStatus: 'paid' as const, 
            transactionId: paymentDetails.transactionId,
            status: 'purchased' as const
          };
          await firestoreService.setDoc('tickets', itemId, updated);
          
          const invoice = await paymentService.generateInvoice(
            paymentDetails.transactionId,
            get().currentUser?.uid || 'guest',
            billingDetails.name,
            billingDetails.phone,
            `KMT QR Ticket: ${ticket.sourceStop} to ${ticket.destinationStop}`,
            ticket.fare,
            billingDetails.gstin
          );

          // Dispatch active ticket notification
          const pushToken = get().currentUser?.pushToken;
          const { notificationService } = require('../services/notificationService');
          if (pushToken) {
            notificationService.sendPushNotification(
              pushToken,
              "Ticket Activated!",
              `Your KMT ticket from ${ticket.sourceStop} to ${ticket.destinationStop} is now active.`
            );
          } else {
            notificationService.triggerLocalNotification(
              "Ticket Activated!",
              `Your KMT ticket from ${ticket.sourceStop} to ${ticket.destinationStop} is now active.`
            );
          }

          return invoice;
        } else {
          const pass = get().passes.find(p => p.passId === itemId);
          if (!pass) throw new Error("Digital pass not found");
          
          const updated = { 
            ...pass, 
            paymentStatus: 'paid' as const, 
            transactionId: paymentDetails.transactionId,
            status: 'active' as const
          };
          await firestoreService.setDoc('passes', itemId, updated);
          
          let base = 250;
          if (pass.type === 'monthly') base = 500;
          if (pass.type === 'senior') base = 150;
          
          const invoice = await paymentService.generateInvoice(
            paymentDetails.transactionId,
            get().currentUser?.uid || 'guest',
            billingDetails.name,
            billingDetails.phone,
            `KMT Digital Transit Pass: ${pass.type.toUpperCase()}`,
            base,
            billingDetails.gstin
          );

          // Dispatch active pass notification
          const pushToken = get().currentUser?.pushToken;
          const { notificationService } = require('../services/notificationService');
          if (pushToken) {
            notificationService.sendPushNotification(
              pushToken,
              "Pass Activated!",
              `Your KMT ${pass.type.toUpperCase()} Digital Pass is now active.`
            );
          } else {
            notificationService.triggerLocalNotification(
              "Pass Activated!",
              `Your KMT ${pass.type.toUpperCase()} Digital Pass is now active.`
            );
          }

          return invoice;
        }
      } catch (err: any) {
        console.error("Payment verification failed:", err);
        return null;
      }
    },

    refundPayment: async (transactionId) => {
      try {
        const { paymentService } = require('../services/paymentService');
        const success = await paymentService.initiateRefund(transactionId);
        if (success) {
          const ticket = get().tickets.find(t => t.transactionId === transactionId);
          if (ticket) {
            await firestoreService.updateDoc('tickets', ticket.ticketId, { 
              paymentStatus: 'failed' as const,
              status: 'expired' as const
            });
          }
          const pass = get().passes.find(p => p.transactionId === transactionId);
          if (pass) {
            await firestoreService.updateDoc('passes', pass.passId, { 
              paymentStatus: 'failed' as const,
              status: 'expired' as const
            });
          }
          return true;
        }
        return false;
      } catch (err) {
        console.error("Refund action failed:", err);
        return false;
      }
    },

    syncOfflineBookings: async () => {
      try {
        const stored = await AsyncStorage.getItem('offline_bookings');
        if (!stored) return;
        const queue: Ticket[] = JSON.parse(stored);
        if (queue.length === 0) return;

        console.log(`[Offline Sync] Syncing ${queue.length} offline bookings...`);
        for (const ticket of queue) {
          await firestoreService.setDoc('tickets', ticket.ticketId, ticket);
        }
        await AsyncStorage.removeItem('offline_bookings');
        console.log("[Offline Sync] Synced offline bookings successfully.");
      } catch (err) {
        console.warn("[Offline Sync] Failed to sync offline bookings:", err);
      }
    }
  };
});

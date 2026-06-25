import { firestoreService } from './firestoreService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Route } from '../types/database';

export interface FareRules {
  baseFare: number;
  perStopFare: number;
  studentDiscount: number; // e.g. 0.5 for 50% discount
  seniorDiscount: number;  // e.g. 0.4 for 40% discount
  flatRoutes: { [routeId: string]: number };
  passPrices: {
    student: number;
    monthly: number;
    senior: number;
  };
}

const DEFAULT_FARE_RULES: FareRules = {
  baseFare: 10,
  perStopFare: 2,
  studentDiscount: 0.5,
  seniorDiscount: 0.4,
  flatRoutes: {
    'route_20': 45, // CBS to Panhala Fort has a flat fare of ₹45
  },
  passPrices: {
    student: 250,
    monthly: 500,
    senior: 150,
  },
};

let cachedRules: FareRules = DEFAULT_FARE_RULES;

export const fareEngine = {
  // Load fare rules from Firestore with AsyncStorage cache fallback
  initFareRules: async (): Promise<FareRules> => {
    try {
      console.log("[FareEngine] Initializing rules...");
      // Try to load cached rules from storage first
      const stored = await AsyncStorage.getItem('cached_fare_rules');
      if (stored) {
        cachedRules = JSON.parse(stored);
      }

      // Try fetching from Firestore doc fares/rules
      const docData = await firestoreService.getDoc('fares', 'rules') as FareRules | null;
      if (docData) {
        cachedRules = {
          ...DEFAULT_FARE_RULES,
          ...docData,
        };
        await AsyncStorage.setItem('cached_fare_rules', JSON.stringify(cachedRules));
        console.log("[FareEngine] Loaded live rules from Firestore.");
      } else {
        // Doc doesn't exist, seed it in Firestore
        console.log("[FareEngine] Rules document not found in Firestore. Seeding default rules...");
        await firestoreService.setDoc('fares', 'rules', DEFAULT_FARE_RULES);
        cachedRules = DEFAULT_FARE_RULES;
      }
    } catch (error) {
      console.warn("[FareEngine] Failed to load from Firestore, using cached or default rules:", error);
    }
    return cachedRules;
  },

  getRules: (): FareRules => {
    return cachedRules;
  },

  // Calculate ticket price based on stops and passenger discount
  calculateTicketFare: (
    route: Route,
    sourceStopId: string,
    destStopId: string,
    passengerType: 'regular' | 'student' | 'senior' = 'regular'
  ): number => {
    // Check for flat route fare first
    if (cachedRules.flatRoutes && cachedRules.flatRoutes[route.routeId]) {
      const flatFare = cachedRules.flatRoutes[route.routeId];
      return fareEngine.applyDiscount(flatFare, passengerType);
    }

    if (!route.stops || route.stops.length < 2) {
      return fareEngine.applyDiscount(route.fare || 15, passengerType);
    }

    const srcIdx = route.stops.indexOf(sourceStopId);
    const dstIdx = route.stops.indexOf(destStopId);

    if (srcIdx === -1 || dstIdx === -1 || srcIdx === dstIdx) {
      return fareEngine.applyDiscount(cachedRules.baseFare, passengerType);
    }

    // Number of stages (stops between source and destination)
    const stages = Math.abs(dstIdx - srcIdx);
    
    // Formula: base fare + (stages - 1) * per stop fare
    const rawFare = cachedRules.baseFare + Math.max(0, stages - 1) * cachedRules.perStopFare;
    
    return fareEngine.applyDiscount(rawFare, passengerType);
  },

  // Calculate digital pass price
  calculatePassPrice: (
    type: 'student' | 'monthly' | 'senior',
    durationMonths: number = 1
  ): number => {
    const basePrice = cachedRules.passPrices[type] || DEFAULT_FARE_RULES.passPrices[type];
    return basePrice * durationMonths;
  },

  // Helper to apply passenger discount rates
  applyDiscount: (rawFare: number, passengerType: 'regular' | 'student' | 'senior'): number => {
    let discount = 0;
    if (passengerType === 'student') {
      discount = cachedRules.studentDiscount;
    } else if (passengerType === 'senior') {
      discount = cachedRules.seniorDiscount;
    }

    const discounted = rawFare * (1 - discount);
    // Round to nearest integer (e.g. 5 or 10 multiple is not required, standard rounding is fine)
    return Math.max(10, Math.round(discounted)); // Minimum fare is always ₹10
  },

  // Update fare rules in Firestore
  updateRules: async (newRules: Partial<FareRules>): Promise<boolean> => {
    try {
      const updated = {
        ...cachedRules,
        ...newRules,
      };
      await firestoreService.setDoc('fares', 'rules', updated);
      cachedRules = updated;
      await AsyncStorage.setItem('cached_fare_rules', JSON.stringify(updated));
      return true;
    } catch (err) {
      console.error("[FareEngine] Failed to update rules:", err);
      return false;
    }
  }
};

import { monitoringService } from './monitoringService';
import { firestoreService } from './firestoreService';
import { Platform } from 'react-native';

// Set up global React Native unhandled exception handler (Crashlytics simulation)
export const setupGlobalCrashReporting = () => {
  // Save reference to standard RN crash handler
  const defaultHandler = ErrorUtils.getGlobalHandler();
  
  ErrorUtils.setGlobalHandler(async (error: any, isFatal: any) => {
    const crashId = 'crash_' + Math.random().toString(36).substr(2, 9);
    const crashReport = {
      crashId,
      message: error?.message || String(error),
      stack: error?.stack || null,
      isFatal: !!isFatal,
      timestamp: Date.now(),
      platform: Platform.OS,
      version: Platform.Version,
    };
    
    console.error('[Crash Reporting] Global unhandled exception:', error);
    
    try {
      // Direct crash log output to Firestore crashes collection
      await firestoreService.setDoc('crashes', crashId, crashReport);
    } catch (err) {
      console.warn('[Crash Reporting] Failed to save crash report to Firestore:', err);
    }
    
    // Propagate exception to RN default handler (forces screen overlay or reload)
    if (defaultHandler) {
      defaultHandler(error, isFatal);
    }
  });
};

export const observabilityService = {
  /**
   * Initializes crash reporting and logs startup benchmarks.
   */
  initialize: () => {
    setupGlobalCrashReporting();
    observabilityService.logStartupTime();
  },

  /**
   * Reads initial start time and logs startup duration.
   */
  logStartupTime: async () => {
    try {
      const AsyncStorage = require('@react-native-async-storage/async-storage').default;
      const startTimeStr = await AsyncStorage.getItem('app_start_time');
      if (startTimeStr) {
        const startTime = parseInt(startTimeStr, 10);
        const startupDuration = Date.now() - startTime;
        await monitoringService.logEvent(
          'performance',
          `App startup duration benchmark: ${startupDuration}ms`,
          { durationMs: startupDuration }
        );
      }
    } catch (e) {
      console.warn('[Observability] Failed to log startup benchmark:', e);
    }
  },

  /**
   * Tracks execution performance of operations.
   */
  tracePerformance: async <T>(label: string, task: () => Promise<T>): Promise<T> => {
    const start = Date.now();
    try {
      const result = await task();
      const duration = Date.now() - start;
      await monitoringService.logEvent(
        'performance',
        `Performance trace [${label}] execution duration: ${duration}ms`,
        { label, durationMs: duration }
      );
      return result;
    } catch (error: any) {
      const duration = Date.now() - start;
      await monitoringService.logEvent(
        'performance',
        `Performance trace [${label}] failed after ${duration}ms: ${error?.message || error}`,
        { label, durationMs: duration, error: error?.message || String(error) }
      );
      throw error;
    }
  },

  logAuthFailure: (email: string, reason: string) => {
    monitoringService.logEvent('auth_error', `Authentication failed for ${email}: ${reason}`);
  },

  logPaymentFailure: (orderId: string, amount: number, reason: string) => {
    monitoringService.logEvent('purchase_error', `Payment failed for Order ${orderId} (₹${amount}): ${reason}`);
  },

  logGpsTrackerFailure: (tripId: string, errorMsg: string) => {
    monitoringService.logEvent('gps_error', `GPS tracker updates failed for Trip ${tripId}: ${errorMsg}`);
  },

  logQrValidationFailure: (ticketId: string, reason: string) => {
    monitoringService.logEvent('qr_error', `QR ticket validation failed for Ticket ${ticketId}: ${reason}`);
  }
};

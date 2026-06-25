import { firestoreService } from './firestoreService';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface SystemLog {
  logId: string;
  category: 'crash' | 'performance' | 'latency' | 'auth_error' | 'purchase_error' | 'gps_error' | 'qr_error';
  message: string;
  timestamp: number;
  details?: any;
  userId?: string;
}

const LOCAL_LOGS_KEY = 'kmt_monitoring_logs';

export const monitoringService = {
  // Logs system event and syncs to Firestore if online
  logEvent: async (
    category: SystemLog['category'],
    message: string,
    details?: any,
    userId?: string
  ): Promise<SystemLog> => {
    const logId = 'log_' + Math.random().toString(36).substr(2, 9);
    const log: SystemLog = {
      logId,
      category,
      message,
      timestamp: Date.now(),
      details: details || null,
      userId: userId || 'anonymous'
    };

    console.log(`[Monitoring] [${category.toUpperCase()}] ${message}`, details || '');

    try {
      // Try writing to Firestore directly
      await firestoreService.setDoc('logs', logId, log);
    } catch (error) {
      // Fallback: save locally to sync when online
      try {
        const stored = await AsyncStorage.getItem(LOCAL_LOGS_KEY);
        const logs = stored ? JSON.parse(stored) : [];
        logs.push(log);
        await AsyncStorage.setItem(LOCAL_LOGS_KEY, JSON.stringify(logs));
      } catch (err) {
        console.error("Failed to save log locally:", err);
      }
    }

    return log;
  },

  // Helper to measure latency of async Firestore database calls
  measureLatency: async <T>(
    label: string,
    category: SystemLog['category'],
    promiseFn: () => Promise<T>,
    userId?: string
  ): Promise<T> => {
    const start = Date.now();
    try {
      const result = await promiseFn();
      const latency = Date.now() - start;
      await monitoringService.logEvent(
        category,
        `${label} completed in ${latency}ms`,
        { latencyMs: latency },
        userId
      );
      return result;
    } catch (error: any) {
      const latency = Date.now() - start;
      await monitoringService.logEvent(
        category,
        `${label} failed after ${latency}ms: ${error.message || 'Unknown error'}`,
        { latencyMs: latency, error: error.message },
        userId
      );
      throw error;
    }
  },

  // Flushes cached local offline logs to Firestore when network connectivity returns
  syncOfflineLogs: async (): Promise<void> => {
    try {
      const stored = await AsyncStorage.getItem(LOCAL_LOGS_KEY);
      if (!stored) return;

      const logs: SystemLog[] = JSON.parse(stored);
      if (logs.length === 0) return;

      console.log(`[Monitoring] Syncing ${logs.length} offline logs to Firestore...`);

      for (const log of logs) {
        await firestoreService.setDoc('logs', log.logId, log);
      }

      await AsyncStorage.removeItem(LOCAL_LOGS_KEY);
      console.log("[Monitoring] Offline logs synced successfully.");
    } catch (error) {
      console.warn("[Monitoring] Offline logs sync failed:", error);
    }
  }
};

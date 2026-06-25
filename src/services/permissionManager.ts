import { Platform, Linking } from 'react-native';
import * as Location from 'expo-location';
import { Camera } from 'expo-camera';
import * as Notifications from 'expo-notifications';

export type PermissionType = 'location' | 'camera' | 'notifications' | 'storage';
export type PermissionStatus = 'granted' | 'denied' | 'blocked' | 'undetermined';

export const permissionManager = {
  checkPermission: async (type: PermissionType): Promise<PermissionStatus> => {
    try {
      switch (type) {
        case 'location': {
          const { status, canAskAgain } = await Location.getForegroundPermissionsAsync();
          if (status === 'granted') return 'granted';
          if (status === 'denied' && !canAskAgain) return 'blocked';
          if (status === 'denied') return 'denied';
          return 'undetermined';
        }
        case 'camera': {
          const { status, canAskAgain } = await Camera.getCameraPermissionsAsync();
          if (status === 'granted') return 'granted';
          if (status === 'denied' && !canAskAgain) return 'blocked';
          if (status === 'denied') return 'denied';
          return 'undetermined';
        }
        case 'notifications': {
          const { status, canAskAgain } = await Notifications.getPermissionsAsync();
          if (status === 'granted') return 'granted';
          if (status === 'denied' && !canAskAgain) return 'blocked';
          if (status === 'denied') return 'denied';
          return 'undetermined';
        }
        case 'storage':
          // Standard modern scoped storage has implicit access. Return granted.
          return 'granted';
        default:
          return 'undetermined';
      }
    } catch (err) {
      console.warn(`Error checking permission for ${type}:`, err);
      return 'undetermined';
    }
  },

  requestPermission: async (type: PermissionType): Promise<PermissionStatus> => {
    try {
      console.log(`[PermissionManager] Requesting permission: ${type}`);
      switch (type) {
        case 'location': {
          const { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();
          if (status === 'granted') return 'granted';
          if (status === 'denied' && !canAskAgain) return 'blocked';
          return 'denied';
        }
        case 'camera': {
          const { status, canAskAgain } = await Camera.requestCameraPermissionsAsync();
          if (status === 'granted') return 'granted';
          if (status === 'denied' && !canAskAgain) return 'blocked';
          return 'denied';
        }
        case 'notifications': {
          const { status, canAskAgain } = await Notifications.requestPermissionsAsync();
          if (status === 'granted') return 'granted';
          if (status === 'denied' && !canAskAgain) return 'blocked';
          return 'denied';
        }
        case 'storage':
          return 'granted';
        default:
          return 'undetermined';
      }
    } catch (err) {
      console.warn(`Error requesting permission for ${type}:`, err);
      return 'denied';
    }
  },

  openSettings: async () => {
    try {
      await Linking.openSettings();
      return true;
    } catch (err) {
      console.warn("Failed to open device settings:", err);
      return false;
    }
  }
};
export default permissionManager;

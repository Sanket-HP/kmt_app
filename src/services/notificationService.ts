import { firestoreService } from './firestoreService';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

// Configure default local notification handler behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export const notificationService = {
  /**
   * Request device permission and retrieve EAS Push Token.
   * Registers the retrieved token in the user's Firestore profile.
   */
  registerForPushNotifications: async (userId: string): Promise<string | null> => {
    try {
      if (!Device.isDevice) {
        console.log('Push notifications are only supported on physical devices.');
        return null;
      }

      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        console.warn('Permission to receive push notifications was denied.');
        return null;
      }

      // Configure Android channel group
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('kmt-alerts', {
          name: 'KMT Alerts',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#16A34A',
        });
      }

      // Retrieve Expo Push Token
      const tokenResponse = await Notifications.getExpoPushTokenAsync();
      const token = tokenResponse.data;

      if (token) {
        // Save push token in user's profile document
        await firestoreService.updateDoc('users', userId, { pushToken: token });
        console.log('Successfully registered Push Token:', token);
      }

      return token;
    } catch (error) {
      console.error('Failed to retrieve or save push token:', error);
      return null;
    }
  },

  /**
   * Simulates/Dispatches push notifications via Expo API to specific target token.
   */
  sendPushNotification: async (expoPushToken: string, title: string, body: string, data?: any): Promise<boolean> => {
    const message = {
      to: expoPushToken,
      sound: 'default',
      title,
      body,
      data: data || {},
    };

    try {
      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Accept-encoding': 'gzip, deflate',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(message),
      });
      return response.ok;
    } catch (e) {
      console.warn('Failed to dispatch Expo push notification request:', e);
      return false;
    }
  },

  /**
   * Triggers a local notification immediately on the device (useful for local transaction feedback)
   */
  triggerLocalNotification: async (title: string, body: string, data?: any) => {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          data: data || {},
          sound: true,
        },
        trigger: null, // trigger immediately
      });
    } catch (error) {
      console.error('Failed to display local notification:', error);
    }
  }
};

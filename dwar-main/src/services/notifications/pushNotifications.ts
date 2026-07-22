import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import {
  checkNotifications,
  requestNotifications,
  RESULTS,
} from 'react-native-permissions';
import type { RegisterPushTokenPayload } from '../api/notificationsApi';

const PUSH_TOKEN_STORAGE_KEY = 'notifications.pushToken';
const PUSH_TOKEN_SYNCED_KEY = 'notifications.syncedPushToken';
const DEFAULT_CHANNEL_ID = 'dwar-default';

type RemoteNotification = {
  title?: string;
  body?: string;
};

type RemoteMessage = {
  data?: Record<string, string>;
  notification?: RemoteNotification;
  messageId?: string;
};

type RegisterPushTokenFn = (
  payload: RegisterPushTokenPayload,
) => Promise<unknown> & { unwrap?: () => Promise<unknown> };

function hasFirebaseApp() {
  try {
    const firebaseAppModule = require('@react-native-firebase/app').default;
    return Array.isArray(firebaseAppModule?.apps) && firebaseAppModule.apps.length > 0;
  } catch {
    return false;
  }
}

function getMessagingModule(): any | null {
  if (!hasFirebaseApp()) {
    console.log('[notifications] firebase app not initialized, skipping messaging setup');
    return null;
  }

  try {
    return require('@react-native-firebase/messaging').default;
  } catch {
    console.log('[notifications] messaging dependency unavailable');
    return null;
  }
}

function getNotifeeModule(): any | null {
  try {
    return require('@notifee/react-native');
  } catch {
    console.log('[notifications] notifee dependency unavailable');
    return null;
  }
}

function getRemoteText(message: RemoteMessage) {
  const title =
    message.notification?.title ||
    message.data?.title ||
    message.data?.heading ||
    'Dwar';
  const body =
    message.notification?.body ||
    message.data?.body ||
    message.data?.message ||
    'You have a new update.';

  return { title, body };
}

async function ensureAndroidChannel() {
  if (Platform.OS !== 'android') {
    return DEFAULT_CHANNEL_ID;
  }

  const pkg = getNotifeeModule();
  if (!pkg?.default || !pkg?.AndroidImportance) {
    return DEFAULT_CHANNEL_ID;
  }

  await pkg.default.createChannel({
    id: DEFAULT_CHANNEL_ID,
    name: 'Dwar Alerts',
    importance: pkg.AndroidImportance.HIGH,
    vibration: true,
  });

  return DEFAULT_CHANNEL_ID;
}

async function displayForegroundNotification(message: RemoteMessage) {
  const pkg = getNotifeeModule();
  if (!pkg?.default) {
    return;
  }

  const channelId = await ensureAndroidChannel();
  const { title, body } = getRemoteText(message);

  await pkg.default.displayNotification({
    title,
    body,
    android: {
      channelId,
      pressAction: { id: 'default' },
      smallIcon: 'ic_launcher',
    },
  });
}

export function registerNotificationBackgroundHandler() {
  const messaging = getMessagingModule();
  if (!messaging) {
    return;
  }

  messaging().setBackgroundMessageHandler(async (message: RemoteMessage) => {
    await AsyncStorage.setItem(
      'notifications.lastBackgroundMessageId',
      String(message?.messageId || Date.now()),
    );
  });
}

export async function ensurePushPermission() {
  const { status } = await checkNotifications();
  if (status === RESULTS.GRANTED) {
    return true;
  }

  const next = await requestNotifications(['alert', 'sound', 'badge']);
  return next.status === RESULTS.GRANTED;
}

export async function getPushToken() {
  const messaging = getMessagingModule();
  if (!messaging) {
    return null;
  }

  await messaging().registerDeviceForRemoteMessages();
  const token = await messaging().getToken();

  if (token) {
    await AsyncStorage.setItem(PUSH_TOKEN_STORAGE_KEY, token);
  }

  return token || null;
}

async function markPushTokenSynced(token: string) {
  await AsyncStorage.multiSet([
    [PUSH_TOKEN_STORAGE_KEY, token],
    [PUSH_TOKEN_SYNCED_KEY, token],
  ]);
}

async function getLastSyncedToken() {
  return AsyncStorage.getItem(PUSH_TOKEN_SYNCED_KEY);
}

export async function syncPushTokenWithBackend(
  registerPushToken: RegisterPushTokenFn,
) {
  const permissionGranted = await ensurePushPermission();
  if (!permissionGranted) {
    return null;
  }

  const token = await getPushToken();
  if (!token) {
    return null;
  }

  const lastSyncedToken = await getLastSyncedToken();
  if (lastSyncedToken === token) {
    return token;
  }

  const payload: RegisterPushTokenPayload = {
    token,
    provider: 'fcm',
    platform: Platform.OS === 'ios' ? 'ios' : 'android',
  };

  const request = registerPushToken(payload);

  if (typeof request?.unwrap === 'function') {
    await request.unwrap();
  } else {
    await request;
  }

  await markPushTokenSynced(token);
  return token;
}

export async function setupForegroundNotifications(
  registerPushToken: RegisterPushTokenFn,
) {
  const messaging = getMessagingModule();
  if (!messaging) {
    return () => undefined;
  }

  await ensureAndroidChannel();
  await syncPushTokenWithBackend(registerPushToken);

  const unsubscribeOnMessage = messaging().onMessage(
    async (message: RemoteMessage) => {
      await displayForegroundNotification(message);
    },
  );

  const unsubscribeOnTokenRefresh = messaging().onTokenRefresh(
    async (token: string) => {
      const payload: RegisterPushTokenPayload = {
        token,
        provider: 'fcm',
        platform: Platform.OS === 'ios' ? 'ios' : 'android',
      };
      const request = registerPushToken(payload);
      if (typeof request?.unwrap === 'function') {
        await request.unwrap();
      } else {
        await request;
      }
      await markPushTokenSynced(token);
    },
  );

  return () => {
    unsubscribeOnMessage();
    unsubscribeOnTokenRefresh();
  };
}

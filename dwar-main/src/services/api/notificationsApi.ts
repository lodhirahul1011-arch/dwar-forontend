import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQueryWithReauth } from './baseQuery';

export type NotificationPreferences = {
  doorbellAlerts: boolean;
  deliveryNotifications: boolean;
  visitorRecognition: boolean;
  securityAlerts: boolean;
  deviceStatus: boolean;
  weeklySummary: boolean;
  vibration: boolean;
};

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  doorbellAlerts: true,
  deliveryNotifications: true,
  visitorRecognition: true,
  securityAlerts: true,
  deviceStatus: false,
  weeklySummary: true,
  vibration: true,
};

export type RegisterPushTokenPayload = {
  token: string;
  provider: 'fcm';
  platform: 'android' | 'ios';
  deviceId?: string;
  appVersion?: string;
};

type NotificationPreferencesEnvelope =
  | {
      ok?: boolean;
      data?: Partial<NotificationPreferences> | null;
      preferences?: Partial<NotificationPreferences> | null;
    }
  | Partial<NotificationPreferences>
  | null
  | undefined;

function normalizeNotificationPreferences(
  response?: NotificationPreferencesEnvelope,
): NotificationPreferences {
  const raw =
    (response &&
    typeof response === 'object' &&
    !Array.isArray(response) &&
    ('data' in response || 'preferences' in response)
      ? (response.data ?? response.preferences)
      : response) ?? {};

  return {
    ...DEFAULT_NOTIFICATION_PREFERENCES,
    ...(raw as Partial<NotificationPreferences>),
  };
}

export const notificationsApi = createApi({
  reducerPath: 'notificationsApi',
  baseQuery: baseQueryWithReauth,
  endpoints: builder => ({
    getNotificationPreferences: builder.query<NotificationPreferences, void>({
      query: () => ({
        url: '/api/v1/notifications/preferences',
        method: 'GET',
      }),
      transformResponse: response =>
        normalizeNotificationPreferences(response as NotificationPreferencesEnvelope),
    }),

    updateNotificationPreferences: builder.mutation<
      NotificationPreferences,
      Partial<NotificationPreferences>
    >({
      query: body => ({
        url: '/api/v1/notifications/preferences',
        method: 'PATCH',
        body,
      }),
      transformResponse: response =>
        normalizeNotificationPreferences(response as NotificationPreferencesEnvelope),
    }),

    registerPushToken: builder.mutation<
      { ok: boolean; token?: string },
      RegisterPushTokenPayload
    >({
      query: body => ({
        url: '/api/v1/notifications/device-token',
        method: 'POST',
        body,
      }),
    }),

    unregisterPushToken: builder.mutation<{ ok: boolean }, { token: string }>({
      query: body => ({
        url: '/api/v1/notifications/device-token',
        method: 'DELETE',
        body,
      }),
    }),
  }),
});

export const {
  useGetNotificationPreferencesQuery,
  useUpdateNotificationPreferencesMutation,
  useRegisterPushTokenMutation,
  useUnregisterPushTokenMutation,
} = notificationsApi;

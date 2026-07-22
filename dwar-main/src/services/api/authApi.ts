import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQueryWithReauth } from './baseQuery';
import { API_BASE_URL } from '../../config/env';

export type AuthUser = {
  _id: string;
  name: string;
  email?: string;
  phone?: string;
  verified: boolean;
  isVerified?: boolean;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  isEmailVerified?: boolean;
  isPhoneVerified?: boolean;
  otpVerified?: boolean;
  address?: string;
  profileImage?: string;
  photoUrl?: string;
  avatarUrl?: string;
  avatar?: {
    url?: string;
    filename?: string;
    mime?: string;
    size?: number;
    updatedAt?: string;
  };
};

export type LinkedDeviceItem = {
  deviceId: string;
  name: string;
  type: 'box' | 'device' | 'display' | string;
  status: 'online' | 'offline' | string;
  statusLabel?: string;
  lastSeenAt?: string | null;
  wallpaperPreset?: string;
  wallpaperUrl?: string;
};

export type LinkedDevicesSummary = {
  summary: {
    total: number;
    online: number;
    offline: number;
  };
  items: LinkedDeviceItem[];
};

export type UpdateProfilePayload = {
  name: string;
  address?: string;
};

export type PatchLinkedDevicePayload = {
  deviceId: string;
  simpleModeEnabled?: boolean;
  onboardingCompleted?: boolean;
  settings?: Record<string, unknown>;
};

type ApiUserEnvelope = {
  ok: boolean;
  user?: AuthUser;
  data?: AuthUser;
  message?: string;
};

type UploadPhotoPayload = {
  uri: string;
  name?: string;
  type?: string;
};

function resolveAssetUrl(pathOrUrl?: string) {
  if (!pathOrUrl) return '';
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${API_BASE_URL}${pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`}`;
}

function resolveVerifiedStatus(user: Partial<AuthUser> & Record<string, unknown>) {
  const truthyFlags = [
    user.verified,
    user.isVerified,
    user.emailVerified,
    user.phoneVerified,
    user.isEmailVerified,
    user.isPhoneVerified,
    user.otpVerified,
    user.email_verified,
    user.phone_verified,
    user.is_verified,
  ];

  return truthyFlags.some(Boolean);
}

function unwrapUserResponse(response: ApiUserEnvelope) {
  const user = (response.user ?? response.data ?? {}) as Partial<AuthUser> &
    Record<string, unknown>;
  const avatarUrl = resolveAssetUrl(user.avatar?.url || user.avatarUrl || user.photoUrl || user.profileImage);
  const verified = resolveVerifiedStatus(user);

  return {
    ok: response.ok,
    user: {
      ...user,
      verified,
      avatarUrl,
      photoUrl: avatarUrl || user.photoUrl,
      profileImage: avatarUrl || user.profileImage,
    },
    message: response.message,
  };
}

export const authApi = createApi({
  reducerPath: 'authApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Me', 'Devices'],
  endpoints: builder => ({
    requestOtp: builder.mutation<
      { ok: boolean; message: string; otpSessionId?: string },
      { identifier: string }
    >({
      query: body => ({ url: '/api/v1/auth/request-otp', method: 'POST', body }),
    }),

    verifyOtp: builder.mutation<
      { ok: boolean; accessToken: string; refreshToken: string; user: AuthUser },
      { identifier: string; code: string; otpSessionId?: string }
      >({
      query: body => ({ url: '/api/v1/auth/verify-otp', method: 'POST', body }),
      transformResponse: (response: {
        ok: boolean;
        accessToken: string;
        refreshToken: string;
        user?: AuthUser;
        data?: AuthUser;
      }) => {
        const normalized = unwrapUserResponse(response);

        return {
          ok: response.ok,
          accessToken: response.accessToken,
          refreshToken: response.refreshToken,
          user: normalized.user,
        };
      },
      invalidatesTags: ['Me'],
    }),

    deviceRegistrationRequestOtp: builder.mutation<
      { ok: boolean; message: string },
      { name: string; email: string; phone: string }
    >({
      query: body => ({
        url: '/api/v1/auth/device-registration-request-otp',
        method: 'POST',
        body,
      }),
    }),

    deviceRegistrationVerifyOtp: builder.mutation<
      { ok: boolean; accessToken: string; refreshToken: string; user: AuthUser },
      { identifier: string; code: string }
    >({
      query: body => ({
        url: '/api/v1/auth/device-registration-verify-otp',
        method: 'POST',
        body,
      }),
      transformResponse: (response: {
        ok: boolean;
        accessToken: string;
        refreshToken: string;
        user?: AuthUser;
        data?: AuthUser;
      }) => {
        const normalized = unwrapUserResponse(response);

        return {
          ok: response.ok,
          accessToken: response.accessToken,
          refreshToken: response.refreshToken,
          user: normalized.user,
        };
      },
      invalidatesTags: ['Me'],
    }),

    resendOtp: builder.mutation<
      { ok: boolean; message: string; otpSessionId?: string },
      { identifier: string; purpose?: 'login' | 'register' }
    >({
      query: body => ({ url: '/api/v1/auth/resend-otp', method: 'POST', body }),
    }),

    logout: builder.mutation<{ ok: boolean }, void>({
      query: () => ({ url: '/api/v1/auth/logout-all', method: 'POST' }),
    }),

    me: builder.query<{ ok: boolean; user: AuthUser }, void>({
      query: () => ({ url: '/api/v1/auth/me', method: 'GET' }),
      transformResponse: (response: ApiUserEnvelope) => unwrapUserResponse(response),
      providesTags: ['Me'],
    }),

    usersMe: builder.query<{ ok: boolean; user: AuthUser }, void>({
      query: () => ({ url: '/api/v1/users/me', method: 'GET' }),
      transformResponse: (response: ApiUserEnvelope) => unwrapUserResponse(response),
      providesTags: ['Me'],
    }),

    updateProfile: builder.mutation<
      { ok: boolean; user: AuthUser; message?: string },
      UpdateProfilePayload
    >({
      query: body => ({
        url: '/api/v1/users/me',
        method: 'PATCH',
        body,
      }),
      transformResponse: (response: ApiUserEnvelope) => unwrapUserResponse(response),
      invalidatesTags: ['Me'],
    }),

    uploadProfilePhoto: builder.mutation<
      { ok: boolean; user: AuthUser; message?: string },
      UploadPhotoPayload
    >({
      query: ({uri, name, type}) => {
        const formData = new FormData();

        formData.append('photo', {
          uri,
          name: name ?? 'profile-photo.jpg',
          type: type ?? 'image/jpeg',
        } as unknown as Blob);

        return {
          url: '/api/v1/users/me/photo',
          method: 'PUT',
          body: formData,
        };
      },
      transformResponse: (response: ApiUserEnvelope) => unwrapUserResponse(response),
      invalidatesTags: ['Me'],
    }),

    linkedDevicesSummary: builder.query<
      { ok: boolean; data: LinkedDevicesSummary },
      void
    >({
      query: () => ({ url: '/api/v1/devices/linked/summary', method: 'GET' }),
      providesTags: ['Devices'],
    }),

    linkDevice: builder.mutation<
      { ok: boolean; data: LinkedDeviceItem },
      { qrToken: string }
    >({
      query: body => ({
        url: '/api/v1/devices/link',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Devices'],
    }),

    unlinkDevice: builder.mutation<
      { ok: boolean; data: { deviceId: string } },
      { deviceId: string }
    >({
      query: ({ deviceId }) => ({
        url: `/api/v1/devices/${deviceId}/unlink`,
        method: 'POST',
      }),
      invalidatesTags: ['Devices'],
    }),

    patchLinkedDevice: builder.mutation<
      { ok: boolean; data: LinkedDeviceItem },
      PatchLinkedDevicePayload
    >({
      query: ({ deviceId, ...body }) => ({
        url: `/api/v1/devices/${deviceId}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Devices'],
    }),

    patchTabletDevice: builder.mutation<
      { ok: boolean; data: LinkedDeviceItem },
      PatchLinkedDevicePayload
    >({
      query: ({ deviceId, ...body }) => ({
        url: `/api/v1/tablet/devices/${deviceId}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Devices'],
    }),
  }),
});

export const {
  useRequestOtpMutation,
  useVerifyOtpMutation,
  useDeviceRegistrationRequestOtpMutation,
  useDeviceRegistrationVerifyOtpMutation,
  useResendOtpMutation,
  useLogoutMutation,
  useMeQuery,
  useLazyMeQuery,
  useUsersMeQuery,
  useLazyUsersMeQuery,
  useUpdateProfileMutation,
  useUploadProfilePhotoMutation,
  useLinkedDevicesSummaryQuery,
  useLazyLinkedDevicesSummaryQuery,
  useLinkDeviceMutation,
  useUnlinkDeviceMutation,
  usePatchLinkedDeviceMutation,
  usePatchTabletDeviceMutation,
} = authApi;

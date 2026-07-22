import { fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type {
  BaseQueryFn,
  FetchArgs,
  FetchBaseQueryError,
} from '@reduxjs/toolkit/query';
import { API_BASE_URL } from '../../config/env';
import {
  getAccessToken,
  getRefreshToken,
  setTokens,
  clearTokens,
} from '../storage/tokenStorage';
import { authActions } from '../../store/slices/authSlice';

type RefreshResult = { accessToken: string; refreshToken: string };
let refreshInFlight: Promise<RefreshResult | null> | null = null;
let lastRefreshFailureAt = 0;
const REFRESH_FAILURE_COOLDOWN_MS = 20000;

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE_URL,
  prepareHeaders: async headers => {
    const token = await getAccessToken();

    if (token) {
      headers.set('authorization', `Bearer ${token}`);
    }
    return headers;
  },
  // Some endpoints (e.g. rate-limit responses) can return plain text instead of JSON.
  // Make parsing resilient so callers get a useful error instead of PARSING_ERROR.
  responseHandler: async (response) => {
    const text = await response.text();
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch {
      return { ok: false, message: text, data: text };
    }
  },
});

export const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  let result = await rawBaseQuery(args, api, extraOptions);

  if (result.error && result.error.status === 401) {
    const refreshToken = await getRefreshToken();

    if (!refreshToken) {
      await clearTokens();
      api.dispatch(authActions.signedOut());
      return result;
    }

    // If refresh recently failed due to transient reasons, don't keep hammering refresh endpoint.
    if (Date.now() - lastRefreshFailureAt < REFRESH_FAILURE_COOLDOWN_MS) {
      return result;
    }

    // Prevent refresh storms: when multiple requests get 401 at once, only do ONE refresh call.
    if (!refreshInFlight) {
      refreshInFlight = (async () => {
        const refreshResult = await rawBaseQuery(
          {
            url: '/api/v1/auth/refresh',
            method: 'POST',
            body: { refreshToken },
          },
          api,
          extraOptions,
        );

        if (refreshResult.error) {
          const status = refreshResult.error.status;
          // Only treat 401/403 as "invalid refresh token" and sign out.
          if (status === 401 || status === 403) return null;
          // Any other failure is transient (429, 5xx, network). Keep session; caller can retry later.
          lastRefreshFailureAt = Date.now();
          return { accessToken: '', refreshToken: '' } as any;
        }

        const accessToken = (refreshResult.data as any)?.accessToken as
          | string
          | undefined;
        if (!accessToken) {
          // Backend responded without tokens (could be non-JSON or unexpected). Treat as transient.
          lastRefreshFailureAt = Date.now();
          return { accessToken: '', refreshToken: '' } as any;
        }
        const nextRefresh =
          ((refreshResult.data as any)?.refreshToken as string | undefined) ??
          refreshToken;
        return { accessToken, refreshToken: nextRefresh };
      })().finally(() => {
        refreshInFlight = null;
      });
    }

    const tokens = await refreshInFlight;
    if (tokens?.accessToken) {
      await setTokens(tokens.accessToken, tokens.refreshToken);
      api.dispatch(
        authActions.tokensUpdated({
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
        }),
      );
      result = await rawBaseQuery(args, api, extraOptions);
    } else {
      // If refresh failed transiently we return original 401 without clearing tokens.
      // We used a sentinel empty token object to mark transient failure.
      if (tokens && (tokens as any).accessToken === '' && (tokens as any).refreshToken === '') {
        return result;
      }

      await clearTokens();
      api.dispatch(authActions.signedOut());
    }
  }

  return result;
};

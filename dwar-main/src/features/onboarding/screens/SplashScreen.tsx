import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  StyleSheet,
  StatusBar,
  Dimensions,
  Text,
  Pressable,
} from 'react-native';

import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { RootStackParamList } from '../../../navigation/RootNavigator';

import { useAppDispatch } from '../../../store/hooks';
import { authActions } from '../../../store/slices/authSlice';
import { preferencesActions } from '../../../store/slices/preferencesSlice';

import {
  clearTokens,
  getOnboardingCompleted,
  getStoredTokens,
} from '../../../services/storage/tokenStorage';
import { getStoredLanguage } from '../../../services/storage/languageStorage';
import { getStoredSimpleMode } from '../../../services/storage/simpleModeStorage';

import { useLazyMeQuery } from '../../../services/api/authApi';
import { useLazyLinkedDevicesSummaryQuery } from '../../../services/api/authApi';
import SplashIconSvg from '../../../assets/icons/splash-icon.svg';
import {
  checkAppPermissions,
  hasRequiredPermissions,
} from '../../setup/utils/permissions';

const { width } = Dimensions.get('window');

type Props = NativeStackScreenProps<RootStackParamList, 'Splash'>;

export default function SplashScreen({ navigation }: Props) {

  const dispatch = useAppDispatch();
  const [triggerMe] = useLazyMeQuery();
  const [triggerLinkedDevicesSummary] = useLazyLinkedDevicesSummaryQuery();
  const [bootError, setBootError] = useState<string | null>(null);
  const [bootNonce, setBootNonce] = useState(0);
  const bootInFlightRef = useRef(false);

  useEffect(() => {

    const bootstrap = async () => {

      if (bootInFlightRef.current) return;
      bootInFlightRef.current = true;
      setBootError(null);

      const isAuthFailure = (err: any) => {
        const status =
          err?.status ??
          err?.originalStatus ??
          err?.data?.status ??
          err?.error?.status;
        return status === 401 || status === 403;
      };

      const signOutToLogin = async () => {
        await clearTokens();
        dispatch(authActions.signedOut());
        navigation.reset({
          index: 0,
          routes: [{ name: 'Login' }],
        });
      };

      try {
        const onboardingCompleted = await getOnboardingCompleted();
        const storedLanguage = await getStoredLanguage();
        const storedSimpleMode = await getStoredSimpleMode();

        if (storedLanguage) {
          dispatch(
            preferencesActions.languageUpdated(
              storedLanguage as Parameters<
                typeof preferencesActions.languageUpdated
              >[0],
            ),
          );
        }

        dispatch(preferencesActions.simpleModeHydrated(storedSimpleMode));

        if (!onboardingCompleted) {
          navigation.replace('Onboarding');
          return;
        }

        const tokens = await getStoredTokens();

        if (!tokens.accessToken) {
          navigation.replace('Login');
          return;
        }

        dispatch(
          authActions.restoredTokens({
            accessToken: tokens.accessToken,
            refreshToken: tokens.refreshToken,
          }),
        );

        // Try a few times before showing an error. Important: do NOT sign out on transient failures.
        let meUser: any | null = null;
        let linkedTotal: number | null = null;
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            const res = await triggerMe().unwrap();
            meUser = res?.user ?? null;
          } catch (err: any) {
            if (isAuthFailure(err)) {
              await signOutToLogin();
              return;
            }
          }

          try {
            const linked = await triggerLinkedDevicesSummary().unwrap();
            linkedTotal = linked?.data?.summary?.total ?? 0;
          } catch (err: any) {
            if (isAuthFailure(err)) {
              await signOutToLogin();
              return;
            }
          }

          if (meUser && linkedTotal !== null) break;

          // small backoff to avoid hammering backend if it is rate-limiting / restarting
          await new Promise<void>(resolve => setTimeout(() => resolve(), 700));
        }

        if (meUser) {
          dispatch(authActions.userUpdated(meUser));
        }

        dispatch(authActions.bootstrapCompleted());

        // Enforce: user must link a device before accessing the app.
        if (linkedTotal !== null && linkedTotal <= 0) {
          navigation.reset({
            index: 0,
            routes: [
              {
                name: 'DeviceSetup',
                params: { type: 'device', from: 'setup', hideBackButton: true },
              },
            ],
          });
          return;
        }

        // If we couldn't confirm user/device status due to transient backend issues, keep user on Splash
        // and let them retry without forcing logout.
        if (!meUser || linkedTotal === null) {
          setBootError('Unable to connect. Please check internet and tap Retry.');
          return;
        }

        let permissions;
        try {
          permissions = await checkAppPermissions();
        } catch {
          permissions = {
            notification: false,
            storage: false,
            location: false,
            camera: false,
            mic: false,
          };
        }

        navigation.reset({
          index: 0,
          routes: [
            {
              name: hasRequiredPermissions(permissions)
                ? 'MainTabs'
                : 'Permissions',
            },
          ],
        });

      } catch (err: any) {
        if (isAuthFailure(err)) {
          await signOutToLogin();
          return;
        }

        setBootError('Something went wrong. Tap Retry.');
      } finally {
        bootInFlightRef.current = false;
      }

    };

    bootstrap();

  }, [bootNonce, dispatch, navigation, triggerLinkedDevicesSummary, triggerMe]);

  return (

    <SafeAreaView style={styles.safe}>

      <StatusBar barStyle="light-content" backgroundColor="#2F67E8" />

      <View style={styles.container}>

        <SplashIconSvg width={styles.logo.width} height={styles.logo.height} />

        {!!bootError && (
          <View style={styles.errorWrap}>
            <Text style={styles.errorText}>{bootError}</Text>
            <Pressable
              onPress={() => {
                setBootError(null);
                setBootNonce(n => n + 1);
              }}
              style={styles.retryBtn}
            >
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          </View>
        )}

      </View>

    </SafeAreaView>

  );

}

const styles = StyleSheet.create({

  safe: {
    flex: 1,
    backgroundColor: '#2F67E8',
  },

  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  logo: {
    width: width * 0.45,
    height: width * 0.14,
  },

  errorWrap: {
    marginTop: 28,
    paddingHorizontal: 24,
    alignItems: 'center',
  },

  errorText: {
    color: '#FFFFFF',
    opacity: 0.9,
    textAlign: 'center',
    marginBottom: 12,
  },

  retryBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },

  retryText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },

});

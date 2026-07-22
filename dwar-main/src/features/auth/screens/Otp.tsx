import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../../navigation/RootNavigator';
import OtpInput from '../../../components/ui/OtpInput';
import ResponsiveScrollScreen from '../../../components/layout/ResponsiveScrollScreen';
import {
  useDeviceRegistrationVerifyOtpMutation,
  useLazyLinkedDevicesSummaryQuery,
  useResendOtpMutation,
  useVerifyOtpMutation,
} from '../../../services/api/authApi';
import { fetchSMS, subscribeToSmsChanges } from '../../../services/sms/smsService';
import { useAppDispatch } from '../../../store/hooks';
import { authActions } from '../../../store/slices/authSlice';
import { setTokens } from '../../../services/storage/tokenStorage';
import ArrowLeftSvg from '../../../assets/icons/common/arrow-left-black.svg';

type Props = NativeStackScreenProps<RootStackParamList, 'Otp'>;

function maskDestination(destination?: string) {
  if (!destination) return '';

  if (destination.includes('@')) {
    const [user, domain] = destination.split('@');
    if (!user) return destination;
    const maskedUser =
      user.length <= 2
        ? `${user[0]}*`
        : user.slice(0, 2) + '*'.repeat(user.length - 2);
    return `${maskedUser}@${domain}`;
  }

  const digits = destination.replace(/\D/g, '');
  if (digits.length < 6) return destination;

  const country = digits.slice(0, 2);
  const rest = digits.slice(2);
  return `+${country} ${rest}`;
}

export default function Otp({ navigation, route }: Props) {
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const dispatch = useAppDispatch();

  const destination = route.params?.destination ?? '';
  const flow = route.params?.flow ?? 'login';
  const isSignupFlow = flow === 'signup';
  const screenOpenedAtRef = useRef(Date.now());
  const [otpSessionId, setOtpSessionId] = useState(route.params?.otpSessionId);
  const otpLength = route.params?.otpLength === 6 ? 6 : 4;

  const [code, setCode] = useState('');
  const [codeTouched, setCodeTouched] = useState(false);
  const [err, setErr] = useState<string | undefined>();
  const [secondsLeft, setSecondsLeft] = useState(30);

  const [verifyLoginOtp, { isLoading: loginLoading }] = useVerifyOtpMutation();
  const [verifySignupOtp, { isLoading: signupLoading }] =
    useDeviceRegistrationVerifyOtpMutation();
  const [resendOtp, { isLoading: resendLoading }] = useResendOtpMutation();
  const [triggerLinkedDevicesSummary] = useLazyLinkedDevicesSummaryQuery();

  const verifying = loginLoading || signupLoading;
  const canSubmit = code.length === otpLength && !verifying;
  const isPhoneDestination = useMemo(() => !destination.includes('@'), [destination]);

  useEffect(() => {
    setSecondsLeft(30);
  }, []);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => setSecondsLeft(value => value - 1), 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  useEffect(() => {
    if (Platform.OS !== 'android' || !isPhoneDestination) {
      return;
    }

    const extractOtp = (body: string) => {
      const normalized = String(body || '').trim();
      if (!normalized) return '';

      const contextualMatch = normalized.match(
        /\b(?:otp|code|verification code|verify code|one[- ]time password)\b[\s:.-]*([0-9]{4,8})\b/i,
      );
      if (contextualMatch?.[1]) {
        return contextualMatch[1];
      }

      const fallbackMatch = normalized.match(/\b([0-9]{4,8})\b/);
      return fallbackMatch?.[1] || '';
    };

    const tryAutofillFromInbox = async () => {
      const smsList = await fetchSMS({
        since: screenOpenedAtRef.current - 2 * 60 * 1000,
        limit: 20,
      });

      const latestMatch = [...smsList]
        .sort((a, b) => Number(b.date || 0) - Number(a.date || 0))
        .map(item => extractOtp(String(item.body || '')))
        .find(found => found.length === otpLength);

      if (!latestMatch) {
        return;
      }

      setCode(current => (current === latestMatch ? current : latestMatch));
      setCodeTouched(true);
      setErr(undefined);
    };

    void tryAutofillFromInbox();
    const unsubscribe = subscribeToSmsChanges(() => {
      void tryAutofillFromInbox();
    });

    return unsubscribe;
  }, [isPhoneDestination, otpLength]);

  const otpErrorText = (() => {
    if (err) return err;
    if (!codeTouched) return undefined;
    if (!code) return 'OTP is required.';
    if (code.length !== otpLength) return `Please enter ${otpLength} digit code.`;
    return undefined;
  })();

  const onVerify = async () => {
    setCodeTouched(true);
    setErr(undefined);

    if (!code) {
      setErr('OTP is required.');
      return;
    }

    if (code.length !== otpLength) {
      setErr(`Please enter ${otpLength} digit code.`);
      return;
    }

    try {
      const payload = {
        identifier: destination,
        code,
        ...(otpSessionId ? { otpSessionId } : {}),
      };
      const response =
        flow === 'signup'
          ? await verifySignupOtp(payload).unwrap()
          : await verifyLoginOtp(payload).unwrap();

      await setTokens(response.accessToken, response.refreshToken);
      dispatch(
        authActions.signedIn({
          accessToken: response.accessToken,
          refreshToken: response.refreshToken,
          user: response.user,
        }),
      );

      if (flow === 'login') {
        const linked = await triggerLinkedDevicesSummary().unwrap();
        const total = linked?.data?.summary?.total ?? 0;

        if (total <= 0) {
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
      }

      navigation.reset({
        index: 0,
        routes: [{ name: flow === 'signup' ? 'AccountVerified' : 'MainTabs' }],
      });
    } catch (error: any) {
      setErr(error?.data?.message || 'Invalid OTP');
    }
  };

  const onResend = async () => {
    try {
      const response = await resendOtp({
        identifier: destination,
        purpose: flow === 'signup' ? 'register' : 'login',
      }).unwrap();
      setOtpSessionId(response.otpSessionId);
      setSecondsLeft(30);
      setCode('');
      setErr(undefined);
    } catch (error: any) {
      setErr(error?.data?.message || 'Could not resend OTP');
    }
  };

  return (
    <ResponsiveScrollScreen
      backgroundColor="#FFFFFF"
      keyboardAware
      contentContainerStyle={styles.scrollContent}
    >
      <View style={styles.topBar}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeftSvg width={22} height={22} />
        </Pressable>
      </View>

      <View
        style={[
          styles.container,
          {
            paddingHorizontal: Math.max(24, width * (isLandscape ? 0.16 : 0.1)),
            paddingTop: isLandscape ? 24 : 60,
          },
        ]}
      >
        <Text style={styles.title}>
          {isSignupFlow ? 'Verify Your Account' : 'Verify Code'}
        </Text>

        <Text style={styles.subtitle}>
          Enter the code we just sent to{'\n'}
          <Text style={styles.phoneText}>{maskDestination(destination)}</Text>
        </Text>

        <View style={styles.otpWrap}>
          <OtpInput
            length={otpLength}
            value={code}
            onChange={value => {
              setCode(value);
              setCodeTouched(true);
              setErr(undefined);
            }}
            errorText={otpErrorText}
            activeColor="#2362EB"
          />
        </View>

        <Pressable
          onPress={onVerify}
          disabled={!canSubmit}
          style={[
            styles.primaryBtn,
            { width: Math.min(Math.max(width * 0.62, 220), 320) },
            !canSubmit && styles.primaryBtnDisabled,
          ]}
        >
          <Text style={styles.primaryBtnText}>
            {verifying ? 'Please wait...' : 'Verify Code'}
          </Text>
        </Pressable>

        <View style={styles.resendRow}>
          <Text style={styles.resendLabel}>Did not get OTP? </Text>
          {secondsLeft === 0 ? (
            <Pressable onPress={onResend}>
              <Text style={styles.resendLink}>
                {resendLoading ? 'Sending...' : 'Resend code'}
              </Text>
            </Pressable>
          ) : (
            <Text style={styles.resendTimer}>Resend in {secondsLeft}s</Text>
          )}
        </View>
      </View>
    </ResponsiveScrollScreen>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 32,
  },
  topBar: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    lineHeight: 30,
    textAlign: 'center',
    fontWeight: '600',
    color: '#111827',
  },
  subtitle: {
    marginTop: 11,
    fontSize: 16,
    lineHeight: 26,
    fontWeight: '400',
    textAlign: 'center',
    color: '#333333',
  },
  phoneText: {
    color: '#333333',
    fontWeight: '500',
  },
  otpWrap: {
    width: '100%',
    marginTop: 38,
    marginBottom: 41,
  },
  primaryBtn: {
    height: 44,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#2362EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnDisabled: {
    backgroundColor: '#81A5F3',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: -0.5,
    fontWeight: '500',
  },
  resendRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  resendLabel: {
    fontSize: 14,
    color: '#1F1F1F',
  },
  resendLink: {
    fontSize: 14,
    color: '#2362EB',
    fontWeight: '600',
  },
  resendTimer: {
    fontSize: 14,
    color: '#9CA3AF',
  },
});

import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ImageBackground,
  ScrollView,
  useWindowDimensions
} from 'react-native';

import { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { RootStackParamList } from '../../../navigation/RootNavigator';
import { useRequestOtpMutation } from '../../../services/api/authApi';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const PHONE_REGEX = /^\+91[6-9]\d{9}$/;

export default function Login({ navigation }: Props) {
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;

  const [value, setValue] = useState('');
  const [error, setError] = useState<string | undefined>(undefined);

  const [requestOtp, { isLoading }] = useRequestOtpMutation();

  const trimmedValue = useMemo(() => value.trim(), [value]);

  const isEmail = useMemo(() => EMAIL_REGEX.test(trimmedValue), [trimmedValue]);
  const isPhone = useMemo(() => PHONE_REGEX.test(trimmedValue), [trimmedValue]);

  const isValid = isEmail || isPhone;

  const validationMessage = useMemo(() => {

    if (!trimmedValue) return '';

    if (trimmedValue.includes('@')) {
      return isEmail ? '' : 'Please enter a valid email address.';
    }

    if (trimmedValue.startsWith('+91') || trimmedValue.startsWith('+')) {
      return isPhone ? '' : 'Phone number must have 10 digits.';
    }

    return 'Enter a valid email or phone number';

  }, [trimmedValue, isEmail, isPhone]);

  const onChangeValue = (text: string) => {

    setError(undefined);

    let next = text.replace(/\s/g, '');

    const looksLikePhone = next.startsWith('+') || /^\d+$/.test(next);

    if (looksLikePhone) {

      next = next.replace(/[^+\d]/g, '');

      if (next.includes('+')) {
        next = '+' + next.replace(/\+/g, '').replace(/^\+/, '');
      }

      if (/^\d/.test(next)) {
        next = `+91${next}`;
      }

      next = next.slice(0, 13);
    }

    setValue(next);

  };

  const onSend = async () => {

    setError(undefined);

    if (!trimmedValue) {
      setError('Please enter email or phone number.');
      return;
    }

    if (!isValid || isLoading) {

      setError(
        trimmedValue.includes('@')
          ? 'Please enter a valid email address.'
          : 'Phone number must have 10 digits.',
      );

      return;
    }

    try {

      const response = await requestOtp({ identifier: trimmedValue }).unwrap();

      if (!response?.ok) {
        setError('Could not send verification code. Please try again.');
        return;
      }

      navigation.navigate('Otp', {
        destination: trimmedValue,
        via: isEmail ? 'email' : 'phone',
        flow: 'login',
        otpSessionId: response.otpSessionId,
      });

    } catch (err: any) {

      const apiMessage =
        err?.data?.message ||
        err?.error ||
        'Something went wrong. Please try again.';

      setError(apiMessage);

    }

  };

  return (

    <SafeAreaView style={styles.safe}>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >

        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
        >

          <ImageBackground
            source={require('../../../assets/images/auth/bg.png')}
            style={[
              styles.header,
              {
                height: Math.max(isLandscape ? 150 : height * 0.33, 150),
                paddingHorizontal: width * 0.05,
                paddingTop: Platform.OS === 'ios'
                  ? (isLandscape ? 44 : height * 0.12)
                  : (isLandscape ? 52 : height * 0.15),
              },
            ]}
          >

            <Text style={styles.hello}>Hello!</Text>

            <Text style={styles.subHello}>
              Securely log in with your email{'\n'}or mobile number
            </Text>

          </ImageBackground>

          <View style={[styles.card, { paddingHorizontal: width * 0.05 }]}>

            <Text style={styles.cardTitle}>Sign In</Text>

            <Text style={styles.label}>Login</Text>

            <TextInput
              value={value}
              onChangeText={onChangeValue}
              placeholder="Enter email or phone number"
              placeholderTextColor="#666666"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              style={[styles.input,{color:'#000'}]}
            />

            <Text style={styles.hint}>
              We'll send you a verification code
            </Text>

            {!!validationMessage && !error && (
              <Text style={styles.errorText}>{validationMessage}</Text>
            )}

            {!!error && (
              <Text style={styles.errorText}>{error}</Text>
            )}

            <Pressable
              onPress={onSend}
              disabled={!isValid || isLoading}
              style={({ pressed }) => [
                styles.primaryBtn,
                (!isValid || isLoading) && styles.primaryBtnDisabled,
                pressed && isValid && !isLoading && styles.primaryBtnPressed,
              ]}
            >
              <Text style={styles.primaryBtnText}>
                {isLoading ? 'Please wait...' : 'Send Verification Code'}
              </Text>
            </Pressable>

            <View style={styles.bottomRow}>
              <Text style={styles.bottomText}>
                Don’t have account?
              </Text>

              <Pressable onPress={() => navigation.replace('Signup')}>
                <Text style={styles.signupLink}> Sign up</Text>
              </Pressable>
            </View>

          </View>

        </ScrollView>

      </KeyboardAvoidingView>

    </SafeAreaView>

  );

}

const styles = StyleSheet.create({

  safe: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },

  header: {
    backgroundColor: '#0B4FB3',
    justifyContent: 'flex-start',
  },

  hello: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '600',
    marginBottom: 14,
  },

  subHello: {
    color: '#FFFFFF',
    fontSize: 16,
    lineHeight: 24,
  },

  card: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    marginTop: -30,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    paddingTop: 40,
    paddingBottom: 40,
  },

  cardTitle: {
    fontSize: 24,
    fontWeight: '500',
    marginBottom: 32,
  },

  label: {
    fontSize: 16,
    marginBottom: 8,
    fontWeight: '500',
  },

  input: {
    height: 48,
    width: '100%',
    borderRadius: 8,
    borderWidth: 1,
    color:'#000',
    borderColor: '#E6E6E6',
    paddingHorizontal: 16,
    fontSize: 16,
    backgroundColor: '#FFFFFF',
  }, 
  hint: {
    fontSize: 14,
    color: '#666666',
    marginTop: 8,
  },

  errorText: {
    marginTop: 5,
    color: '#EA8080',
    fontSize: 12,
    fontWeight: '600',
  },

  primaryBtn: {
    marginTop: 40,
    height: 50,
    width: '100%',
    borderRadius: 8,
    backgroundColor: '#2362EB',
    alignItems: 'center',
    justifyContent: 'center',
  },

  primaryBtnDisabled: {
    backgroundColor: '#81A5F3',
  },

  primaryBtnPressed: {
    opacity: 0.9,
  },

  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '500',
  },

  bottomRow: {
    marginTop: 60,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },

  bottomText: {
    color: '#6B7280',
    fontSize: 16,
  },

  signupLink: {
    color: '#1146BB',
    fontSize: 16,
    fontWeight: '500',
  },

});

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Image,
  useWindowDimensions,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../../navigation/RootNavigator';
import ResponsiveScrollScreen from '../../../components/layout/ResponsiveScrollScreen';

type Props = NativeStackScreenProps<RootStackParamList, 'AccountVerified'>;

export default function AccountVerified({ navigation }: Props) {
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;

  const nextStep = () => {
    navigation.reset({
      index: 0,
      routes: [
        {
          name: 'DeviceSetup',
          params: { type: 'device', from: 'setup', hideBackButton: true },
        },
      ],
    });
  };

  return (
    <ResponsiveScrollScreen backgroundColor="#F3F4F6">
      <View style={styles.container}>
        {/* Success Icon */}
        <View style={styles.outerRing}>
          <View>
            <Image
              source={require('../../../assets/images/auth/verified.png')}
              style={styles.icon}
              resizeMode="contain"
            />
          </View>
        </View>

        <Text style={styles.title}>Account Verified!</Text>

        <Text style={styles.subtitle}>
          Your account has been successfully verified.
        </Text>

        <Pressable
          style={[
            styles.primaryBtn,
            {
              width: Math.min(Math.max(width * 0.72, 220), 308),
              marginTop: isLandscape ? 12 : 0,
            },
          ]}
          onPress={nextStep}
        >
          <Text style={styles.primaryBtnText}>Continue</Text>
        </Pressable>
      </View>
    </ResponsiveScrollScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 72,
    paddingBottom: 48,
  },

  outerRing: {
    width: 103,
    height: 103,
    borderRadius: 999,
    backgroundColor: '#E6F6EC',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
  },
  icon: {
    width: 103,
    height: 103,
  },
  // innerCircle: {
  //   width: 70,
  //   height: 70,
  //   borderRadius: 999,
  //   backgroundColor: '#22C55E',
  //   alignItems: 'center',
  //   justifyContent: 'center',
  // },

  check: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '900',
  },

  title: {
    fontSize: 24,
    lineHeight: 36,
    fontWeight: '600',
    color: '#000000',
    marginBottom: 8,
  },

  subtitle: {
    fontSize: 16,
    lineHeight: 24,
    paddingHorizontal: 20,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 40,
  },

  primaryBtn: {
    height: 44,
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#2362EB',
    alignItems: 'center',
    justifyContent: 'center',
  },

  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: -0.5,
    fontWeight: '500',
  },
});

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { RootStackParamList } from '../../../navigation/RootNavigator';
import { onboardingData } from './onboardingData';
import { setOnboardingCompleted } from '../../../services/storage/tokenStorage';
import ResponsiveScrollScreen from '../../../components/layout/ResponsiveScrollScreen';

type Props = NativeStackScreenProps<RootStackParamList, 'Onboarding'>;

export default function Onboarding({ navigation }: Props) {
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;

  const [index, setIndex] = useState(0);

  const slide = onboardingData[index];
  const isLast = index === onboardingData.length - 1;

  const goNext = () => {
    if (!isLast) {
      setIndex(prev => prev + 1);
    }
  };

  const skip = async () => {
    await setOnboardingCompleted(true);
    navigation.replace('Signup');
  };

  const goLogin = async () => {
    await setOnboardingCompleted(true);
    navigation.replace('Login');
  };

  const goSignup = async () => {
    await setOnboardingCompleted(true);
    navigation.replace('Signup');
  };

  return (
    <ResponsiveScrollScreen backgroundColor="#FFFFFF">
      <View style={styles.container}>

        {/* Logo */}
        <View style={styles.logoRow}>
          <Image
            style={styles.logoIcon}
            source={require('../../../assets/images/logo2.png')}
            resizeMode="contain"
          />
        </View>

        {/* Hero Image */}
        <View style={styles.heroWrap}>
          <Image
            source={slide.image}
            style={[
              styles.hero,
              {
                width: isLandscape ? width * 0.42 : width * 0.8,
                height: isLandscape ? width * 0.32 : width * 0.8,
              },
            ]}
            resizeMode="contain"
          />
        </View>

        {/* Dots */}
        <View style={styles.dotsRow}>
          {onboardingData.map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                i === index && styles.dotActive,
              ]}
            />
          ))}
        </View>

        {/* Title */}
        <Text style={styles.title}>{slide.title}</Text>

        {/* Description */}
        <Text style={styles.subtitle}>{slide.description}</Text>

        {/* Buttons */}
        <View style={styles.btnArea}>

          {!isLast ? (
            <>
              <Pressable style={styles.primaryBtn} onPress={goNext}>
                <Text style={styles.primaryBtnText}>Next</Text>
              </Pressable>

              <Pressable style={styles.secondaryBtn} onPress={skip}>
                <Text style={styles.secondaryBtnText}>Skip</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Pressable style={styles.primaryBtn} onPress={goLogin}>
                <Text style={styles.primaryBtnText}>Log In</Text>
              </Pressable>

              <Pressable style={styles.secondaryBtn} onPress={goSignup}>
                <Text style={styles.secondaryBtnText}>Sign Up</Text>
              </Pressable>
            </>
          )}

        </View>

      </View>
    </ResponsiveScrollScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: '5%',
    paddingTop: 32,
    paddingBottom: 40,
  },

  logoRow: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  logoIcon: {
    width: 140,
    height: 40,
  },

  heroWrap: {
    alignItems: 'center',
    marginTop: 20,
  },

  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginTop: 28,
  },

  dot: {
    width: 12,
    height: 3,
    borderRadius: 999,
    backgroundColor: '#B3B3B3',
  },

  dotActive: {
    backgroundColor: '#2362Eb',
  },

  title: {
    textAlign: 'center',
    marginTop: 18,
    fontSize: 24,
    fontWeight: '700',
    color: '#111111',
  },

  subtitle: {
    textAlign: 'center',
    marginTop: 8,
    fontSize: 16,
    lineHeight: 24,
    color: '#4B5563',
    paddingHorizontal: 20,
  },

  btnArea: {
    marginTop: 24,
    paddingBottom: 40,
    gap: 12,
  },

  primaryBtn: {
    height: 48,
    width: '100%',
    borderRadius: 8,
    backgroundColor: '#2362Eb',
    alignItems: 'center',
    justifyContent: 'center',
  },

  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },

  secondaryBtn: {
    height: 48,
    width: '100%',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#B3B3B3',
    alignItems: 'center',
    justifyContent: 'center',
  },

  secondaryBtnText: {
    color: '#111827',
    fontSize: 16,
    fontWeight: '700',
  },

});

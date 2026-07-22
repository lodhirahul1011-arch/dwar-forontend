import React from 'react';
import { Camera } from 'react-native-vision-camera';
import {
  Alert,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../../navigation/RootNavigator';
import AppButton from '../../../components/ui/AppButton';
import ResponsiveScrollScreen from '../../../components/layout/ResponsiveScrollScreen';
import ArrowSvg from '../../../assets/icons/common/arrow-left-black.svg';

type Props = NativeStackScreenProps<RootStackParamList, 'DeviceSetup'>;

export default function DeviceSetup({ navigation, route }: Props) {
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const { type, from, hideBackButton = false } = route.params;

  const isBox = type === 'box';
  const title = isBox ? 'Connect Dvaari Box' : 'Connect Your Device';
  const subtitle = isBox
    ? 'Scan the QR code displayed on your\nDvaari box to complete the setup'
    : 'Scan the QR code displayed on your\nDvaari tablet to connect your mobile\napp';

  const steps = isBox
    ? [
        'Locate the QR code on your Dvaari box',
        'Point your camera at the QR code on the box',
        'Wait for the connection to establish',
      ]
    : [
        'Open the camera or QR scanner on your phone',
        'Point your camera at the QR code on the tablet',
        'Wait for the connection to establish',
      ];

  const buttonText = isBox ? 'Link Box' : 'Link Device';

  const handleBack = () => {
    if (hideBackButton) {
      return;
    }

    if (from === 'settings') {
      if (navigation.canGoBack()) {
        navigation.goBack();
      }
      return;
    }

    if (navigation.canGoBack()) {
      navigation.goBack();
    }
  };

  const handlePress = async () => {
    try {
      let status = await Camera.getCameraPermissionStatus();

      if (status !== 'granted') {
        status = await Camera.requestCameraPermission();
      }

      if (status === 'granted') {
        navigation.navigate('QrScanner', {
          type,
          from,
        });
        return;
      }

      Alert.alert(
        'Camera Permission Required',
        'Please enable camera permission from app settings to scan the QR code.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Go to App Settings',
            onPress: () => Linking.openSettings(),
          },
        ],
      );
    } catch (error) {
      console.log('Camera permission error:', error);
    }
  };

  return (
    <ResponsiveScrollScreen backgroundColor="#FFFFFF">
      <View style={styles.container}>
        <View style={styles.topBar}>
          {!hideBackButton ? (
            <Pressable onPress={handleBack} hitSlop={10} style={styles.backButton}>
              <ArrowSvg width={22} height={22} />
            </Pressable>
          ) : null}
        </View>

        <Image
          source={require('../../../assets/images/auth/DeSet.png')}
          style={[
            styles.image,
            {
              width: isLandscape ? 160 : 200,
              height: isLandscape ? 110 : 140,
              marginBottom: isLandscape ? 18 : 27,
            },
          ]}
          resizeMode="contain"
        />

        <Text style={[styles.title, isLandscape && styles.titleCompact]}>{title}</Text>

        <Text style={[styles.subtitle, isLandscape && styles.subtitleCompact]}>{subtitle}</Text>

        <View style={styles.steps}>
          {steps.map((step, index) => (
            <View key={index} style={styles.stepRow}>
              <View style={styles.stepCircle}>
                <Text style={styles.stepNumber}>{index + 1}</Text>
              </View>
              <Text style={styles.stepText}>{step}</Text>
            </View>
          ))}
        </View>

        <AppButton title={buttonText} onPress={handlePress} />

        {isBox && from === 'setup' ? (
          <AppButton
            style={styles.skip}
            title="Skip"
            variant="outline"
            onPress={() => navigation.replace('Permissions')}
          />
        ) : null}
      </View>
    </ResponsiveScrollScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingHorizontal: 28,
    paddingTop: 70,
    paddingBottom: 32,
  },
  topBar: {
    position: 'absolute',
    top: 40,
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    zIndex: 2,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: 200,
    height: 140,
    marginBottom: 27,
  },
  title: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '600',
    color: '#111111',
    marginBottom: 17,
    textAlign: 'center',
  },
  titleCompact: {
    fontSize: 26,
    lineHeight: 32,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    color: '#666666',
    lineHeight: 24,
    marginBottom: 48,
  },
  subtitleCompact: {
    marginBottom: 28,
  },
  steps: {
    width: '100%',
    gap: 18,
    marginBottom: 40,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 20,
  },
  stepCircle: {
    width: 32,
    height: 32,
    borderRadius: 32,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumber: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '500',
  },
  stepText: {
    flex: 1,
    fontSize: 16,
    color: '#333333',
    lineHeight: 24,
  },
  skip: {
    marginTop: 20,
  },
});

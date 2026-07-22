import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  useWindowDimensions,
  Vibration,
} from 'react-native';

import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  useCodeScanner,
} from 'react-native-vision-camera';
import Svg, { Path } from 'react-native-svg';

import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../../navigation/RootNavigator';
import { useAppDispatch } from '../../../store/hooks';
import { authApi, useLinkDeviceMutation } from '../../../services/api/authApi';
import { useClaimDevicePairingMutation } from '../../../services/api/deviceSetupApi';
import { getAccessToken } from '../../../services/storage/tokenStorage';
import ScanAreaSvg from '../../../assets/icons/link-device/scan-area.svg';
import ScanedSvg from '../../../assets/icons/link-device/scaned.svg';
import FlashSvg from '../../../assets/icons/link-device/flash.svg';

type Props = NativeStackScreenProps<RootStackParamList, 'QrScanner'>;

function getApiErrorMessage(error: unknown) {
  const data = (error as { data?: { error?: string; message?: string } })?.data;
  return data?.error || data?.message || 'Could not link the device. Please try again.';
}

function completeDemoFlow(handleNavigation: () => void) {
  Vibration.vibrate(150);

  setTimeout(() => {
    handleNavigation();
  }, 1200);
}

type ParsedQrPayload = {
  qrToken: string;
  apiBaseUrl?: string;
  type?: string;
};

function normalizeBaseUrl(value?: string) {
  return String(value || '').trim().replace(/\/+$/, '');
}

function parseQrPayload(value: string): ParsedQrPayload {
  const trimmedValue = String(value || '').trim();

  if (!trimmedValue) {
    throw new Error('Scanned QR code is empty.');
  }

  try {
    const parsed = JSON.parse(trimmedValue) as ParsedQrPayload;
    if (parsed && typeof parsed.qrToken === 'string' && parsed.qrToken.trim()) {
      return {
        qrToken: parsed.qrToken.trim(),
        apiBaseUrl: normalizeBaseUrl(parsed.apiBaseUrl),
        type: parsed.type,
      };
    }
  } catch {
    // Backward compatibility for older QR codes that only contain the token.
  }

  return { qrToken: trimmedValue };
}

function HeaderBackIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 12H20"
        stroke="#FFFFFF"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M9 7C9 7 4 10.6824 4 12C4 13.3176 9 17 9 17"
        stroke="#FFFFFF"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function HeaderCloseIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 16 16" fill="none">
      <Path
        d="M15 1L1 15M1 1L15 15"
        stroke="#FFFFFF"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function isTabletPairingQr(payload: ParsedQrPayload) {
  return payload.type === 'tablet_pairing' || Boolean(payload.apiBaseUrl);
}

async function claimTabletPairingDirect(
  qrToken: string,
  apiBaseUrl: string,
  displayName?: string,
) {
  const accessToken = await getAccessToken();
  const response = await fetch(`${apiBaseUrl}/api/v1/tablet/pairing/claim`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify({
      qrToken,
      ...(displayName ? { displayName } : {}),
    }),
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok || !payload?.ok) {
    throw {
      data: {
        error:
          payload?.error ||
          payload?.message ||
          `Could not link the device using ${apiBaseUrl}.`,
      },
    };
  }

  return payload;
}

export default function QrScannerScreen({ navigation, route }: Props) {
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const frameSize = Math.min((isLandscape ? height : width) * 0.72, isLandscape ? 248 : 284);
  const { type = 'device', from = 'setup' } = route.params || {};

  const device = useCameraDevice('back');
  const { hasPermission, requestPermission } = useCameraPermission();
  const dispatch = useAppDispatch();

  const [state, setState] = useState<
    'scanning' | 'processing' | 'success' | 'error'
  >('scanning');
  const [scanned, setScanned] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const [linkDevice] = useLinkDeviceMutation();
  const [claimDevicePairing] = useClaimDevicePairingMutation();

  useEffect(() => {
    requestPermission();
  }, [requestPermission]);

  const handleNavigation = () => {
    if (from === 'setup') {
      if (type === 'device') {
        navigation.reset({
          index: 0,
          routes: [
            {
              name: 'DeviceSetup',
              params: { type: 'box', from: 'setup', hideBackButton: true },
            },
          ],
        });
        return;
      }

      if (type === 'box') {
        navigation.reset({
          index: 0,
          routes: [{ name: 'Permissions' }],
        });
      }
    }

    if (from === 'settings') {
      if (navigation.canGoBack()) {
        navigation.goBack();
      }
      setTimeout(() => {
        if (navigation.canGoBack()) {
          navigation.goBack();
        }
      }, 0);
    }
  };

  const resetScanner = () => {
    setScanned(false);
    setState('scanning');
    setErrorMessage('');
  };

  const onQrDetected = async (value: string) => {
    if (scanned) return;

    setScanned(true);
    setState('processing');
    setErrorMessage('');

    try {
      const qrPayload = parseQrPayload(value);

      if (type === 'device') {
        if (qrPayload.apiBaseUrl) {
          await claimTabletPairingDirect(qrPayload.qrToken, qrPayload.apiBaseUrl);
        } else {
          await claimDevicePairing({ qrToken: qrPayload.qrToken }).unwrap();
        }
      } else {
        if (isTabletPairingQr(qrPayload)) {
          throw {
            data: {
              error: 'This QR belongs to a Dvaari device. Please scan a Dvaari box QR code.',
            },
          };
        }

        await linkDevice({ qrToken: qrPayload.qrToken }).unwrap();
      }

      dispatch(authApi.util.invalidateTags(['Devices']));
      setState('success');
      completeDemoFlow(handleNavigation);
    } catch (error) {
      const message = getApiErrorMessage(error);
      setErrorMessage(message);

      setState('error');
      setScanned(false);
    }
  };

  const codeScanner = useCodeScanner({
    codeTypes: ['qr'],
    onCodeScanned: codes => {
      if (!codes.length || scanned) return;

      const value = codes[0].value;
      if (value) {
        onQrDetected(value);
      }
    },
  });

  if (!device || !hasPermission) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator color="#fff" />
      </View>
    );
  }

  const title =
    state === 'success'
      ? `${type === 'device' ? 'Device' : 'Box'} Linked!`
      : state === 'error'
        ? 'Linking failed'
        : 'Scan QR Code';

  const subtitle =
    state === 'success'
      ? type === 'device'
        ? 'Successfully connected your Dvaari device'
        : 'Successfully connected to your device'
      : state === 'error'
        ? errorMessage
        : `Point your camera at the QR code on your Dvaari ${type}`;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.container}>
        <Camera
          style={StyleSheet.absoluteFill}
          device={device}
          isActive={state === 'scanning'}
          torch={torchOn ? 'on' : 'off'}
          codeScanner={codeScanner}
        />

        <View style={styles.topBar}>
          <Pressable style={styles.topAction} onPress={() => navigation.goBack()}>
            <HeaderBackIcon />
          </Pressable>

          <Pressable style={styles.topAction} onPress={() => navigation.goBack()}>
            <HeaderCloseIcon />
          </Pressable>
        </View>

        <View style={styles.centerArea}>
          <View
            style={[styles.scanFrame, { width: frameSize, height: frameSize }]}
          >
            {state === 'success' ? (
              <ScanedSvg width={frameSize} height={frameSize} />
            ) : (
              <ScanAreaSvg width={frameSize} height={frameSize} />
            )}
          </View>

          {state === 'processing' && (
            <View style={styles.processingOverlay}>
              <ActivityIndicator size="large" color="#fff" />
            </View>
          )}
        </View>

        <View style={[styles.bottom, isLandscape && styles.bottomLandscape]}>
          <Text style={state === 'success' ? styles.successTitle : styles.title}>
            {title}
          </Text>

          <Text
            style={
              state === 'success' ? styles.successSubtitle : styles.subtitle
            }
          >
            {subtitle}
          </Text>

          {state === 'scanning' && (
            <Pressable
              style={[styles.flashBtn, torchOn && styles.flashBtnActive]}
              onPress={() => {
                if (device?.hasTorch) {
                  setTorchOn(current => !current);
                }
              }}
            >
              <FlashSvg width={16} height={16} />
              <Text style={styles.flashText}>{torchOn ? 'Flash on' : 'Tap for flash'}</Text>
            </Pressable>
          )}

          {state === 'error' && (
            <Pressable style={styles.retryActionBtn} onPress={resetScanner}>
              <Text style={styles.retryActionText}>Try again</Text>
            </Pressable>
          )}

          <View style={styles.tipBox}>
            <Text style={styles.tipText}>Make sure the QR code is clearly visible and well-lit</Text>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#000',
  },

  container: {
    flex: 1,
    backgroundColor: '#06090E',
  },

  loader: {
    flex: 1,
    backgroundColor: '#06090E',
    justifyContent: 'center',
    alignItems: 'center',
  },

  topBar: {
    position: 'absolute',
    top: 14,
    left: 18,
    right: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
    zIndex: 10,
  },

  topAction: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(17, 24, 39, 0.75)',
  },
  centerArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 56,
  },

  scanFrame: {
    justifyContent: 'center',
    alignItems: 'center',
  },

  processingOverlay: {
    position: 'absolute',
    width: 118,
    height: 118,
    borderRadius: 59,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  bottom: {
    paddingBottom: 34,
    paddingHorizontal: 20,
  },

  bottomLandscape: {
    paddingBottom: 18,
  },

  title: {
    color: '#fff',
    fontSize: 18,
    textAlign: 'center',
    fontWeight: '700',
  },

  subtitle: {
    paddingHorizontal: 36,
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.78)',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },

  flashBtn: {
    alignSelf: 'center',
    marginTop: 14,
    minWidth: 144,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
  },

  flashText: {
    color: '#fff',
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '500',
    marginLeft: 8,
  },

  flashBtnActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },

  retryActionBtn: {
    alignSelf: 'center',
    marginTop: 16,
    backgroundColor: '#2563EB',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 999,
  },

  retryActionText: {
    color: '#fff',
    fontWeight: '700',
    textAlign: 'center',
  },

  tipBox: {
    marginTop: 16,
    marginHorizontal: 14,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },

  tipText: {
    color: 'rgba(255, 255, 255, 0.88)',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
  },

  successTitle: {
    color: '#22C55E',
    fontSize: 22,
    textAlign: 'center',
    fontWeight: '600',
  },

  successSubtitle: {
    fontSize: 14,
    color: '#E5E7EB',
    textAlign: 'center',
    marginTop: 8,
  },
});

import React, { useMemo, useState } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Image,
  Platform,
  Alert,
} from 'react-native';
// import Slider from '@react-native-community/slider';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { launchImageLibrary } from 'react-native-image-picker';
import {
  check,
  openSettings,
  PERMISSIONS,
  request,
  RESULTS,
} from 'react-native-permissions';

import type { RootStackParamList } from '../../../navigation/RootNavigator';
import BlueHeader from '../../../components/layout/BlueHeader';
import ConnectAccountModal from '../../../components/modals/ConnectAccountModal';
import VerifyCodeModal from '../../../components/modals/VerifyCodeModal';
import EcommerceConnectCard from '../../../components/cards/EcommerceConnectCard';

type Props = NativeStackScreenProps<RootStackParamList, 'DeviceManagement'>;

type WallpaperItem = {
  id: string;
  title: string;
  image?: any;
  imageUri?: string;
  isCustom?: boolean;
};

type AppId = 'amazon' | 'flipkart';

type AppConnectItem = {
  id: AppId;
  title: string;
  subtitle: string;
  icon: any;
  connected: boolean;
};

function getGalleryPermission() {
  if (Platform.OS === 'ios') return PERMISSIONS.IOS.PHOTO_LIBRARY;

  return Platform.Version >= 33
    ? PERMISSIONS.ANDROID.READ_MEDIA_IMAGES
    : PERMISSIONS.ANDROID.READ_EXTERNAL_STORAGE;
}

async function ensureGalleryPermission() {
  const permission = getGalleryPermission();
  const current = await check(permission as any);

  if (current === RESULTS.GRANTED) return true;

  if (current === RESULTS.BLOCKED) {
    await openSettings();
    return false;
  }

  const next = await request(permission as any);
  return next === RESULTS.GRANTED;
}

export default function DeviceManagement({ navigation }: Props) {
  const baseWallpapers = useMemo<WallpaperItem[]>(
    () => [
      {
        id: 'gradient-blue',
        title: 'Gradient Blue',
        image: require('../../../assets/images/device-management/1.jpg'),
      },
      {
        id: 'mountain-view',
        title: 'Mountain View',
        image: require('../../../assets/images/device-management/3.jpg'),
      },
      {
        id: 'abstract-art',
        title: 'Abstract Art',
        image: require('../../../assets/images/device-management/4.jpg'),
      },
      {
        id: 'sunset-sky',
        title: 'Sunset Sky',
        image: require('../../../assets/images/device-management/5.jpg'),
      },
      {
        id: 'ocean-wave',
        title: 'Ocean Wave',
        image: require('../../../assets/images/device-management/6.jpg'),
      },
      {
        id: 'forest-green',
        title: 'Forest Green',
        image: require('../../../assets/images/device-management/7.jpg'),
      },
    ],
    [],
  );

  const [selectedWallpaperId, setSelectedWallpaperId] = useState('gradient-blue');
  const [uploadedImageUri, setUploadedImageUri] = useState('');
  const [fontSize] = useState(16);
  const [fontColorHex] = useState('#000000');

  const [apps, setApps] = useState<AppConnectItem[]>([
    {
      id: 'amazon',
      title: 'Amazon',
      subtitle: 'Not connected',
      icon: require('../../../assets/icons/common/amazon.png'),
      connected: false,
    },
    {
      id: 'flipkart',
      title: 'Flipkart',
      subtitle: 'Not connected',
      icon: require('../../../assets/icons/common/flipkart.png'),
      connected: false,
    },
  ]);

  const [connectModalVisible, setConnectModalVisible] = useState(false);
  const [verifyModalVisible, setVerifyModalVisible] = useState(false);
  const [selectedAppId, setSelectedAppId] = useState<AppId | null>(null);
  const [connectIdentifier, setConnectIdentifier] = useState('');
  const [sendingCode, setSendingCode] = useState(false);
  const [verifyingCode, setVerifyingCode] = useState(false);

  const wallpapers = useMemo(() => {
    const list = [...baseWallpapers];

    if (uploadedImageUri) {
      list[list.length - 1] = {
        id: 'custom-wallpaper',
        title: 'Custom Image',
        imageUri: uploadedImageUri,
        isCustom: true,
      };
    }

    return list;
  }, [baseWallpapers, uploadedImageUri]);

  const selectedApp = apps.find(app => app.id === selectedAppId);

  const onSelectWallpaper = (id: string) => {
    setSelectedWallpaperId(id);
  };

  const onUploadFromGallery = async () => {
    const granted = await ensureGalleryPermission();

    if (!granted) {
      Alert.alert(
        'Permission required',
        'Gallery permission is needed to upload wallpaper images.',
      );
      return;
    }

    const result = await launchImageLibrary({
      mediaType: 'photo',
      selectionLimit: 1,
      quality: 0.9,
    });

    if (result.didCancel) return;

    if (result.errorCode) {
      Alert.alert('Error', result.errorMessage || 'Could not open gallery.');
      return;
    }

    const asset = result.assets?.[0];
    if (asset?.uri) {
      setUploadedImageUri(asset.uri);
      setSelectedWallpaperId('custom-wallpaper');
    }
  };

  const openConnectFlow = (appId: AppId) => {
    setSelectedAppId(appId);
    setConnectIdentifier('');
    setConnectModalVisible(true);
  };

  const handleSendCode = async (identifier: string) => {
    try {
      setSendingCode(true);

      // future:
      // await sendAppConnectOtp({ app: selectedAppId, identifier })
      await new Promise(resolve => setTimeout(resolve, 500));

      setConnectIdentifier(identifier);
      setConnectModalVisible(false);
      setVerifyModalVisible(true);
    } finally {
      setSendingCode(false);
    }
  };

  const handleVerifyCode = async (code: string) => {
    try {
      setVerifyingCode(true);

      // future:
      // await verifyAppConnectOtp({ app: selectedAppId, identifier: connectIdentifier, code })
      await new Promise(resolve => setTimeout(resolve, 600));

      if (selectedAppId) {
        setApps(prev =>
          prev.map(app =>
            app.id === selectedAppId
              ? {
                  ...app,
                  connected: true,
                  subtitle: 'Connected',
                }
              : app,
          ),
        );
      }

      setVerifyModalVisible(false);
      setSelectedAppId(null);
      setConnectIdentifier('');
    } finally {
      setVerifyingCode(false);
    }
  };

  const handleResendCode = async () => {
    // future resend call
    await new Promise(resolve => setTimeout(resolve, 300));
  };

  return (
    <SafeAreaView style={styles.safe}>
      <BlueHeader
        title="Device Managment"
        onBackPress={() => navigation.goBack()}
        compact
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.sectionTitle}>Wallpaper Customize</Text>

        <View style={styles.wallpaperGrid}>
          {wallpapers.map(item => {
            const selected = item.id === selectedWallpaperId;

            return (
              <Pressable
                key={item.id}
                style={[styles.wallpaperCard, selected && styles.wallpaperCardSelected]}
                onPress={() => onSelectWallpaper(item.id)}
              >
                {item.imageUri ? (
                  <Image
                    source={{ uri: item.imageUri }}
                    style={styles.wallpaperImage}
                    resizeMode="cover"
                  />
                ) : (
                  <Image
                    source={item.image}
                    style={styles.wallpaperImage}
                    resizeMode="cover"
                  />
                )}

                <View style={styles.wallpaperOverlay}>
                  <Text style={styles.wallpaperLabel}>{item.title}</Text>
                </View>

                {selected && (
                  <View style={styles.selectedBadge}>
                    <Image
                      source={require('../../../assets/icons/common/check-circle.png')}
                      style={styles.selectedBadgeIcon}
                      resizeMode="contain"
                    />
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

        <View style={styles.uploadHeaderRow}>
          <View style={styles.uploadHeaderIconBox}>
            <Image
              source={require('../../../assets/icons/common/upload.png')}
              style={styles.uploadHeaderIcon}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.uploadHeaderText}>Upload from Gallery</Text>
        </View>

        <Pressable style={styles.uploadBox} onPress={onUploadFromGallery}>
          <View style={styles.uploadCircle}>
            <Image
              source={require('../../../assets/icons/common/upload.png')}
              style={styles.uploadCircleIcon}
              resizeMode="contain"
            />
          </View>

          <Text style={styles.uploadTitle}>
            {uploadedImageUri ? 'Image Selected' : 'Upload Images'}
          </Text>

          <Text style={styles.uploadSub}>
            {uploadedImageUri
              ? 'Wallpaper image selected from your gallery'
              : 'Tap to select images from your gallery'}
          </Text>
        </Pressable>

        <View style={styles.controlCard}>
          <Text style={styles.controlTitle}>Font Size: {fontSize}px</Text>
        </View>

        <View style={styles.controlCard}>
          <Text style={styles.controlTitle}>Font Color</Text>

          <View style={styles.fontColorRow}>
            <View
              style={[
                styles.colorPreviewBox,
                { backgroundColor: fontColorHex },
              ]}
            />

            <View style={styles.fontColorInfo}>
              <Text style={styles.selectedColorText}>
                Selected: {fontColorHex}
              </Text>
              <Text style={[styles.previewText, { color: fontColorHex }]}>
                Preview Text
              </Text>
            </View>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Connect E-commerce Apps</Text>

        <View style={styles.appsWrap}>
          {apps.map(app => (
            <EcommerceConnectCard
              key={app.id}
              title={app.title}
              subtitle={app.subtitle}
              icon={app.icon}
              connected={app.connected}
              onPress={() => openConnectFlow(app.id)}
            />
          ))}
        </View>

        <View style={{ height: 20 }} />
      </ScrollView>

      <ConnectAccountModal
        visible={connectModalVisible}
        appName={selectedApp?.title ?? 'App'}
        loading={sendingCode}
        onClose={() => {
          setConnectModalVisible(false);
          setSelectedAppId(null);
        }}
        onSendCode={handleSendCode}
      />

      <VerifyCodeModal
        visible={verifyModalVisible}
        destination={connectIdentifier}
        loading={verifyingCode}
        onClose={() => {
          setVerifyModalVisible(false);
          setSelectedAppId(null);
          setConnectIdentifier('');
        }}
        onVerify={handleVerifyCode}
        onResend={handleResendCode}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },

  content: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 24,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 14,
  },

  wallpaperGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
    marginBottom: 18,
  },

  wallpaperCard: {
    width: '49%',
    height: 112,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#E5E7EB',
  },

  wallpaperCardSelected: {
    borderColor: '#2362EB',
    borderWidth: 2,
  },

  wallpaperImage: {
    width: '100%',
    height: '100%',
  },

  wallpaperOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
    paddingBottom: 12,
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.12)',
  },

  wallpaperLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },

  selectedBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 26,
    height: 26,
  },

  selectedBadgeIcon: {
    width: '100%',
    height: '100%',
  },

  uploadHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },

  uploadHeaderIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  uploadHeaderIcon: {
    width: 20,
    height: 20,
  },

  uploadHeaderText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
  },

  uploadBox: {
    borderWidth: 2,
    borderColor: '#2362EB',
    borderRadius: 20,
    paddingVertical: 28,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    marginBottom: 18,
  },

  uploadCircle: {
    width: 58,
    height: 58,
    borderRadius: 999,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },

  uploadCircleIcon: {
    width: 24,
    height: 24,
  },

  uploadTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
  },

  uploadSub: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: '500',
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
  },

  controlCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 18,
    marginBottom: 18,
  },

  controlTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 14,
  },

  fontColorRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  colorPreviewBox: {
    width: 54,
    height: 54,
    borderRadius: 12,
    marginRight: 14,
  },

  fontColorInfo: {
    flex: 1,
  },

  selectedColorText: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },

  previewText: {
    marginTop: 8,
    fontSize: 18,
    fontWeight: '800',
  },

  appsWrap: {
    gap: 14,
  },
});
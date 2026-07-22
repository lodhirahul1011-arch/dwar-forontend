import React, { useEffect, useMemo, useState } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  Pressable,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Image,
  Modal,
  TouchableWithoutFeedback,
  ActivityIndicator,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Asset,
  ImageLibraryOptions,
  CameraOptions,
  launchCamera,
  launchImageLibrary,
} from 'react-native-image-picker';
import {
  check,
  openSettings,
  PERMISSIONS,
  request,
  RESULTS,
} from 'react-native-permissions';

import { API_BASE_URL } from '../../../config/env';
import BlueHeader from '../../../components/layout/BlueHeader';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { authActions } from '../../../store/slices/authSlice';
import {
  useLazyUsersMeQuery,
  useUpdateProfileMutation,
  useUploadProfilePhotoMutation,
} from '../../../services/api/authApi';
import {
  getCachedProfileImage,
  setCachedProfileImage,
} from '../../../services/storage/profileStorage';
import type { SettingsStackParamList } from '../../../navigation/tabs/stacks/SettingsStack';
import { useAppTranslation } from '../../../services/i18n';

type Props = NativeStackScreenProps<SettingsStackParamList, 'EditProfile'>;

const NAME_REGEX = /^[A-Za-z]+(?: [A-Za-z]+)*$/;

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  const a = parts[0]?.[0] ?? '';
  const b = parts[1]?.[0] ?? '';
  return (a + b).toUpperCase();
}

function getUserProfileImage(
  user?: {
    profileImage?: string;
    photoUrl?: string;
    avatarUrl?: string;
    avatar?: {
      url?: string;
    };
  } | null,
) {
  const value =
    user?.profileImage ||
    user?.photoUrl ||
    user?.avatarUrl ||
    user?.avatar?.url ||
    '';

  if (!value) return '';
  if (/^https?:\/\//i.test(value) || value.startsWith('file:') || value.startsWith('content:') || value.startsWith('data:')) {
    return value;
  }

  return `${API_BASE_URL}${value.startsWith('/') ? value : `/${value}`}`;
}

function getCameraPermission() {
  return Platform.select({
    ios: PERMISSIONS.IOS.CAMERA,
    android: PERMISSIONS.ANDROID.CAMERA,
  });
}

function getGalleryPermission() {
  if (Platform.OS === 'ios') return PERMISSIONS.IOS.PHOTO_LIBRARY;

  return Number(Platform.Version) >= 33
    ? PERMISSIONS.ANDROID.READ_MEDIA_IMAGES
    : PERMISSIONS.ANDROID.READ_EXTERNAL_STORAGE;
}

async function ensurePermission(permission?: string) {
  if (!permission) return false;

  const current = await check(permission as any);

  if (current === RESULTS.GRANTED) return true;

  if (current === RESULTS.BLOCKED) {
    await openSettings();
    return false;
  }

  const asked = await request(permission as any);
  return asked === RESULTS.GRANTED;
}

export default function EditProfile({ navigation }: Props) {
  const { t } = useAppTranslation();
  const dispatch = useAppDispatch();
  const authUser = useAppSelector(state => state.auth.user);
  const accessToken = useAppSelector(state => state.auth.accessToken);

  const [triggerUsersMe] = useLazyUsersMeQuery();
  const [updateProfile, { isLoading }] = useUpdateProfileMutation();
  const [uploadProfilePhoto, { isLoading: isUploadingPhoto }] =
    useUploadProfilePhotoMutation();

  const [fullName, setFullName] = useState(authUser?.name ?? '');
  const [email, setEmail] = useState(authUser?.email ?? '');
  const [phone, setPhone] = useState(authUser?.phone ?? '');
  const [address, setAddress] = useState(authUser?.address ?? '');

  const [profileImage, setProfileImage] = useState<string>(
    getUserProfileImage(authUser),
  );
  const [selectedPhoto, setSelectedPhoto] = useState<Asset | undefined>(undefined);

  const [error, setError] = useState<string | undefined>(undefined);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  useEffect(() => {
    const loadCachedPhoto = async () => {
      const userId = authUser?._id;
      if (!userId) return;

      const cachedPhoto = await getCachedProfileImage(userId);
      if (cachedPhoto) {
        setProfileImage(cachedPhoto);
        console.log(cachedPhoto);
        
      }
    };

    loadCachedPhoto();
  }, [authUser?._id]);

  useEffect(() => {
    const bootstrap = async () => {
      if (!accessToken) return;

      try {
        const res = await triggerUsersMe().unwrap();
        if (res?.user) {
          const nextUser = {
            ...res.user,
            profileImage: getUserProfileImage(res.user),
          };

          dispatch(
            authActions.userUpdated(nextUser as typeof res.user),
          );
          setFullName(nextUser.name ?? '');
          setEmail(nextUser.email ?? '');
          setPhone(nextUser.phone ?? '');
          setAddress(nextUser.address ?? '');
          setProfileImage(getUserProfileImage(nextUser));
          setSelectedPhoto(undefined);
        }
      } catch {
        // ignore for now
      }
    };

    bootstrap();
  }, [accessToken, dispatch, triggerUsersMe]);

  useEffect(() => {
    if (!authUser) return;

    setFullName(authUser.name ?? '');
    setEmail(authUser.email ?? '');
    setPhone(authUser.phone ?? '');
    setAddress(authUser.address ?? '');
    setProfileImage(getUserProfileImage(authUser));
    setSelectedPhoto(undefined);
  }, [authUser]);

  const initials = useMemo(() => getInitials(fullName || 'U'), [fullName]);

  const cleanedName = useMemo(() => fullName.trim(), [fullName]);
  const cleanedAddress = useMemo(() => address.trim(), [address]);

  const nameOk = useMemo(() => {
    if (!cleanedName) return false;
    if (cleanedName.length < 2) return false;
    return NAME_REGEX.test(cleanedName);
  }, [cleanedName]);

  const canSubmit = nameOk && !isLoading && !isUploadingPhoto && !uploadingPhoto;

  const onChangeName = (text: string) => {
    setError(undefined);

    let next = text.replace(/[^A-Za-z ]/g, '');
    next = next.replace(/\s{2,}/g, ' ');
    next = next.replace(/^\s+/, '');

    setFullName(next);
  };

  const imageOptions: ImageLibraryOptions & CameraOptions = {
    mediaType: 'photo',
    quality: 0.9,
    selectionLimit: 1,
    includeBase64: false,
    saveToPhotos: false,
  };

  const handlePickedAsset = async (asset?: Asset) => {
    if (!asset?.uri) return;

    try {
      setUploadingPhoto(true);
      setError(undefined);

      setProfileImage(asset.uri);
      setSelectedPhoto(asset);
    } catch {
      setError('Could not update profile photo. Please try again.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const onPickFromGallery = async () => {
    setPickerVisible(false);

    const granted = await ensurePermission(getGalleryPermission());
    if (!granted) {
      setError('Photo library permission is required.');
      return;
    }

    const result = await launchImageLibrary(imageOptions);
    if (result.didCancel) return;

    if (result.errorCode) {
      setError(result.errorMessage || 'Could not open gallery.');
      return;
    }

    await handlePickedAsset(result.assets?.[0]);
  };

  const onTakePhoto = async () => {
    setPickerVisible(false);

    const granted = await ensurePermission(getCameraPermission());
    if (!granted) {
      setError('Camera permission is required.');
      return;
    }

    const result = await launchCamera(imageOptions);
    if (result.didCancel) return;

    if (result.errorCode) {
      setError(result.errorMessage || 'Could not open camera.');
      return;
    }

    await handlePickedAsset(result.assets?.[0]);
  };

  const onSubmit = async () => {
    setError(undefined);

    if (!nameOk) {
      setError('Please enter a valid full name.');
      return;
    }

    try {
      const profileResponse = await updateProfile({
        name: cleanedName,
        address: cleanedAddress,
      }).unwrap();

      let nextUser = profileResponse?.user ?? authUser;
      const localSelectedImage = selectedPhoto?.uri ? profileImage : '';

      if (selectedPhoto?.uri) {
        const photoResponse = await uploadProfilePhoto({
          uri: selectedPhoto.uri,
          name: selectedPhoto.fileName,
          type: selectedPhoto.type,
        }).unwrap();

        nextUser = photoResponse?.user ?? nextUser;
      }

      const resolvedProfileImage =
        getUserProfileImage(nextUser) || localSelectedImage || profileImage;

      if (authUser?._id && resolvedProfileImage) {
        await setCachedProfileImage(authUser._id, resolvedProfileImage);
      }

      let refreshedUser = nextUser;

      try {
        const meResponse = await triggerUsersMe().unwrap();
        if (meResponse?.user) {
          refreshedUser = {
            ...meResponse.user,
            profileImage:
              getUserProfileImage(meResponse.user) || resolvedProfileImage,
          };
        }
      } catch {
        // keep optimistic local user if refresh fails
      }

      if (refreshedUser) {
        dispatch(
          authActions.userUpdated({
            ...refreshedUser,
            name: refreshedUser.name ?? cleanedName,
            address: refreshedUser.address ?? cleanedAddress,
            profileImage: resolvedProfileImage,
          }),
        );
      } else if (authUser) {
        dispatch(
          authActions.userUpdated({
            ...authUser,
            name: cleanedName,
            address: cleanedAddress,
            profileImage,
          }),
        );
      }

      navigation.goBack();
    } catch (err: any) {
      const apiMessage =
        err?.data?.message ||
        err?.error ||
        'Could not update profile. Please try again.';
      setError(apiMessage);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <BlueHeader
        title={t('edit_profile_title')}
        onBackPress={() => navigation.goBack()}
        compact
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.avatarWrap}>
            <View style={styles.avatar}>
              {profileImage ? (
                <Image
                  source={{ uri: profileImage }}
                  style={styles.avatarImage}
                  resizeMode="cover"
                />
              ) : (
                <Text style={styles.avatarText}>{initials}</Text>
              )}

              <Pressable
                onPress={() => setPickerVisible(true)}
                hitSlop={10}
                style={styles.cameraBadge}
              >
                <Image
                  source={require('../../../assets/icons/common/camera.png')}
                  style={styles.cameraIcon}
                  resizeMode="contain"
                />
              </Pressable>
            </View>

            <Pressable onPress={() => setPickerVisible(true)}>
              <Text style={styles.changePhoto}>{t('change_photo')}</Text>
            </Pressable>

            {uploadingPhoto && (
              <View style={styles.photoLoaderRow}>
                <ActivityIndicator size="small" color="#2563EB" />
                <Text style={styles.photoLoaderText}>{t('updating_photo')}</Text>
              </View>
            )}
          </View>

          <Text style={styles.label}>{t('full_name')}</Text>
          <TextInput
            value={fullName}
            onChangeText={onChangeName}
            style={styles.input}
            placeholder={t('full_name')}
            placeholderTextColor="#9CA3AF"
            autoCapitalize="words"
            autoCorrect={false}
            returnKeyType="next"
            maxLength={50}
          />

          <Text style={styles.label}>{t('email_address')}</Text>
          <TextInput
            value={email}
            editable={false}
            selectTextOnFocus={false}
            style={[styles.input, styles.inputDisabled]}
            placeholder={t('email_address')}
            placeholderTextColor="#9CA3AF"
          />

          <Text style={styles.label}>{t('phone_number')}</Text>
          <TextInput
            value={phone}
            editable={false}
            selectTextOnFocus={false}
            style={[styles.input, styles.inputDisabled]}
            placeholder={t('phone_number')}
            placeholderTextColor="#9CA3AF"
          />

          <Text style={styles.label}>{t('address')}</Text>
          <TextInput
            value={address}
            onChangeText={text => {
              setError(undefined);
              setAddress(text);
            }}
            style={[styles.input, styles.inputMultiline]}
            placeholder={t('address')}
            placeholderTextColor="#9CA3AF"
            multiline
            textAlignVertical="top"
          />

          {!!error && <Text style={styles.errorText}>{error}</Text>}

          <View style={styles.bottomSpacer} />
          <View style={styles.bottomBar} >
            <Pressable
              style={[styles.confirmBtn, !canSubmit && styles.confirmDisabled]}
              onPress={onSubmit}
              disabled={!canSubmit}
            >
              <Text style={styles.confirmText}>
                {isLoading ? t('saving_profile') : t('confirm')}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={pickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerVisible(false)}
      >
        <TouchableWithoutFeedback onPress={() => setPickerVisible(false)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.sheet}>
                <Text style={styles.sheetTitle}>{t('change_profile_photo')}</Text>

                <Pressable
                  style={styles.sheetOption}
                  onPress={onPickFromGallery}
                >
                  <Image
                    source={require('../../../assets/icons/common/gallery.png')}
                    style={styles.sheetOptionIcon}
                    resizeMode="contain"
                  />
                  <Text style={styles.sheetOptionText}>{t('select_from_device')}</Text>
                </Pressable>

                <Pressable style={styles.sheetOption} onPress={onTakePhoto}>
                  <Image
                    source={require('../../../assets/icons/common/camera.png')}
                    style={styles.sheetOptionIcon}
                    resizeMode="contain"
                  />
                  <Text style={styles.sheetOptionText}>{t('take_photo')}</Text>
                </Pressable>

                <Pressable
                  style={styles.sheetCancel}
                  onPress={() => setPickerVisible(false)}
                >
                  <Text style={styles.sheetCancelText}>{t('cancel')}</Text>
                </Pressable>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },

  safe: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  content: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 12,
  },

  avatarWrap: {
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 12,
  },

  avatar: {
    width: 96,
    height: 96,
    borderRadius: 999,
    backgroundColor: '#4F7DF0',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },

  avatarImage: {
    width: '99.98%',
    height: '99.98%',
    borderRadius: 999,
  },

  avatarText: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '900',
  },

  cameraBadge: {
    position: 'absolute',
    right: -10,
    bottom: 10,
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: '#2563EB',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  cameraIcon: {
    width: 36,
    height: 36,
  },

  changePhoto: {
    marginTop: 10,
    color: '#2563EB',
    fontSize: 15,
    fontWeight: '800',
  },

  photoLoaderRow: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  photoLoaderText: {
    color: '#2563EB',
    fontSize: 13,
    fontWeight: '600',
  },

  label: {
    marginTop: 12,
    marginBottom: 6,
    fontSize: 16,
    fontWeight: '800',
    color: '#111827',
  },

  input: {
    minHeight: 54,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 16,
    paddingHorizontal: 16,
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    backgroundColor: '#FFFFFF',
  },

  inputDisabled: {
    backgroundColor: '#F9FAFB',
    color: '#6B7280',
  },

  inputMultiline: {
    height: 76,
    paddingTop: 14,
    paddingBottom: 14,
  },

  errorText: {
    marginTop: 10,
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '600',
  },

  bottomBar: {
    paddingBottom: 28,
  },

  bottomSpacer: {
    height: 12,
  },

  confirmBtn: {
    height: 52,
    borderRadius: 14,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },

  confirmDisabled: {
    backgroundColor: '#9BB7F0',
  },

  confirmText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '900',
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.22)',
    justifyContent: 'flex-end',
    padding: 16,
  },

  sheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
  },

  sheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 14,
    textAlign: 'center',
  },

  sheetOption: {
    minHeight: 54,
    borderRadius: 12,
    backgroundColor: '#F9FAFB',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },

  sheetOptionIcon: {
    width: 20,
    height: 20,
    marginRight: 12,
  },

  sheetOptionText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },

  sheetCancel: {
    marginTop: 4,
    minHeight: 54,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEF2FF',
  },

  sheetCancelText: {
    color: '#2563EB',
    fontSize: 16,
    fontWeight: '800',
  },
});

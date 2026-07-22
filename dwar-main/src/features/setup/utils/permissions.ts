import {Platform} from 'react-native';
import {
  check,
  checkNotifications,
  PERMISSIONS,
  RESULTS,
  type Permission,
} from 'react-native-permissions';

export type PermissionKey =
  | 'notification'
  | 'storage'
  | 'location'
  | 'camera'
  | 'mic';

export type PermissionState = Record<PermissionKey, boolean>;

export const REQUIRED_PERMISSION_KEYS: PermissionKey[] = [
  'notification',
  'storage',
];

export const getStoragePermission = (): Permission =>
  Platform.OS === 'ios'
    ? PERMISSIONS.IOS.PHOTO_LIBRARY
    : Number(Platform.Version) >= 33
      ? PERMISSIONS.ANDROID.READ_MEDIA_IMAGES
      : PERMISSIONS.ANDROID.READ_EXTERNAL_STORAGE;

export const getPermissionForType = (
  type: Exclude<PermissionKey, 'notification'>,
): Permission => {
  switch (type) {
    case 'storage':
      return getStoragePermission();
    case 'location':
      return Platform.OS === 'ios'
        ? PERMISSIONS.IOS.LOCATION_WHEN_IN_USE
        : PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION;
    case 'camera':
      return Platform.OS === 'ios'
        ? PERMISSIONS.IOS.CAMERA
        : PERMISSIONS.ANDROID.CAMERA;
    case 'mic':
      return Platform.OS === 'ios'
        ? PERMISSIONS.IOS.MICROPHONE
        : PERMISSIONS.ANDROID.RECORD_AUDIO;
  }
};

export const hasRequiredPermissions = (permissions: PermissionState) =>
  REQUIRED_PERMISSION_KEYS.every(key => permissions[key]);

export const checkAppPermissions = async (): Promise<PermissionState> => {
  const [{status: notificationStatus}, storageStatus, locationStatus, cameraStatus, micStatus] =
    await Promise.all([
      checkNotifications(),
      check(getStoragePermission()),
      check(getPermissionForType('location')),
      check(getPermissionForType('camera')),
      check(getPermissionForType('mic')),
    ]);

  return {
    notification: notificationStatus === RESULTS.GRANTED,
    storage: storageStatus === RESULTS.GRANTED,
    location: locationStatus === RESULTS.GRANTED,
    camera: cameraStatus === RESULTS.GRANTED,
    mic: micStatus === RESULTS.GRANTED,
  };
};

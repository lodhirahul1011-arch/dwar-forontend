import {
  check,
  request,
  PERMISSIONS,
  RESULTS,
  type PermissionStatus,
} from 'react-native-permissions';
import type {Permission} from 'react-native-permissions';
import {Platform} from 'react-native';

export const SMS_PERMISSION: Permission | null =
  Platform.OS === 'android' ? PERMISSIONS.ANDROID.READ_SMS : null;

export async function checkSmsPermissionStatus(): Promise<PermissionStatus> {
  if (!SMS_PERMISSION) return RESULTS.UNAVAILABLE;
  return check(SMS_PERMISSION);
}

// Returns `true` only when permission is granted.
export async function requestSmsPermission(options?: {
  onBlocked?: () => void;
}): Promise<boolean> {
  if (!SMS_PERMISSION) return false;
  const current = await checkSmsPermissionStatus();

  if (current === RESULTS.BLOCKED) {
    options?.onBlocked?.();
    return false;
  }

  const next = await request(SMS_PERMISSION);

  if (next === RESULTS.BLOCKED) {
    options?.onBlocked?.();
  }

  return next === RESULTS.GRANTED;
}

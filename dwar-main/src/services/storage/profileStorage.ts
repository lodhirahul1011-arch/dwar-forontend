import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '../../config/env';

const PROFILE_IMAGE_PREFIX = 'profile.image.';

function getProfileImageKey(userId: string) {
  return `${PROFILE_IMAGE_PREFIX}${userId}`;
}

function normalizeProfileImageUrl(image?: string | null) {
  if (!image) return null;

  const trimmed = image.trim();
  if (!trimmed) return null;

  if (
    trimmed.startsWith('file:') ||
    trimmed.startsWith('content:') ||
    trimmed.startsWith('data:')
  ) {
    return trimmed;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);

      if (parsed.pathname.startsWith('/uploads/')) {
        return `${API_BASE_URL}${parsed.pathname}`;
      }

      return trimmed;
    } catch {
      return trimmed;
    }
  }

  return `${API_BASE_URL}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`;
}

export async function getCachedProfileImage(userId?: string | null) {
  if (!userId) return null;

  const stored = await AsyncStorage.getItem(getProfileImageKey(userId));
  const normalized = normalizeProfileImageUrl(stored);

  if (stored && normalized && stored !== normalized) {
    await AsyncStorage.setItem(getProfileImageKey(userId), normalized);
  }

  return normalized;
}

export async function setCachedProfileImage(
  userId: string | null | undefined,
  image: string,
) {
  if (!userId) return;

  const normalized = normalizeProfileImageUrl(image);
  if (!normalized) return;

  await AsyncStorage.setItem(getProfileImageKey(userId), normalized);
}

export async function clearCachedProfileImage(userId?: string | null) {
  if (!userId) return;
  await AsyncStorage.removeItem(getProfileImageKey(userId));
}

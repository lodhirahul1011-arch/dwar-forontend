import { NativeModules, Platform } from 'react-native';

type LiveFeedAudioNativeModule = {
  activateMediaSpeaker?: () => void;
  releaseMediaSpeaker?: () => void;
};

const nativeModule =
  Platform.OS === 'android'
    ? (NativeModules.LiveFeedAudio as LiveFeedAudioNativeModule | undefined)
    : undefined;

export function activateLiveFeedMediaSpeaker() {
  nativeModule?.activateMediaSpeaker?.();
}

export function releaseLiveFeedMediaSpeaker() {
  nativeModule?.releaseMediaSpeaker?.();
}

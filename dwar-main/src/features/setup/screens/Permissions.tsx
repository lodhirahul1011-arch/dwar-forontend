import React, {useCallback, useEffect, useState} from 'react';
import {
  AppState,
  Alert,
  Dimensions,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {
  check,
  openSettings,
  request,
  requestNotifications,
  RESULTS,
  type PermissionStatus,
} from 'react-native-permissions';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {ImageSourcePropType} from 'react-native';
import type {RootStackParamList} from '../../../navigation/RootNavigator';
import SvgToggle from '../../../components/ui/SvgToggle';
import {
  checkAppPermissions,
  getPermissionForType,
  hasRequiredPermissions,
  type PermissionKey,
  type PermissionState,
} from '../utils/permissions';
import PermissionsSecureSvg from '../../../assets/icons/permmisons/Secure.svg';
import PermissionsToggleActiveSvg from '../../../assets/icons/permmisons/Toggle.svg';
import PermissionsToggleInactiveSvg from '../../../assets/icons/permmisons/Toggle (1).svg';
import {
  checkSmsPermissionStatus,
  requestSmsPermission,
} from '../permissions/smsPermission';

const notificationIcon = require('../../../assets/icons/common/notificationIcon.png');
const storageIcon = require('../../../assets/icons/common/storageIcon.png');
const locationIcon = require('../../../assets/icons/common/locationIcon.png');
const cameraIcon = require('../../../assets/icons/common/cameraIcon.png');
const micIcon = require('../../../assets/icons/common/micIcon.png');
const smsIcon = require('../../../assets/icons/common/smsIcon.png');

const {width} = Dimensions.get('window');

type Props = NativeStackScreenProps<RootStackParamList, 'Permissions'>;

type PermissionItemProps = {
  icon: ImageSourcePropType;
  title: string;
  subtitle: string;
  enabled: boolean;
  disabled?: boolean;
  onToggle: () => void;
};

function PermissionItem({
  icon,
  title,
  subtitle,
  enabled,
  disabled = false,
  onToggle,
}: PermissionItemProps) {
  return (
    <View style={styles.card}>
      <View style={styles.left}>
        <Image source={icon} style={styles.icon} />

        <View style={styles.textWrap}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.sub}>{subtitle}</Text>
        </View>
      </View>

      <SvgToggle
        value={enabled}
        onValueChange={onToggle}
        activeIcon={PermissionsToggleActiveSvg}
        inactiveIcon={PermissionsToggleInactiveSvg}
        disabled={disabled}
      />
    </View>
  );
}

export default function Permissions({navigation}: Props) {
  const isSmsSupported = Platform.OS === 'android';
  const [isEnablingAll, setIsEnablingAll] = useState(false);
  const [smsEnabled, setSmsEnabled] = useState(false);
  const [permissions, setPermissions] = useState<PermissionState>({
    notification: false,
    storage: false,
    location: false,
    camera: false,
    mic: false,
  });

  const hasAllRequiredPermissions = hasRequiredPermissions(permissions);

  const updatePermissionState = (type: PermissionKey, value: boolean) => {
    setPermissions(current => ({...current, [type]: value}));
  };

  const permissionFlow: Array<PermissionKey | 'sms'> = isSmsSupported
    ? ['notification', 'sms', 'storage', 'location', 'camera', 'mic']
    : ['notification', 'storage', 'location', 'camera', 'mic'];

  const canTogglePermission = (type: PermissionKey) => {
    const index = permissionFlow.indexOf(type);
    if (index <= 0) return true;

    return permissionFlow.slice(0, index).every(step => {
      if (step === 'sms') return smsEnabled;
      return permissions[step];
    });
  };

  const promptToOpenSettings = useCallback(() => {
    Alert.alert('Permission Blocked', 'Please enable permission from settings', [
      {text: 'Cancel'},
      {
        text: 'Open Settings',
        onPress: () => {
          openSettings();
        },
      },
    ]);
  }, []);

  const syncPermission = async (type: Exclude<PermissionKey, 'notification'>) => {
    const permission = getPermissionForType(type);
    const status = await check(permission);
    updatePermissionState(type, status === RESULTS.GRANTED);
    return status;
  };

  const checkAllPermissions = useCallback(async () => {
    const latestPermissions = await checkAppPermissions();
    setPermissions(latestPermissions);

    if (!isSmsSupported) {
      setSmsEnabled(false);
      return;
    }

    const smsStatus = await checkSmsPermissionStatus();
    setSmsEnabled(smsStatus === RESULTS.GRANTED);
  }, [isSmsSupported]);

  useEffect(() => {
    checkAllPermissions().catch(() => {});
  }, [checkAllPermissions]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (nextAppState === 'active') {
        checkAllPermissions().catch(() => {});
      }
    });

    return () => {
      subscription.remove();
    };
  }, [checkAllPermissions]);

  const requestDevicePermission = async (
    type: Exclude<PermissionKey, 'notification'>,
  ): Promise<PermissionStatus> => {
    const permission = getPermissionForType(type);
    const result = await request(permission);

    updatePermissionState(type, result === RESULTS.GRANTED);

    if (result === RESULTS.BLOCKED) {
      promptToOpenSettings();
    }

    return result;
  };

  const requestPermission = async (type: PermissionKey): Promise<PermissionStatus> => {
    if (type === 'notification') {
      const {status} = await requestNotifications(['alert', 'sound']);
      updatePermissionState('notification', status === RESULTS.GRANTED);

      if (status === RESULTS.BLOCKED) {
        promptToOpenSettings();
      }

      return status;
    }

    const status = await requestDevicePermission(type);

    if (status !== RESULTS.GRANTED) {
      await syncPermission(type);
    }

    return status;
  };

  const requestSms = async () => {
    if (!isSmsSupported) {
      Alert.alert(
        'SMS unavailable on iPhone',
        'iOS apps cannot read inbox SMS. Delivery tracking on iPhone will rely on backend data instead.',
      );
      return true;
    }

    const granted = await requestSmsPermission({onBlocked: promptToOpenSettings});
    if (!granted) {
      const latest = await checkSmsPermissionStatus();
      setSmsEnabled(latest === RESULTS.GRANTED);
      return latest === RESULTS.GRANTED;
    }

    setSmsEnabled(true);
    return true;
  };

  const enableAll = async () => {
    try {
      setIsEnablingAll(true);

      for (const permissionType of permissionFlow) {
        if (permissionType === 'sms') {
          const smsGranted = await requestSms();
          if (!smsGranted) {
            break;
          }
          continue;
        }

        const status = await requestPermission(permissionType);
        if (status !== RESULTS.GRANTED) {
          break;
        }
      }

      await checkAllPermissions();
    } finally {
      setIsEnablingAll(false);
    }
  };

  const nextStep = () => {
    if (!hasAllRequiredPermissions) {
      Alert.alert(
        'Permissions Required',
        'Notification and storage permissions are required to continue.',
      );
      return;
    }

    navigation.reset({
      index: 0,
      routes: [{name: 'MainTabs'}],
    });
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <PermissionsSecureSvg width={104} height={104} />

        <Text style={styles.heading}>App Permissions</Text>

        <Text style={styles.desc}>
          Allow Dwaari to access these features for the best experience
        </Text>

        <View style={styles.list}>
          <PermissionItem
            icon={notificationIcon}
            title="Notifications"
            subtitle="Send you notifications"
            enabled={permissions.notification}
            disabled={!canTogglePermission('notification')}
            onToggle={() => requestPermission('notification')}
          />

          <PermissionItem
            icon={smsIcon}
            title={isSmsSupported ? 'Read SMS' : 'Read SMS (Android only)'}
            subtitle={
              isSmsSupported
                ? 'Allow access to SMS to automatically detect delivery OTP and tracking ID'
                : 'iPhone does not allow inbox SMS access, so this feature stays unavailable on iOS'
            }
            enabled={smsEnabled}
            disabled={isSmsSupported ? !permissions.notification : false}
            onToggle={requestSms}
          />

          <PermissionItem
            icon={storageIcon}
            title="Storage"
            subtitle="Access photos, media, and files"
            enabled={permissions.storage}
            disabled={!canTogglePermission('storage')}
            onToggle={() => requestPermission('storage')}
          />

          <PermissionItem
            icon={locationIcon}
            title="Location"
            subtitle="Access your device location"
            enabled={permissions.location}
            disabled={!canTogglePermission('location')}
            onToggle={() => requestPermission('location')}
          />

          <PermissionItem
            icon={cameraIcon}
            title="Camera"
            subtitle="Take photos and record videos"
            enabled={permissions.camera}
            disabled={!canTogglePermission('camera')}
            onToggle={() => requestPermission('camera')}
          />

          <PermissionItem
            icon={micIcon}
            title="Microphone"
            subtitle="Record audio"
            enabled={permissions.mic}
            disabled={!canTogglePermission('mic')}
            onToggle={() => requestPermission('mic')}
          />
        </View>

        <Pressable
          style={styles.enableBtn}
          disabled={isEnablingAll}
          onPress={() => {
            enableAll();
          }}>
          <Text style={styles.enableText}>
            {isEnablingAll ? 'Enabling Permissions...' : 'Enable All Permissions'}
          </Text>
        </Pressable>

        <Pressable
          style={[styles.homeBtn, !hasAllRequiredPermissions && styles.homeBtnDisabled]}
          onPress={nextStep}>
          <Text style={styles.homeText}>Continue to Home</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F6F7FB',
  },

  container: {
    padding: 24,
    alignItems: 'center',
  },

  shield: {
    width: 64,
    height: 64,
    marginBottom: 16,
  },

  heading: {
    fontSize: 22,
    fontWeight: '700',
  },

  desc: {
    textAlign: 'center',
    color: '#6B7280',
    marginTop: 6,
    marginBottom: 20,
    width: width * 0.8,
  },

  list: {
    width: '100%',
    gap: 14,
  },

  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    elevation: 2,
  },

  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    marginRight: 12,
  },

  textWrap: {
    flex: 1,
  },

  icon: {
    width: 26,
    height: 26,
    resizeMode: 'contain',
  },

  title: {
    fontSize: 16,
    fontWeight: '600',
  },

  sub: {
    fontSize: 12,
    color: '#6B7280',
  },

  enableBtn: {
    marginTop: 24,
    width: '100%',
    borderWidth: 1,
    borderColor: '#2563EB',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },

  enableText: {
    color: '#2563EB',
    fontWeight: '600',
  },

  homeBtn: {
    marginTop: 12,
    width: '100%',
    backgroundColor: '#2563EB',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },

  homeBtnDisabled: {
    opacity: 0.5,
  },

  homeText: {
    color: '#fff',
    fontWeight: '700',
  },
});

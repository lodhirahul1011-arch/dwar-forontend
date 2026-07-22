import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import SplashScreen from '../features/onboarding/screens/SplashScreen';
import { useSmsDeliverySync } from '../hooks/useSmsDeliverySync';

import Login from '../features/auth/screens/Login';
import Signup from '../features/auth/screens/Signup';
import Otp from '../features/auth/screens/Otp';
import AccountVerified from '../features/auth/screens/AccountVerified';

import DeviceSetup from '../features/setup/screens/DeviceSetup';
import QrScannerScreen from '../features/setup/screens/QrScannerScreen';
import Permissions from '../features/setup/screens/Permissions';

import MainTabs from './tabs/MainTabs';
import Onboarding from '../features/onboarding/screens/Onboarding';
import LiveFeed from '../features/home/screens/LiveFeed';
import SecurityAccessControl from '../features/security/screens/SecurityAccessControl';
import DeliveryRecordings from '../features/recordings/screens/DeliveryRecordings';
import RecordingDetails from '../features/recordings/screens/RecordingDetails';
import DeliveryHistory from '../features/delivery/screens/DeliveryHistory';
import DeliveryApproved from '../features/delivery/screens/DeliveryApproved';
import DeliveryRejected from '../features/delivery/screens/DeliveryRejected';
import AwayMode from '../features/away/screens/AwayMode';
import Backup from '../features/away/screens/Backup';
import TimeSchedule from '../features/away/screens/TimeSchedule';
import EditProfile from '../features/settings/screens/EditProfile';
import LinkedDevices from '../features/settings/screens/LinkedDevices';
import DeviceManagement from '../features/settings/screens/DeviceManagement';
import NotificationSettingsScreen from '../features/settings/screens/NotificationSettingsScreen.tsx';
import ChangeLanguage from '../features/settings/screens/ChangeLanguage';
import HelpSupport from '../features/settings/screens/HelpSupport';
import NfcCard from '../features/settings/screens/NfcCard';

export type RootStackParamList = {
  Splash: undefined;
  Onboarding: undefined;
  Login: undefined;
  Signup: undefined;
  Otp:
    | {
        destination?: string;
        via?: 'phone' | 'email';
        flow?: 'login' | 'signup';
        otpSessionId?: string;
        otpLength?: 4 | 6;
      }
    | undefined;
  AccountVerified: undefined;
  DeviceSetup: {
    type: 'device' | 'box';
    from: 'setup' | 'settings';
    hideBackButton?: boolean;
  };
  QrScanner: {
    type: 'device' | 'box';
    from: 'setup' | 'settings';
  };
  Permissions: undefined;
  MainTabs: undefined;
  LiveFeed: undefined;
  SecurityAccessControl: undefined;
  DeliveryRecordings: undefined;
  RecordingDetails: { recordingId: string };
  DeliveryHistory: undefined;
  DeliveryApproved:
    | {
        scheduleId?: string;
      }
    | undefined;
  DeliveryRejected:
    | {
        scheduleId?: string;
      }
    | undefined;
  AwayMode: undefined;
  Backup: undefined;
  TimeSchedule: undefined;
  EditProfile: undefined;
  LinkedDevices: undefined;
  DeviceManagement: undefined;
  NotificationSettingsScreen: undefined;
  ChangeLanguage: undefined;
  HelpSupport: undefined;
  NfcCard: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootNavigator() {
  const { syncedCount, isInitialized } = useSmsDeliverySync();

  React.useEffect(() => {
    if (isInitialized && syncedCount > 0) {
      console.log(
        `[RootNavigator] SMS Delivery Sync initialized - ${syncedCount} SMS synced`,
      );
    }
  }, [syncedCount, isInitialized]);

  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <Stack.Navigator
          screenOptions={{ headerShown: false }}
          initialRouteName="Splash"
        >
          <Stack.Screen name="Splash" component={SplashScreen} />
          <Stack.Screen name="Onboarding" component={Onboarding} />
          <Stack.Screen name="Login" component={Login} />
          <Stack.Screen name="Signup" component={Signup} />
          <Stack.Screen name="Otp" component={Otp} />
          <Stack.Screen name="AccountVerified" component={AccountVerified} />
          <Stack.Screen name="DeviceSetup" component={DeviceSetup} />
          <Stack.Screen name="QrScanner" component={QrScannerScreen} />
          <Stack.Screen name="Permissions" component={Permissions} />
          <Stack.Screen name="MainTabs" component={MainTabs} />
          <Stack.Screen name="LiveFeed" component={LiveFeed} />
          <Stack.Screen
            name="SecurityAccessControl"
            component={SecurityAccessControl}
          />
          <Stack.Screen
            name="DeliveryRecordings"
            component={DeliveryRecordings}
          />
          <Stack.Screen name="RecordingDetails" component={RecordingDetails} />
          <Stack.Screen name="DeliveryHistory" component={DeliveryHistory} />
          <Stack.Screen name="DeliveryApproved" component={DeliveryApproved} />
          <Stack.Screen name="DeliveryRejected" component={DeliveryRejected} />
          <Stack.Screen name="AwayMode" component={AwayMode} />
          <Stack.Screen name="Backup" component={Backup} />
          <Stack.Screen name="TimeSchedule" component={TimeSchedule} />
          <Stack.Screen name="EditProfile" component={EditProfile} />
          <Stack.Screen name="LinkedDevices" component={LinkedDevices} />
          <Stack.Screen name="DeviceManagement" component={DeviceManagement} />
          <Stack.Screen
            name="NotificationSettingsScreen"
            component={NotificationSettingsScreen}
          />
          <Stack.Screen name="ChangeLanguage" component={ChangeLanguage} />
          <Stack.Screen name="HelpSupport" component={HelpSupport} />
          <Stack.Screen name="NfcCard" component={NfcCard} />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

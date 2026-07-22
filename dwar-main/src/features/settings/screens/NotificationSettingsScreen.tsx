import React, { useEffect, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../../navigation/RootNavigator';
import BlueHeader from '../../../components/layout/BlueHeader';
import SvgToggle from '../../../components/ui/SvgToggle';
import NotificationToggleActiveSvg from '../../../assets/icons/notification/Button.svg';
import NotificationToggleInactiveSvg from '../../../assets/icons/notification/Toggle (1).svg';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  type NotificationPreferences,
  useGetNotificationPreferencesQuery,
  useUpdateNotificationPreferencesMutation,
} from '../../../services/api/notificationsApi';

type Props = NativeStackScreenProps<RootStackParamList, 'NotificationSettingsScreen'>;

export default function NotificationSettingsScreen({ navigation }: Props) {
  const { data, isLoading, isFetching } = useGetNotificationPreferencesQuery();
  const [updateNotificationPreferences] = useUpdateNotificationPreferencesMutation();
  const [settings, setSettings] = useState<NotificationPreferences>({
    ...DEFAULT_NOTIFICATION_PREFERENCES,
  });

  useEffect(() => {
    if (data) {
      setSettings(data);
    }
  }, [data]);

  const handleToggle = async (key: keyof typeof settings, value: boolean) => {
    setSettings(prev => ({ ...prev, [key]: value }));
    try {
      await updateNotificationPreferences({ [key]: value }).unwrap();
    } catch {
      console.error('Failed to update setting:', key);
      setSettings(prev => ({ ...prev, [key]: !value }));
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <BlueHeader
        title="Notifications"
        onBackPress={() => navigation.goBack()}
        compact
      />
      {isLoading ? (
        <View style={styles.loaderWrap}>
          <ActivityIndicator size="small" color="#111827" />
          <Text style={styles.loaderText}>Loading notification preferences...</Text>
        </View>
      ) : null}
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.sectionDescription}>
          Manage your notification preferences{isFetching ? ' (syncing...)' : ''}
        </Text>

        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>Doorbell Alerts</Text>
              <Text style={styles.rowSubtitle}>
                Get notified when someone rings the doorbell
              </Text>
            </View>
            <SvgToggle
              value={settings.doorbellAlerts}
              onValueChange={val => handleToggle('doorbellAlerts', val)}
              activeIcon={NotificationToggleActiveSvg}
              inactiveIcon={NotificationToggleInactiveSvg}
            />
          </View>
        </View>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>Delivery Notifications</Text>
              <Text style={styles.rowSubtitle}>
                Alerts for package deliveries and OTP verification
              </Text>
            </View>
            <SvgToggle
              value={settings.deliveryNotifications}
              onValueChange={val => handleToggle('deliveryNotifications', val)}
              activeIcon={NotificationToggleActiveSvg}
              inactiveIcon={NotificationToggleInactiveSvg}
            />
          </View>
        </View>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>Visitor Recognition</Text>
              <Text style={styles.rowSubtitle}>
                Notifications when a known visitor arrives
              </Text>
            </View>
            <SvgToggle
              value={settings.visitorRecognition}
              onValueChange={val => handleToggle('visitorRecognition', val)}
              activeIcon={NotificationToggleActiveSvg}
              inactiveIcon={NotificationToggleInactiveSvg}
            />
          </View>
        </View>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>Security Alerts</Text>
              <Text style={styles.rowSubtitle}>
                Important security and breach notifications
              </Text>
            </View>
            <SvgToggle
              value={settings.securityAlerts}
              onValueChange={val => handleToggle('securityAlerts', val)}
              activeIcon={NotificationToggleActiveSvg}
              inactiveIcon={NotificationToggleInactiveSvg}
            />
          </View>
        </View>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>Device Status</Text>
              <Text style={styles.rowSubtitle}>
                Updates about device connectivity and issues
              </Text>
            </View>
            <SvgToggle
              value={settings.deviceStatus}
              onValueChange={val => handleToggle('deviceStatus', val)}
              activeIcon={NotificationToggleActiveSvg}
              inactiveIcon={NotificationToggleInactiveSvg}
            />
          </View>
        </View>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>Weekly Summary</Text>
              <Text style={styles.rowSubtitle}>
                Weekly activity report and analytics
              </Text>
            </View>
            <SvgToggle
              value={settings.weeklySummary}
              onValueChange={val => handleToggle('weeklySummary', val)}
              activeIcon={NotificationToggleActiveSvg}
              inactiveIcon={NotificationToggleInactiveSvg}
            />
          </View>
        </View>

        {/* Sound & Vibration */}

        <Text style={styles.sectionTitle}>Sound & Vibration</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.rowTitle}>Sound</Text>
            <Text style={styles.rowValue}>Default</Text>
          </View>
        </View>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>Vibration</Text>
            </View>
            <SvgToggle
              value={settings.vibration}
              onValueChange={val => handleToggle('vibration', val)}
              activeIcon={NotificationToggleActiveSvg}
              inactiveIcon={NotificationToggleInactiveSvg}
            />
          </View>
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 24,
  },
  loaderWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingTop: 12,
  },
  loaderText: {
    fontSize: 13,
    color: '#6B7280',
  },
  sectionDescription: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginTop: 24,
    marginBottom: 12,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
    padding: 12,
    marginBottom: 18,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  rowText: {
    flex: 1,
    paddingRight: 10,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  rowSubtitle: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 4,
  },
  rowValue: {
    fontSize: 15,
    color: '#6B7280',
    fontWeight: '600',
  },
  bottomSpacer: {
    height: 20,
  },
});

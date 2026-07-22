import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  Pressable,
  ScrollView,
  Image,
  Modal,
  useWindowDimensions,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { SvgProps } from 'react-native-svg';

import BlueHeader from '../../../components/layout/BlueHeader';
import type { HomeStackParamList } from '../../../navigation/tabs/stacks/HomeStack';
import ActivityClockSvg from '../../../assets/icons/home/clock-01.svg';
import DeliveryAccessSvg from '../../../assets/icons/home/delivery-box-01.svg';
import ChevronRightSvg from '../../../assets/icons/home/elements.svg';
import NotificationSvg from '../../../assets/icons/home/notification-02.svg';
import SecuritySvg from '../../../assets/icons/home/svg2364.svg';
import ManageFamilySvg from '../../../assets/icons/home/user-multiple.svg';
import LiveFeedSvg from '../../../assets/icons/home/video-02.svg';
import RecordingsSvg from '../../../assets/icons/home/video-02 (1).svg';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { useDeliverySchedules } from '../../../hooks/useDeliverySchedules';
import DeliveryNoPreview from '../../delivery/components/DeliveryNoPreview';
import { preferencesActions } from '../../../store/slices/preferencesSlice';

type Props = NativeStackScreenProps<HomeStackParamList, 'Home'>;

type Activity = {
  id: string;
  title: string;
  meta: string;
  time: string;
  image?: any;
};

type QuickActionItem = {
  id: string;
  title: string;
  icon: React.ComponentType<SvgProps>;
  iconBg: string;
  iconSize?: number;
  onPress: () => void;
};

const HOME_ASSETS = {
  notification: NotificationSvg,
  liveFeed: LiveFeedSvg,
  chevronRight: ChevronRightSvg,
  manageFamily: ManageFamilySvg,
  deliveryAccess: DeliveryAccessSvg,
  security: SecuritySvg,
  recordings: RecordingsSvg,
  activityClock: ActivityClockSvg,
} as const;

function getScale(width: number) {
  if (width <= 320) return 0.88;
  if (width <= 360) return 0.95;
  if (width >= 430) return 1.12;
  return 1;
}

function createResponsiveStyles(scale: number) {
  const spacing = {
    xs: Math.round(6 * scale),
    sm: Math.round(10 * scale),
    md: Math.round(14 * scale),
    lg: Math.round(18 * scale),
    xl: Math.round(22 * scale),
  };

  return StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: '#F8F8F8',
    },

    bellButton: {
      width: Math.round(40 * scale),
      height: Math.round(40 * scale),
      borderRadius: Math.round(12 * scale),
      backgroundColor: 'rgba(255,255,255,0.18)',
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },

    content: {
      paddingHorizontal: Math.round(20 * scale),
      paddingTop: Math.round(20 * scale),
      paddingBottom: Math.round(36 * scale),
    },

    segmentRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginBottom: Math.round(26 * scale),
    },

    segmentBtn: {
      flex: 1,
      height: Math.round(34 * scale),
      borderRadius: Math.round(4 * scale),
      backgroundColor: '#F1F1F1',
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: 'transparent',
    },

    segmentBtnActive: {
      backgroundColor: '#FFFFFF',
      borderColor: '#2E63E6',
    },

    segmentText: {
      color: '#3E3E3E',
      fontSize: Math.round(12 * scale),
      fontWeight: '600',
    },

    segmentTextActive: {
      color: '#2E63E6',
      fontWeight: '700',
    },

    sectionTitle: {
      fontSize: Math.round(19 * scale),
      fontWeight: '800',
      color: '#111111',
      marginBottom: Math.round(16 * scale),
    },

    liveCard: {
      backgroundColor: '#FFFFFF',
      borderRadius: Math.round(12 * scale),
      borderWidth: 1,
      borderColor: '#DDDDDD',
      minHeight: Math.round(56 * scale),
      paddingHorizontal: Math.round(16 * scale),
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: Math.round(24 * scale),
    },

    liveIconWrap: {
      width: Math.round(24 * scale),
      height: Math.round(24 * scale),
      borderRadius: Math.round(8 * scale),
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: Math.round(10 * scale),
    },

    liveText: {
      flex: 1,
      color: '#222222',
      fontSize: Math.round(15 * scale),
      fontWeight: '500',
    },

    liveChevron: {
      width: Math.round(18 * scale),
      height: Math.round(18 * scale),
      tintColor: '#6F6F6F',
    },

    visitorCard: {
      backgroundColor: '#EAF9EE',
      borderRadius: Math.round(12 * scale),
      paddingHorizontal: Math.round(12 * scale),
      paddingVertical: Math.round(12 * scale),
      marginBottom: Math.round(30 * scale),
    },

    visitorTop: {
      flexDirection: 'row',
      alignItems: 'flex-start',
    },

    visitorAvatar: {
      width: Math.round(34 * scale),
      height: Math.round(34 * scale),
      borderRadius: Math.round(17 * scale),
      backgroundColor: '#D7D7D7',
      marginRight: Math.round(10 * scale),
    },

    visitorInfo: {
      flex: 1,
      paddingRight: Math.round(8 * scale),
    },

    visitorTitle: {
      fontSize: Math.round(14 * scale),
      fontWeight: '700',
      color: '#111111',
    },

    visitorSub: {
      marginTop: Math.max(2, Math.round(3 * scale)),
      fontSize: Math.round(11 * scale),
      fontWeight: '500',
      color: '#6B7280',
    },

    visitorDetailBtn: {
      alignSelf: 'flex-start',
      marginTop: Math.round(2 * scale),
    },

    visitorDetailText: {
      fontSize: Math.round(11 * scale),
      fontWeight: '600',
      color: '#5F6670',
    },

    visitorHint: {
      marginTop: Math.round(4 * scale),
      fontSize: Math.round(10 * scale),
      fontWeight: '600',
      color: '#2F2F2F',
    },

    pendingPill: {
      minWidth: Math.round(58 * scale),
      height: Math.round(24 * scale),
      paddingHorizontal: Math.round(10 * scale),
      borderRadius: Math.round(12 * scale),
      borderWidth: 1,
      borderColor: '#F59E0B',
      backgroundColor: '#FFFFFF',
      alignItems: 'center',
      justifyContent: 'center',
    },

    pendingText: {
      color: '#F59E0B',
      fontSize: Math.round(10 * scale),
      fontWeight: '600',
    },

    visitorActions: {
      flexDirection: 'row',
      gap: Math.round(10 * scale),
      marginTop: Math.round(12 * scale),
    },

    actionButton: {
      flex: 1,
      minHeight: Math.round(36 * scale),
      borderRadius: Math.round(4 * scale),
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#FFFFFF',
      borderWidth: 1,
    },

    approveButton: {
      borderColor: '#19B35C',
    },

    denyButton: {
      borderColor: '#FF3B30',
    },

    approveText: {
      color: '#19B35C',
      fontSize: Math.round(15 * scale),
      fontWeight: '500',
    },

    denyText: {
      color: '#FF1A1A',
      fontSize: Math.round(15 * scale),
      fontWeight: '500',
    },

    quickGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: Math.round(18 * scale),
      marginBottom: Math.round(34 * scale),
    },

    quickCard: {
      width: '47.5%',
      minHeight: Math.round(110 * scale),
      borderRadius: Math.round(12 * scale),
      borderWidth: 1,
      borderColor: '#E0E0E0',
      backgroundColor: '#FFFFFF',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: Math.round(10 * scale),
      paddingVertical: Math.round(16 * scale),
    },

    quickIconWrap: {
      width: Math.round(48 * scale),
      height: Math.round(48 * scale),
      borderRadius: Math.round(24 * scale),
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: Math.round(14 * scale),
    },

    quickTitle: {
      color: '#1C1C1C',
      fontSize: Math.round(14 * scale),
      fontWeight: '600',
      textAlign: 'center',
      lineHeight: Math.round(18 * scale),
    },

    simpleModalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(17, 24, 39, 0.32)',
      justifyContent: 'center',
      paddingHorizontal: Math.round(18 * scale),
    },

    simpleModalCard: {
      backgroundColor: '#FFFFFF',
      borderRadius: Math.round(18 * scale),
      paddingTop: Math.round(22 * scale),
      paddingBottom: Math.round(20 * scale),
      paddingHorizontal: Math.round(18 * scale),
      shadowColor: '#000000',
      shadowOpacity: 0.15,
      shadowRadius: Math.round(16 * scale),
      shadowOffset: { width: 0, height: 8 },
      elevation: 10,
    },

    simpleModalClose: {
      position: 'absolute',
      top: Math.round(14 * scale),
      right: Math.round(14 * scale),
      width: Math.round(28 * scale),
      height: Math.round(28 * scale),
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1,
    },

    simpleModalCloseText: {
      fontSize: Math.round(26 * scale),
      lineHeight: Math.round(26 * scale),
      color: '#8A8A8A',
      fontWeight: '300',
    },

    simpleModalIconWrap: {
      width: Math.round(58 * scale),
      height: Math.round(58 * scale),
      borderRadius: Math.round(29 * scale),
      backgroundColor: '#EEF4FF',
      alignItems: 'center',
      justifyContent: 'center',
      alignSelf: 'center',
      marginBottom: Math.round(18 * scale),
    },

    simpleModalTitle: {
      textAlign: 'center',
      color: '#2B2B2B',
      fontSize: Math.round(24 * scale),
      fontWeight: '700',
      marginBottom: Math.round(14 * scale),
    },

    simpleModalBody: {
      textAlign: 'center',
      color: '#4B5563',
      fontSize: Math.round(15 * scale),
      lineHeight: Math.round(24 * scale),
      fontWeight: '500',
      marginBottom: Math.round(18 * scale),
    },

    simpleModalButton: {
      height: Math.round(48 * scale),
      borderRadius: Math.round(10 * scale),
      backgroundColor: '#F3F4F6',
      alignItems: 'center',
      justifyContent: 'center',
    },

    simpleModalButtonText: {
      color: '#353535',
      fontSize: Math.round(16 * scale),
      fontWeight: '700',
    },

    recentHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: Math.round(10 * scale),
    },

    viewAllBtn: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    viewAllText: {
      fontSize: Math.round(14 * scale),
      fontWeight: '700',
      color: '#313131',
      marginRight: Math.round(6 * scale),
    },

    viewAllChevron: {
      width: Math.round(16 * scale),
      height: Math.round(16 * scale),
      tintColor: '#313131',
    },

    activityList: {
      backgroundColor: 'transparent',
    },

    recentEmpty: {
      paddingTop: Math.round(2 * scale),
      paddingBottom: Math.round(6 * scale),
    },

    recentEmptyText: {
      fontSize: Math.round(14 * scale),
      fontWeight: '600',
      color: '#6B7280',
    },

    activityItem: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      paddingVertical: Math.round(14 * scale),
      borderBottomWidth: 1,
      borderBottomColor: '#D9D9D9',
    },

    activityItemLast: {
      borderBottomWidth: 0,
    },

    activityThumb: {
      width: Math.round(74 * scale),
      height: Math.round(74 * scale),
      borderRadius: Math.round(8 * scale),
      backgroundColor: '#D9D9D9',
      marginRight: Math.round(16 * scale),
      overflow: 'hidden',
    },

    activityThumbImage: {
      width: '100%',
      height: '100%',
    },

    activityBody: {
      flex: 1,
      paddingTop: Math.max(2, Math.round(2 * scale)),
    },

    activityTitle: {
      fontSize: Math.round(15 * scale),
      fontWeight: '700',
      color: '#222222',
      lineHeight: Math.round(20 * scale),
    },

    activityMeta: {
      marginTop: Math.round(4 * scale),
      fontSize: Math.round(12 * scale),
      fontWeight: '500',
      color: '#3A3A3A',
      lineHeight: Math.round(18 * scale),
    },

    activityTimeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: Math.round(8 * scale),
    },

    activityClock: {
      width: Math.round(14 * scale),
      height: Math.round(14 * scale),
      marginRight: Math.round(6 * scale),
    },

    activityTime: {
      fontSize: Math.round(12 * scale),
      fontWeight: '500',
      color: '#4E4E4E',
    },

    bottomSpacer: {
      height: Math.round(24 * scale),
    },
  });
}

export default function Home({ navigation }: Props) {
  const dispatch = useAppDispatch();
  const { width } = useWindowDimensions();
  const scale = getScale(width);
  const styles = useMemo(() => createResponsiveStyles(scale), [scale]);
  const customerName = useAppSelector(state => state.auth.user?.name);
  const { simpleModeEnabled, simpleModePromptPending } =
    useAppSelector(state => state.preferences);
  const { upcoming, history, refresh, loadUpcoming } =
    useDeliverySchedules();
  const [isSimpleModePopupVisible, setIsSimpleModePopupVisible] = useState(false);

  const visitorAtDoor = useMemo(() => {
    const candidates = upcoming.data.filter(item => {
      if (!item.arrivedByTablet) return false;
      if (item.currentStatus !== 'upon_arrival') return false;

      const history = (item as any)?.statusHistory;
      const responded =
        Array.isArray(history) &&
        history.some((h: any) => {
          const msg = String(h?.messageSummary || '').toLowerCase();
          return (msg.includes('approved') && msg.includes('mobile')) || msg.includes('approved from mobile app');
        });

      return !responded;
    });
    if (!candidates.length) return null;

    const nextDelivery = [...candidates].sort((a, b) => {
      const at = a.activeTabletDeliverySessionAt ? new Date(a.activeTabletDeliverySessionAt).getTime() : 0;
      const bt = b.activeTabletDeliverySessionAt ? new Date(b.activeTabletDeliverySessionAt).getTime() : 0;
      if (bt !== at) return bt - at;
      return String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''));
    })[0] || null;
    if (!nextDelivery) return null;

    return {
      id: nextDelivery._id,
      title: 'Visitor at Door',
      subtitle: 'Click to view details',
      hint: nextDelivery.orderHint
        ? `Order ${nextDelivery.orderHint}`
        : nextDelivery.productSummary ||
          nextDelivery.sellerName ||
          (nextDelivery.referenceId
            ? `Ref ${nextDelivery.referenceId}`
            : ''),
      status: 'pending' as const,
    };
  }, [upcoming.data]);

  useFocusEffect(
    useCallback(() => {
      void refresh(true);

      const interval = setInterval(() => {
        if (!visitorAtDoor?.id) {
          void loadUpcoming(0, 50);
          return;
        }

        void loadUpcoming(0, 50);
      }, visitorAtDoor?.id ? 30000 : 8000);

      return () => clearInterval(interval);
    }, [loadUpcoming, refresh, visitorAtDoor?.id]),
  );

  useFocusEffect(
    useCallback(() => {
      if (simpleModeEnabled && simpleModePromptPending) {
        setIsSimpleModePopupVisible(true);
      }
    }, [simpleModeEnabled, simpleModePromptPending]),
  );

  const welcomeTitle = useMemo(() => {
    const trimmed = String(customerName || '').trim();
    const firstName = trimmed.split(/\s+/)[0];
    return firstName ? `Welcome, ${firstName}` : 'Welcome';
  }, [customerName]);

  const rootNavigation = navigation.getParent();
  const tabsNavigation = navigation.getParent() as any;
  const [mode, setMode] = useState<'active' | 'away'>('active');

  useFocusEffect(
    useCallback(() => {
      setMode('active');
    }, []),
  );

  const homeActivity = useMemo<Activity[]>(() => {
    return history.data.slice(0, 2).map(item => ({
      id: item._id,
      title:
        item.productSummary ||
        item.sellerName ||
        item.referenceId ||
        'Delivery update',
      meta: `${item.currentStatus === 'failed' ? 'Rejected' : 'Delivered'} • ${
        item.orderHint
          ? `Order ${item.orderHint}`
          : item.referenceId
            ? `Ref ${item.referenceId}`
            : 'Recent activity'
      }`,
      time: formatHomeTime(item.completedAt || item.updatedAt || item.createdAt),
      image:
        item.imageUrl ||
        item.thumbnailUrl ||
        item.latestSmsId?.extractedData?.imageUrl ||
        item.latestSmsId?.extractedData?.thumbnailUrl
          ? {
              uri:
                item.imageUrl ||
                item.thumbnailUrl ||
                item.latestSmsId?.extractedData?.imageUrl ||
                item.latestSmsId?.extractedData?.thumbnailUrl,
            }
          : undefined,
    }));
  }, [history.data]);

  const goAwayMode = () => {
    setMode('away');
    tabsNavigation?.navigate?.('AwayMode');
  };

  const goActiveMode = () => {
    setMode('active');
  };

  const goDeliveryApproved = () => {
    if (!visitorAtDoor?.id) return;
    tabsNavigation?.navigate?.('DeliveryApproved', {
      scheduleId: visitorAtDoor.id,
    });
  };

  const goDeliveryRejected = () => {
    if (!visitorAtDoor?.id) return;
    tabsNavigation?.navigate?.('DeliveryRejected', {
      scheduleId: visitorAtDoor.id,
    });
  };

  const goVisitorDetails = () => {
    if (!visitorAtDoor?.id) return;
    tabsNavigation?.navigate?.(
      'DeliveryStack',
      {
        screen: 'DeliveryDetails',
        params: {scheduleId: visitorAtDoor.id},
      },
    );
  };

  const goManageFamily = () => {
    tabsNavigation?.navigate?.('MembersStack');
  };

  const goDeliveryAccess = () => {
    tabsNavigation?.navigate?.('DeliveryStack');
  };

  const goSecurity = () => {
    rootNavigation?.navigate('SecurityAccessControl' as never);
  };

  const goRecordings = () => {
    rootNavigation?.navigate('DeliveryRecordings' as never);
  };

  const goLiveFeed = () => {
    rootNavigation?.navigate('LiveFeed' as never);
  };

  const goDeliveryHistory = () => {
    navigation.getParent()?.navigate?.('DeliveryHistory' as never);
  };

  const quickActions: QuickActionItem[] = [
    {
      id: 'manage-family',
      title: 'Manage Family',
      icon: HOME_ASSETS.manageFamily,
      iconBg: '#EEF2FF',
      iconSize: 24,
      onPress: goManageFamily,
    },
    {
      id: 'delivery-access',
      title: 'Delivery Access',
      icon: HOME_ASSETS.deliveryAccess,
      iconBg: '#EEF2FF',
      iconSize: 24,
      onPress: goDeliveryAccess,
    },
    {
      id: 'security',
      title: 'Security',
      icon: HOME_ASSETS.security,
      iconBg: '#EAFBF0',
      iconSize: 20,
      onPress: goSecurity,
    },
    {
      id: 'recordings',
      title: 'View Recordings',
      icon: HOME_ASSETS.recordings,
      iconBg: '#F4F4F5',
      iconSize: 22,
      onPress: goRecordings,
    },
  ];

  const simpleModeCopy = useMemo(
    () => ({
      title: 'आगामी डिलिवरी',
      message:
        'आपकी डिलिवरी जल्द आने वाली है\nकृपया उस समय पर घर पर उपलब्ध रहें\nडिलिवरी आने पर पुष्टि के लिए अपना NFC कार्ड दरवाजे के पैनल पर टैप करें',
      close: 'Close',
    }),
    [],
  );

  const closeSimpleModePopup = () => {
    setIsSimpleModePopupVisible(false);
    if (simpleModePromptPending) {
      dispatch(preferencesActions.simpleModePromptDismissed());
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <BlueHeader
        title={welcomeTitle}
        subtitle="Your home is secured"
        leftAligned
        right={
          <Pressable style={styles.bellButton} onPress={() => {}}>
            <HOME_ASSETS.notification width={20} height={20} />
          </Pressable>
        }
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.segmentRow}>
          <Pressable
            onPress={goActiveMode}
            style={[
              styles.segmentBtn,
              mode === 'active' && styles.segmentBtnActive,
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                mode === 'active' && styles.segmentTextActive,
              ]}
            >
              Active
            </Text>
          </Pressable>

          <Pressable
            onPress={goAwayMode}
            style={[
              styles.segmentBtn,
              mode === 'away' && styles.segmentBtnActive,
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                mode === 'away' && styles.segmentTextActive,
              ]}
            >
              Away
            </Text>
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>Live Feed</Text>

        <Pressable style={styles.liveCard} onPress={goLiveFeed}>
          <View style={styles.liveIconWrap}>
            <HOME_ASSETS.liveFeed width="100%" height="100%" />
          </View>
          <Text style={styles.liveText}>Live Feed</Text>
          <HOME_ASSETS.chevronRight
            width={styles.liveChevron.width}
            height={styles.liveChevron.height}
          />
        </Pressable>

        {visitorAtDoor ? (
          <View style={styles.visitorCard}>
            <View style={styles.visitorTop}>
              <View style={styles.visitorAvatar} />
              <View style={styles.visitorInfo}>
                <Text style={styles.visitorTitle}>{visitorAtDoor.title}</Text>
                <Pressable onPress={goVisitorDetails} style={styles.visitorDetailBtn}>
                  <Text style={styles.visitorDetailText}>{visitorAtDoor.subtitle}</Text>
                </Pressable>
                {visitorAtDoor.hint ? (
                  <Text numberOfLines={1} style={styles.visitorHint}>
                    {visitorAtDoor.hint}
                  </Text>
                ) : null}
              </View>

              <View style={styles.pendingPill}>
                <Text style={styles.pendingText}>Pending</Text>
              </View>
            </View>

            <View style={styles.visitorActions}>
              <Pressable
                onPress={goDeliveryApproved}
                style={[styles.actionButton, styles.approveButton]}
              >
                <Text style={styles.approveText}>Approve</Text>
              </Pressable>

              <Pressable
                onPress={goDeliveryRejected}
                style={[styles.actionButton, styles.denyButton]}
              >
                <Text style={styles.denyText}>Deny</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <Text style={styles.sectionTitle}>Quick Actions</Text>

        <View style={styles.quickGrid}>
          {quickActions.map(item => {
            const Icon = item.icon;
            return (
              <Pressable key={item.id} style={styles.quickCard} onPress={item.onPress}>
                <View style={[styles.quickIconWrap, { backgroundColor: item.iconBg }]}>
                  <Icon width={item.iconSize ?? 24} height={item.iconSize ?? 24} />
                </View>
                <Text style={styles.quickTitle}>{item.title}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.recentHeader}>
          <Text style={styles.sectionTitle}>Recent Activity</Text>
          {homeActivity.length > 0 ? (
            <Pressable style={styles.viewAllBtn} onPress={goDeliveryHistory}>
              <Text style={styles.viewAllText}>View All</Text>
              <HOME_ASSETS.chevronRight
                width={styles.viewAllChevron.width}
                height={styles.viewAllChevron.height}
              />
            </Pressable>
          ) : null}
        </View>

        {homeActivity.length > 0 ? (
          <View style={styles.activityList}>
            {homeActivity.map((item, index) => (
              <View
                key={item.id}
                style={[
                  styles.activityItem,
                  index === homeActivity.length - 1 && styles.activityItemLast,
                ]}
              >
                <View style={styles.activityThumb}>
                  {item.image ? (
                    <Image
                      source={item.image}
                      style={styles.activityThumbImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <DeliveryNoPreview
                      width="100%"
                      height="100%"
                      borderRadius={styles.activityThumb.borderRadius as number}
                      compact
                    />
                  )}
                </View>

                <View style={styles.activityBody}>
                  <Text style={styles.activityTitle}>{item.title}</Text>
                  <Text style={styles.activityMeta}>{item.meta}</Text>
                  <View style={styles.activityTimeRow}>
                    <HOME_ASSETS.activityClock
                      width={styles.activityClock.width}
                      height={styles.activityClock.height}
                    />
                    <Text style={styles.activityTime}>{item.time}</Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.recentEmpty}>
            <Text style={styles.recentEmptyText}>No recent activity</Text>
          </View>
        )}

        <View style={styles.bottomSpacer} />
      </ScrollView>

      <Modal
        animationType="fade"
        transparent
        visible={isSimpleModePopupVisible}
        onRequestClose={closeSimpleModePopup}
      >
        <View style={styles.simpleModalOverlay}>
          <View style={styles.simpleModalCard}>
            <Pressable
              onPress={closeSimpleModePopup}
              style={styles.simpleModalClose}
              hitSlop={8}
            >
              <Text style={styles.simpleModalCloseText}>×</Text>
            </Pressable>

            <View style={styles.simpleModalIconWrap}>
              <HOME_ASSETS.notification width={28} height={28} />
            </View>

            <Text style={styles.simpleModalTitle}>{simpleModeCopy.title}</Text>
            <Text style={styles.simpleModalBody}>{simpleModeCopy.message}</Text>

            <Pressable
              onPress={closeSimpleModePopup}
              style={styles.simpleModalButton}
            >
              <Text style={styles.simpleModalButtonText}>
                {simpleModeCopy.close}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function formatHomeTime(value?: string) {
  if (!value) return 'Recently';

  try {
    const date = new Date(value);
    return date.toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return 'Recently';
  }
}

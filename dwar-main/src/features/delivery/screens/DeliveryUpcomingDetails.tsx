import React, {useCallback} from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import {useDeliveryDetails} from '../../../hooks/useDeliverySchedules';
import type {DeliveryStackParamList} from '../../../navigation/tabs/stacks/DeliveryStack';
import type {DeliverySchedule} from '../../../services/api/smsDeliveryService';
import DeliveryNoPreview from '../components/DeliveryNoPreview';
import ArrowLeftSvg from '../../../assets/icons/blue-header/arrow-left.svg';
import YellowStarSvg from '../../../assets/icons/common/yellow-star.svg';
import UserSvg from '../../../assets/icons/common/user.svg';
import EyeSvg from '../../../assets/icons/delivery/eye.svg';
import CheckmarkCircleSvg from '../../../assets/icons/delivery/checkmark-circle-04.svg';
import PackageDetailSvg from '../../../assets/icons/delivery/package-detail.svg';
import NfcCardSvg from '../../../assets/icons/delivery/nfc-card.svg';
import SmartPhoneSvg from '../../../assets/icons/delivery/smart-phone-01.svg';

type Props = NativeStackScreenProps<DeliveryStackParamList, 'DeliveryDetails'>;

export function DeliveryUpcomingDetailsScreen({navigation, route}: Props) {
  const scheduleId = route.params?.scheduleId ?? '';
  const {delivery, loading, error, refresh} = useDeliveryDetails(scheduleId);

  const onRefresh = useCallback(async () => {
    await refresh();
  }, [refresh]);

  const openDialer = useCallback(async (phone: string) => {
    try {
      await Linking.openURL(`tel:${phone}`);
    } catch (linkError) {
      console.warn('[DeliveryUpcomingDetails] Failed to open dialer', linkError);
    }
  }, []);

  const goToHistory = useCallback(() => {
    navigation.getParent()?.getParent?.()?.navigate?.('DeliveryHistory' as never);
  }, [navigation]);

  if (loading) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Loading delivery details...</Text>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.centered}>
        <Text style={styles.errorText}>{error}</Text>
        <Pressable style={styles.retryButton} onPress={refresh}>
          <Text style={styles.retryButtonText}>Try Again</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (!scheduleId || !delivery) {
    return (
      <SafeAreaView style={styles.centered}>
        <Text style={styles.errorText}>Delivery details not available.</Text>
      </SafeAreaView>
    );
  }

  const companyName = formatCompanyName(getDisplayCompany(delivery));
  const partnerName = getPartnerLabel(delivery, companyName);
  const partnerRating = '4.8';
  const statusLabel = getHeroTitle(delivery.currentStatus);
  const paymentLabel = getPaymentLabel(delivery.currentStatus);
  const paymentStyle =
    paymentLabel === 'Already Paid' ? styles.paymentGreen : styles.paymentDefault;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={false} onRefresh={onRefresh} tintColor="#2563EB" />
        }>
        <View style={styles.hero}>
          {getScheduleImageUrl(delivery) ? (
            <Image
              source={{uri: getScheduleImageUrl(delivery)!}}
              style={styles.heroImage}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.heroPlaceholder}>
              <DeliveryNoPreview hero />
            </View>
          )}
          <View style={styles.heroOverlay} />

          <View style={styles.heroTop}>
            <Pressable style={styles.backBtn} onPress={() => navigation.goBack()}>
              <ArrowLeftSvg width={20} height={20} />
            </Pressable>
            <View />
          </View>

          {isLiveStatus(delivery.currentStatus) ? (
            <View style={styles.livePill}>
              <Text style={styles.liveText}>LIVE</Text>
            </View>
          ) : null}

          <View style={styles.heroBody}>
            <Text style={styles.heroTitle}>{statusLabel}</Text>
            <Text style={styles.heroSubtitle}>Please check details of your package</Text>
          </View>
        </View>

        <View style={styles.body}>
          <View style={styles.card}>
            <View style={styles.sectionTitleRow}>
              <View style={styles.sectionIconWrap}>
                <PackageDetailSvg width={styles.sectionIcon.width} height={styles.sectionIcon.height} />
              </View>
              <Text style={styles.sectionTitle}>Package Details</Text>
            </View>

            <DetailRow
              label="OTP"
              value={delivery.otpCode || delivery.latestSmsId?.extractedData?.otpCode || '--'}
            />
            <DetailRow label="Order ID" value={getDetailOrderId(delivery)} />
            <DetailRow label="Payment" value={paymentLabel} valueStyle={paymentStyle} />
            <DetailRow label="Company name" value={companyName} />
          </View>

          <Text style={styles.sectionHeading}>Delivery Partner</Text>

          <View style={styles.card}>
            <View style={styles.partnerRow}>
              <View style={styles.partnerAvatar}>
                <UserSvg width={28} height={28} />
              </View>

              <View style={styles.partnerBody}>
                <Text style={styles.partnerName}>{partnerName}</Text>

                <View style={styles.partnerMetaRow}>
                  <Text style={styles.partnerCompany}>{companyName}</Text>
                  <Text style={styles.partnerBullet}>•</Text>
                  <YellowStarSvg width={12} height={12} />
                  <Text style={styles.partnerRating}>{partnerRating}</Text>
                </View>

                <Text style={styles.partnerService}>{delivery.sellerName || companyName}</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <Pressable
              onPress={() => {
                if (delivery.riderPhone) {
                  openDialer(delivery.riderPhone);
                }
              }}
              disabled={!delivery.riderPhone}
              style={styles.verifiedRow}>
              <CheckmarkCircleSvg width={styles.verifiedIcon.width} height={styles.verifiedIcon.height} />
              <Text style={styles.verifiedText}>Verified {companyName} delivery partner</Text>
            </Pressable>
          </View>

          <Text style={styles.sectionHeading}>Choose Verification Method</Text>

          <View style={styles.methodsRow}>
            <View style={[styles.methodCard, styles.methodCardActive]}>
              <View style={styles.methodIconWrap}>
                <NfcCardSvg width={styles.methodIcon.width} height={styles.methodIcon.height} />
              </View>
              <View>
                <Text style={styles.methodTitle}>Tap NFC Card</Text>
                <Text style={styles.methodSubtitle}>Quick & secure</Text>
              </View>
            </View>

            <View style={styles.methodCard}>
              <View style={styles.methodIconWrap}>
                <SmartPhoneSvg width={styles.methodIcon.width} height={styles.methodIcon.height} />
              </View>
              <View>
                <Text style={styles.methodTitle}>Approve via App</Text>
                <Text style={styles.methodSubtitle}>Remote approval</Text>
              </View>
            </View>
          </View>

          <Pressable style={styles.historyBtn} onPress={goToHistory}>
            <EyeSvg width={styles.historyIcon.width} height={styles.historyIcon.height} />
            <Text style={styles.historyText}>View History</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function DetailRow({
  label,
  value,
  valueStyle,
}: {
  label: string;
  value: string;
  valueStyle?: object;
}) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={[styles.detailValue, valueStyle]}>{value}</Text>
    </View>
  );
}

function formatCompanyName(value: string): string {
  if (!value || value === 'unknown') {
    return 'Delivery';
  }
  return value
    .split(/[_\s]+/)
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function extractCompanyFromRawText(rawText?: string): string {
  const text = String(rawText || '');
  const prefixed = text.match(/^([A-Za-z][A-Za-z0-9 &.-]{2,40})\s*:/)?.[1]?.trim();
  if (prefixed) {
    return prefixed.toLowerCase().replace(/\s+/g, '_');
  }
  const partner = text.match(/\bDelivery Partner\s*:\s*([A-Za-z][A-Za-z0-9 &.-]{2,40})\b/i)?.[1]?.trim();
  if (partner) {
    return partner.toLowerCase().replace(/\s+/g, '_');
  }
  return '';
}

function getDisplayCompany(delivery: DeliverySchedule): string {
  return extractCompanyFromRawText(delivery.latestSmsId?.rawText) || delivery.deliveryCompany || 'unknown';
}

function getPartnerLabel(delivery: DeliverySchedule, companyName: string): string {
  const explicitPartner =
    delivery.latestSmsId?.rawText?.match(/\bDelivery Partner\s*:\s*([A-Za-z][A-Za-z0-9 &.-]{2,40})\b/i)?.[1]?.trim() || '';
  return delivery.riderName || delivery.latestSmsId?.extractedData?.riderName || explicitPartner || `${companyName} Partner`;
}

function getHeroTitle(status: string): string {
  const statusMap: Record<string, string> = {
    initiated: 'Delivery initiated',
    arriving_soon: 'Arriving soon',
    out_for_delivery: 'Upcoming delivery',
    upon_arrival: 'Upcoming delivery',
    delivered: 'Delivered package',
    failed: 'Delivery update',
  };
  return statusMap[status] || 'Delivery update';
}

function getPaymentLabel(status: string): string {
  if (status === 'failed') return 'Status changed';
  return 'Already Paid';
}

function getDetailOrderId(delivery: DeliverySchedule): string {
  const hintedOrderId = delivery.orderHint || delivery.latestSmsId?.extractedData?.orderHint;
  if (hintedOrderId) {
    return `#${hintedOrderId}`;
  }

  if (!delivery.referenceId || delivery.referenceId.startsWith('provisional:')) {
    return '--';
  }

  return `#${delivery.referenceId}`;
}

function getScheduleImageUrl(delivery: DeliverySchedule): string {
  return (
    delivery.imageUrl ||
    delivery.thumbnailUrl ||
    delivery.latestSmsId?.extractedData?.imageUrl ||
    delivery.latestSmsId?.extractedData?.thumbnailUrl ||
    ''
  );
}

function isLiveStatus(status: string): boolean {
  return ['initiated', 'arriving_soon', 'out_for_delivery', 'upon_arrival'].includes(status);
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F7F7F8',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: '#F7F7F8',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: '600',
    color: '#5B616B',
  },
  errorText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#D32F2F',
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 14,
    backgroundColor: '#2563EB',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  hero: {
    height: 244,
    justifyContent: 'space-between',
    backgroundColor: '#D9C5A6',
  },
  heroImage: {
    ...StyleSheet.absoluteFillObject,
    width: undefined,
    height: undefined,
  },
  heroPlaceholder: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: '#C7A77B',
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.34)',
  },
  heroTop: {
    paddingTop: 34,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  livePill: {
    alignSelf: 'flex-start',
    marginLeft: 16,
    marginTop: 4,
    minHeight: 22,
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: '#FF3B30',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroBody: {
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  heroTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroSubtitle: {
    marginTop: 6,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.92)',
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 24,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 16,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  sectionIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#EEF4FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionIcon: {
    width: 18,
    height: 18,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#202124',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  detailLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#4B4E53',
  },
  detailValue: {
    flexShrink: 1,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '700',
    color: '#202124',
  },
  paymentGreen: {
    color: '#22C55E',
  },
  paymentDefault: {
    color: '#202124',
  },
  sectionHeading: {
    marginTop: 18,
    marginBottom: 10,
    fontSize: 15,
    fontWeight: '800',
    color: '#202124',
  },
  partnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  partnerAvatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#3167EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  partnerBody: {
    flex: 1,
    marginLeft: 12,
  },
  partnerName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#202124',
  },
  partnerMetaRow: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'wrap',
  },
  partnerCompany: {
    fontSize: 11,
    fontWeight: '500',
    color: '#44474D',
  },
  partnerBullet: {
    fontSize: 10,
    color: '#44474D',
  },
  partnerRating: {
    fontSize: 11,
    fontWeight: '600',
    color: '#202124',
  },
  partnerService: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: '500',
    color: '#44474D',
  },
  divider: {
    marginTop: 14,
    marginBottom: 14,
    height: 1,
    backgroundColor: '#E5E7EB',
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  verifiedIcon: {
    width: 20,
    height: 20,
  },
  verifiedText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#2563EB',
  },
  methodsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  methodCard: {
    flex: 1,
    minHeight: 150,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 18,
    justifyContent: 'space-between',
  },
  methodCardActive: {
    borderColor: '#2563EB',
    backgroundColor: '#FBFDFF',
  },
  methodIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#EEF4FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodIcon: {
    width: 22,
    height: 22,
  },
  methodTitle: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: '700',
    color: '#202124',
  },
  methodSubtitle: {
    marginTop: 6,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '500',
    color: '#71717A',
  },
  historyBtn: {
    marginTop: 16,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#F1F1F1',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  historyIcon: {
    width: 20,
    height: 20,
  },
  historyText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#202124',
  },
});

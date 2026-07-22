import React, { useEffect, useMemo, useState } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Image,
  Modal,
  TouchableWithoutFeedback,
  useWindowDimensions,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { RootStackParamList } from '../../../navigation/RootNavigator';
import BlueHeader from '../../../components/layout/BlueHeader';
import { API_BASE_URL } from '../../../config/env';
import {
  type DeliveryHistoryItem as ApiDeliveryHistoryItem,
} from '../../../services/api/DeliveryHistoryApi';
import { prefetchRemoteImages } from '../../../services/storage/imagePrefetch';
import { useDeliverySchedules } from '../../../hooks/useDeliverySchedules';
import type { DeliverySchedule } from '../../../services/api/smsDeliveryService';
import DeliveryNoPreview from '../components/DeliveryNoPreview';

type Props = NativeStackScreenProps<RootStackParamList, 'DeliveryHistory'>;

type FilterOption = 'ALL' | 'Delivered' | 'Rejected';

type DeliveryItem =
  | {
      id: string;
      type: 'delivered';
      productTitle: string;
      orderId: string;
      date: string;
      time: string;
      verificationCode: string;
      courierName: string;
      companyName: string;
      rating: string;
      imageSource:
        | { type: 'local'; value: any }
        | { type: 'remote'; value: string }
        | null;
      avatarSource:
        | { type: 'local'; value: any }
        | { type: 'remote'; value: string }
        | null;
      status: 'Delivered';
    }
  | {
      id: string;
      type: 'rejected';
      productTitle: string;
      orderId: string;
      price: string;
      date: string;
      time: string;
      verificationCode: string;
      reason: string;
      imageSource:
        | { type: 'local'; value: any }
        | { type: 'remote'; value: string }
        | null;
      status: 'Rejected';
    };

function getApiFilterFromUi(
  filter: FilterOption,
): 'all' | 'delivered' | 'rejected' {
  if (filter === 'Delivered') return 'delivered';
  if (filter === 'Rejected') return 'rejected';
  return 'all';
}

function normalizeOrderId(orderId?: string) {
  if (!orderId) return '';
  return orderId.startsWith('#') ? orderId : `#${orderId}`;
}

function getFallbackProductImage() {
  return null;
}

function getFallbackAvatarImage() {
  return require('../../../assets/images/delivery-history/user-1.png');
}

function buildOpenableUrl(pathOrUrl?: string) {
  if (!pathOrUrl) return '';

  if (
    pathOrUrl.startsWith('http://') ||
    pathOrUrl.startsWith('https://') ||
    pathOrUrl.startsWith('mailto:') ||
    pathOrUrl.startsWith('tel:')
  ) {
    return pathOrUrl;
  }

  return `${API_BASE_URL}${pathOrUrl}`;
}

function formatHistoryDate(value?: string) {
  if (!value) return '--';
  try {
    return new Date(value).toLocaleDateString('en-IN', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '--';
  }
}

function formatHistoryTime(value?: string) {
  if (!value) return '--';
  try {
    return new Date(value).toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '--';
  }
}

function formatCompanyName(value?: string) {
  if (!value) return 'Delivery';
  return value
    .split(/[_\s]+/)
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function mapApiItemToUiItem(item: ApiDeliveryHistoryItem): DeliveryItem {
  const imageSource = item.thumbnailUrl
    ? { type: 'remote' as const, value: buildOpenableUrl(item.thumbnailUrl) }
    : { type: 'local' as const, value: getFallbackProductImage() };

  if (item.status === 'rejected') {
    return {
      id: item.id,
      type: 'rejected',
      productTitle: item.title,
      orderId: normalizeOrderId(item.orderId),
      price: '-',
      date: item.dateLabel,
      time: item.timeLabel,
      verificationCode: item.verificationCode || '...',
      reason: item.rejection?.reason || 'Not provided',
      imageSource,
      status: 'Rejected',
    };
  }

  return {
    id: item.id,
    type: 'delivered',
    productTitle: item.title,
    orderId: normalizeOrderId(item.orderId),
    date: item.dateLabel,
    time: item.timeLabel,
    verificationCode: item.verificationCode || '-',
    courierName: item.partner?.name || item.partnerName || 'Delivery Partner',
    companyName: item.partner?.company || item.company || 'Company',
    rating:
      item.partner?.rating != null
        ? String(item.partner.rating)
        : item.rating != null
          ? String(item.rating)
          : '-',
    imageSource,
    avatarSource: { type: 'local', value: getFallbackAvatarImage() },
    status: 'Delivered',
  };
}

function mapScheduleToUiItem(item: DeliverySchedule): DeliveryItem {
  const verificationCode =
    item.otpCode || item.latestSmsId?.extractedData?.otpCode || '-';
  const dateValue = item.completedAt || item.updatedAt || item.createdAt;
  const date = formatHistoryDate(dateValue);
  const time = formatHistoryTime(dateValue);
  const productTitle =
    item.productSummary || item.sellerName || item.referenceId || 'Delivery';
  const orderId = normalizeOrderId(item.orderHint || item.referenceId || item.awbNumber || '');
  const imageUrl =
    item.imageUrl ||
    item.thumbnailUrl ||
    item.latestSmsId?.extractedData?.imageUrl ||
    item.latestSmsId?.extractedData?.thumbnailUrl ||
    '';

  if (item.currentStatus === 'failed') {
    return {
      id: item._id,
      type: 'rejected',
      productTitle,
      orderId,
      price: '-',
      date,
      time,
      verificationCode,
      reason: 'Rejected from app',
      imageSource: imageUrl
        ? { type: 'remote', value: imageUrl }
        : null,
      status: 'Rejected',
    };
  }

  return {
    id: item._id,
    type: 'delivered',
    productTitle,
    orderId,
    date,
    time,
    verificationCode,
    courierName: item.riderName || 'Delivery Partner',
    companyName: item.sellerName || formatCompanyName(item.deliveryCompany),
    rating: '4.8',
    imageSource: imageUrl
      ? { type: 'remote', value: imageUrl }
      : null,
    avatarSource: { type: 'local', value: getFallbackAvatarImage() },
    status: 'Delivered',
  };
}

export default function DeliveryHistory({ navigation }: Props) {
  const { width } = useWindowDimensions();
  const isCompact = width < 360;

  const [selectedFilter, setSelectedFilter] = useState<FilterOption>('ALL');
  const [filterOpen, setFilterOpen] = useState(false);
  const { history, refresh } = useDeliverySchedules();

  const isListLoading = history.loading;
  const isListFetching = false;
  const listError = history.error;

  const isProofLoading = false;
  const isRecordingLoading = false;

  const summary = useMemo(() => {
    const delivered = history.data.filter(item => item.currentStatus === 'delivered').length;
    const rejected = history.data.filter(item => item.currentStatus === 'failed').length;
    return {
      total: history.data.length,
      successful: delivered,
      delivered,
      rejected,
    };
  }, [history.data]);

  const filterOptions = useMemo<FilterOption[]>(
    () => ['ALL', 'Delivered', 'Rejected'],
    [],
  );

  const items = useMemo<DeliveryItem[]>(() => {
    const filtered = history.data.filter(item => {
      if (selectedFilter === 'Delivered') return item.currentStatus === 'delivered';
      if (selectedFilter === 'Rejected') return item.currentStatus === 'failed';
      return true;
    });

    return filtered.map(mapScheduleToUiItem);
  }, [history.data, selectedFilter]);

  useEffect(() => {
    const urls = items.flatMap(item => {
      const imageUrl =
        item.imageSource?.type === 'remote' ? item.imageSource.value : null;
      const avatarUrl =
        item.type === 'delivered' && item.avatarSource?.type === 'remote'
          ? item.avatarSource.value
          : null;

      return [imageUrl, avatarUrl];
    });

    prefetchRemoteImages(urls);
  }, [items]);

  const onViewRecording = async (id: string) => {
    void id;
    Alert.alert('Recording unavailable', 'Recording is not available for SMS schedules yet.');
  };

  const onDownloadProof = async (id: string) => {
    void id;
    Alert.alert('Proof unavailable', 'Proof is not available for SMS schedules yet.');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <BlueHeader
        title="Delivery History"
        subtitle="View all your post deliveries"
        onBackPress={() => navigation.goBack()}
        compact
      />

      {isListLoading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#2563EB" />
          <Text style={styles.stateText}>Loading delivery history...</Text>
        </View>
      ) : listError ? (
        <View style={styles.centerState}>
          <Text style={styles.errorTitle}>Could not load delivery history</Text>
          <Text style={styles.stateText}>
            Please try again after some time.
          </Text>
          <Pressable style={styles.retryBtn} onPress={() => refresh(true)}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.content,
            isCompact && styles.contentCompact,
          ]}
          showsVerticalScrollIndicator={false}
        >
          {isListFetching && (
            <Text style={styles.refreshingText}>Refreshing data...</Text>
          )}

          <View style={styles.summaryRow}>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryValue}>{summary.total}</Text>
              <Text style={styles.summaryLabel}>Total</Text>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.summaryValue}>{summary.successful}</Text>
              <Text style={styles.summaryLabel}>Successful</Text>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.summaryValue}>{summary.rejected}</Text>
              <Text style={styles.summaryLabel}>Rejected</Text>
            </View>
          </View>

          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>Order Summary</Text>

            <Pressable
              style={styles.filterBtn}
              onPress={() => setFilterOpen(true)}
            >
              <Text style={styles.filterBtnText}>{selectedFilter}</Text>
              <Image
                source={require('../../../assets/icons/common/chevron-down.png')}
                style={styles.filterChevron}
                resizeMode="contain"
              />
            </Pressable>
          </View>

          <View style={styles.cardsWrap}>
            {items.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No delivery history found</Text>
                <Text style={styles.emptySub}>
                  There are no deliveries for the selected filter.
                </Text>
              </View>
            ) : (
              items.map(item =>
                item.type === 'delivered' ? (
                  <View key={item.id} style={styles.card}>
                    <View style={styles.topBlock}>
                      {item.imageSource ? (
                        <Image
                          source={
                            item.imageSource.type === 'remote'
                              ? { uri: item.imageSource.value }
                              : item.imageSource.value
                          }
                          style={styles.productImage}
                          resizeMode="cover"
                          fadeDuration={0}
                        />
                      ) : (
                        <DeliveryNoPreview
                          width={72}
                          height={72}
                          borderRadius={10}
                        />
                      )}

                      <View style={styles.topInfo}>
                        <View style={styles.topTitleRow}>
                          <View style={styles.flexOne}>
                            <Text style={styles.productTitle}>
                              {item.productTitle}
                            </Text>
                            <Text style={styles.orderId}>{item.orderId}</Text>
                          </View>

                          <View style={styles.deliveredBadge}>
                            <Text style={styles.deliveredBadgeText}>
                              {item.status}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.metaGrid}>
                          <View style={styles.metaCol}>
                            <Text style={styles.metaLabel}>Date</Text>
                            <Text style={styles.metaValue}>{item.date}</Text>
                          </View>

                          <View style={styles.metaCol}>
                            <Text style={styles.metaLabel}>
                              Verification Code
                            </Text>
                            <Text style={styles.metaValue}>
                              {item.verificationCode}
                            </Text>
                          </View>

                          <View style={styles.metaCol}>
                            <Text style={styles.metaLabel}>Time</Text>
                            <Text style={styles.metaValue}>{item.time}</Text>
                          </View>
                        </View>
                      </View>
                    </View>

                    <View style={styles.divider} />

                    <View style={styles.partnerRow}>
                      <Image
                        source={
                          item.avatarSource?.type === 'remote'
                            ? { uri: item.avatarSource.value }
                            : item.avatarSource?.value
                        }
                        style={styles.partnerAvatar}
                        resizeMode="cover"
                        fadeDuration={0}
                      />

                      <View style={styles.partnerInfo}>
                        <Text style={styles.partnerName}>
                          {item.courierName}
                        </Text>
                        <Text style={styles.partnerSub}>
                          {item.companyName} | Rating {item.rating}
                        </Text>
                        <Text style={styles.partnerDelivery}>Delivery</Text>
                      </View>
                    </View>

                    <View style={styles.actionRow}>
                      <Pressable
                        style={[styles.actionBtn, styles.neutralBtn]}
                        onPress={() => onViewRecording(item.id)}
                        disabled={isRecordingLoading}
                      >
                        <Text style={styles.neutralBtnText}>
                          {isRecordingLoading ? 'Opening...' : 'View Recording'}
                        </Text>
                      </Pressable>

                      <Pressable
                        style={[styles.actionBtn, styles.neutralBtn]}
                        onPress={() => onDownloadProof(item.id)}
                        disabled={isProofLoading}
                      >
                        <Text style={styles.neutralBtnText}>
                          {isProofLoading ? 'Preparing...' : 'Download Proof'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <View key={item.id} style={[styles.card, styles.rejectedCard]}>
                    <View style={styles.topBlock}>
                      {item.imageSource ? (
                        <Image
                          source={
                            item.imageSource.type === 'remote'
                              ? { uri: item.imageSource.value }
                              : item.imageSource.value
                          }
                          style={styles.productImage}
                          resizeMode="cover"
                          fadeDuration={0}
                        />
                      ) : (
                        <DeliveryNoPreview
                          width={72}
                          height={72}
                          borderRadius={10}
                        />
                      )}

                      <View style={styles.topInfo}>
                        <View style={styles.topTitleRow}>
                          <View style={styles.flexOne}>
                            <Text style={styles.productTitle}>
                              {item.productTitle}
                            </Text>
                            <Text style={styles.orderId}>{item.orderId}</Text>
                          </View>

                          <View style={styles.rejectedBadge}>
                            <Text style={styles.rejectedBadgeText}>
                              {item.status}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.metaGrid}>
                          <View style={styles.metaCol}>
                            <Text style={styles.metaLabel}>Price</Text>
                            <Text style={styles.metaValue}>{item.price}</Text>
                          </View>

                          <View style={styles.metaCol}>
                            <Text style={styles.metaLabel}>Date</Text>
                            <Text style={styles.metaValue}>{item.date}</Text>
                          </View>

                          <View style={styles.metaCol}>
                            <Text style={styles.metaLabel}>Time</Text>
                            <Text style={styles.metaValue}>{item.time}</Text>
                          </View>

                          <View style={styles.metaCol}>
                            <Text style={styles.metaLabel}>
                              Verification Code
                            </Text>
                            <Text style={styles.metaValue}>
                              {item.verificationCode}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>

                    <View style={styles.reasonBox}>
                      <Text style={styles.reasonText}>
                        <Text style={styles.reasonBold}>Reason - </Text>
                        {item.reason}
                      </Text>
                    </View>

                    <View style={styles.actionRow}>
                      <Pressable
                        style={[styles.actionBtn, styles.neutralBtn]}
                        onPress={() => onViewRecording(item.id)}
                        disabled={isRecordingLoading}
                      >
                        <Text style={styles.neutralBtnText}>
                          {isRecordingLoading ? 'Opening...' : 'View Recording'}
                        </Text>
                      </Pressable>

                      <Pressable
                        style={[styles.actionBtn, styles.neutralBtn]}
                        onPress={() => onDownloadProof(item.id)}
                        disabled={isProofLoading}
                      >
                        <Text style={styles.neutralBtnText}>
                          {isProofLoading ? 'Preparing...' : 'Download Proof'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ),
              )
            )}
          </View>

          <View style={styles.bottomSpacer} />
        </ScrollView>
      )}

      <FilterDropdownModal
        visible={filterOpen}
        selectedValue={selectedFilter}
        options={filterOptions}
        onClose={() => setFilterOpen(false)}
        onSelect={value => {
          setSelectedFilter(value as FilterOption);
          setFilterOpen(false);
        }}
      />
    </SafeAreaView>
  );
}

type FilterDropdownModalProps = {
  visible: boolean;
  selectedValue: string;
  options: string[];
  onClose: () => void;
  onSelect: (value: string) => void;
};

function FilterDropdownModal({
  visible,
  selectedValue,
  options,
  onClose,
  onSelect,
}: FilterDropdownModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.modalOverlay}>
          <TouchableWithoutFeedback>
            <View style={styles.dropdownSheet}>
              {options.map(option => {
                const isSelected = option === selectedValue;

                return (
                  <Pressable
                    key={option}
                    style={[
                      styles.dropdownItem,
                      isSelected && styles.dropdownItemSelected,
                    ]}
                    onPress={() => onSelect(option)}
                  >
                    <Text
                      style={[
                        styles.dropdownItemText,
                        isSelected && styles.dropdownItemTextSelected,
                      ]}
                    >
                      {option}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },

  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },

  errorTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 8,
    textAlign: 'center',
  },

  stateText: {
    marginTop: 10,
    fontSize: 14,
    lineHeight: 22,
    fontWeight: '500',
    color: '#6B7280',
    textAlign: 'center',
  },

  retryBtn: {
    marginTop: 16,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: '#DBEAFE',
  },

  retryText: {
    color: '#1D4ED8',
    fontWeight: '800',
  },

  refreshingText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2563EB',
    marginHorizontal: 2,
  },

  content: {
    padding: 16,
    gap: 16,
  },

  contentCompact: {
    padding: 12,
  },

  summaryRow: {
    flexDirection: 'row',
    gap: 10,
  },

  summaryCard: {
    flex: 1,
    minHeight: 92,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 12,
  },

  summaryValue: {
    fontSize: 24,
    fontWeight: '900',
    color: '#111827',
  },

  summaryLabel: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '600',
    color: '#4B5563',
    textAlign: 'center',
  },

  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#111827',
  },

  filterBtn: {
    minWidth: 92,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },

  filterBtnText: {
    color: '#374151',
    fontSize: 13,
    fontWeight: '700',
  },

  filterChevron: {
    width: 14,
    height: 14,
  },

  cardsWrap: {
    gap: 14,
  },

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 14,
  },

  rejectedCard: {
    borderColor: '#FCA5A5',
  },

  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 20,
    alignItems: 'center',
  },

  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 8,
    textAlign: 'center',
  },

  emptySub: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: '500',
    color: '#6B7280',
    textAlign: 'center',
  },

  topBlock: {
    flexDirection: 'row',
    gap: 12,
  },

  productImage: {
    width: 72,
    height: 72,
    borderRadius: 10,
    backgroundColor: '#E5E7EB',
  },

  topInfo: {
    flex: 1,
  },

  topTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },

  flexOne: {
    flex: 1,
  },

  productTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '800',
    color: '#111827',
  },

  orderId: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: '600',
    color: '#4B5563',
  },

  deliveredBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#22C55E',
  },

  deliveredBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },

  rejectedBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#DC2626',
  },

  rejectedBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },

  metaGrid: {
    marginTop: 14,
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 12,
  },

  metaCol: {
    width: '50%',
    paddingRight: 10,
  },

  metaLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#4B5563',
  },

  metaValue: {
    marginTop: 4,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
    color: '#111827',
  },

  divider: {
    marginTop: 16,
    marginBottom: 14,
    height: 1,
    backgroundColor: '#E5E7EB',
  },

  partnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  partnerAvatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#DBEAFE',
  },

  partnerInfo: {
    flex: 1,
  },

  partnerName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#111827',
  },

  partnerSub: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: '600',
    color: '#4B5563',
  },

  partnerDelivery: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: '500',
    color: '#4B5563',
  },

  reasonBox: {
    marginTop: 16,
    marginLeft: 84,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#EF4444',
    backgroundColor: '#FFF5F5',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },

  reasonText: {
    color: '#4B5563',
    fontSize: 14,
    lineHeight: 22,
    fontWeight: '500',
  },

  reasonBold: {
    fontWeight: '800',
    color: '#4B5563',
  },

  actionRow: {
    marginTop: 16,
    flexDirection: 'row',
    gap: 12,
  },

  actionBtn: {
    flex: 1,
    height: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  neutralBtn: {
    backgroundColor: '#F3F4F6',
  },

  neutralBtnText: {
    color: '#4B5563',
    fontSize: 15,
    fontWeight: '700',
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.08)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },

  dropdownSheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },

  dropdownItem: {
    minHeight: 50,
    borderRadius: 10,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },

  dropdownItemSelected: {
    backgroundColor: '#F3F4F6',
  },

  dropdownItemText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#111827',
  },

  dropdownItemTextSelected: {
    fontWeight: '700',
  },

  bottomSpacer: {
    height: 14,
  },
});

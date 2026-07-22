import React, { useMemo, useState } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  TextInput,
  Image,
  Modal,
  TouchableWithoutFeedback,
  useWindowDimensions,
  ActivityIndicator,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { HomeStackParamList } from '../../../navigation/tabs/stacks/HomeStack';
import BlueHeader from '../../../components/layout/BlueHeader';
import { API_BASE_URL } from '../../../config/env';
import { useGetDeliveryRecordingsQuery } from '../../../services/api/recordingsApi';
import { useAppSelector } from '../../../store/hooks';
import ChevronDownSvg from '../../../assets/icons/recordings/chevron-down.svg';
import CalendarSvg from '../../../assets/icons/recordings/calendar.svg';

type Props = NativeStackScreenProps<HomeStackParamList, 'DeliveryRecordings'>;

type RecordingStatus = 'Completed' | 'Rejected' | 'Pending';
type TimeFilter = 'Last 7 days' | '15 days' | '30 days';

type RecordingItem = {
  id: string;
  title: string;
  status: RecordingStatus;
  orderId: string;
  dateTime: string;
  companyName: string;
  thumbnail: any;
  duration: string;
};

const STATUS_OPTIONS: RecordingStatus[] = ['Completed', 'Rejected', 'Pending'];
const TIME_OPTIONS: TimeFilter[] = ['Last 7 days', '15 days', '30 days'];

export default function DeliveryRecordings({ navigation }: Props) {
  const { width } = useWindowDimensions();
  const isCompact = width < 360;

  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<
    RecordingStatus | 'All Status'
  >('All Status');
  const [selectedTime, setSelectedTime] = useState<TimeFilter>('Last 7 days');

  const [statusOpen, setStatusOpen] = useState(false);
  const [timeOpen, setTimeOpen] = useState(false);

  const accessToken = useAppSelector((s) => s.auth.accessToken);

  const statusParam =
    selectedStatus === 'All Status'
      ? 'all'
      : selectedStatus === 'Completed'
        ? 'completed'
        : selectedStatus === 'Rejected'
          ? 'rejected'
          : 'pending';

  const daysParam =
    selectedTime === 'Last 7 days' ? 7 : selectedTime === '15 days' ? 15 : 30;

  const { data, isLoading, isFetching } = useGetDeliveryRecordingsQuery({
    status: statusParam as any,
    search: search.trim(),
    days: daysParam as any,
    limit: 50,
    page: 1,
  });

  const recordings = useMemo<RecordingItem[]>(() => {
    const items = data?.items ?? [];
    const formatDuration = (seconds?: number | null) => {
      const s = Math.max(0, Number(seconds || 0));
      if (!s) return '--';
      const m = Math.floor(s / 60);
      const r = Math.floor(s % 60);
      return `${m}:${String(r).padStart(2, '0')}`;
    };

    const authHeaders = accessToken
      ? { Authorization: `Bearer ${String(accessToken).trim()}` }
      : undefined;

    return items.map((item: any) => {
      const statusRaw = String(item.status || '').toLowerCase();
      const status: RecordingStatus =
        statusRaw === 'completed'
          ? 'Completed'
          : statusRaw === 'rejected'
            ? 'Rejected'
            : 'Pending';

      const dateTime = `${item.dateLabel || ''}${item.timeLabel ? `: ${item.timeLabel}` : ''}`.trim();

      const thumb = String(item.thumbnailUrl || '').trim();
      const thumbnail = thumb
        ? {
            uri: thumb.startsWith('http') ? thumb : `${API_BASE_URL}${thumb}`,
            headers: authHeaders,
          }
        : require('../../../assets/images/recording-thumb-1.png');

      return {
        id: String(item.id || ''),
        title: String(item.title || item.orderId || 'Recording'),
        status,
        orderId: String(item.orderId || ''),
        dateTime,
        companyName: String(item.company || ''),
        thumbnail,
        duration: formatDuration(item.durationSeconds ?? null),
      };
    });
  }, [accessToken, data?.items]);

  const filteredRecordings = recordings;

  const totalRecordings = Number(data?.summary?.totalRecordings ?? recordings.length);
  const storageUsed = String(data?.summary?.totalStorageLabel ?? '0 GB');
  const thisMonth = String(data?.summary?.thisMonth ?? 0);

  const onView = (id: string) => {
    navigation.navigate('RecordingDetails', { recordingId: id });
  };

  const onDownload = (id: string) => {
    // later: download/share
  };

  return (
    <SafeAreaView style={styles.safe}>
      <BlueHeader
        title="Delivery Recordings"
        subtitle="Complete video audit trail"
        onBackPress={() => navigation.goBack()}
        compact
        large
      />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          isCompact && styles.contentCompact,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Summary cards */}
        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>{totalRecordings}</Text>
            <Text style={styles.summaryTitle}>Total Recordings</Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>{storageUsed}</Text>
            <Text style={styles.summaryTitle}>Storage Used</Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>{thisMonth}</Text>
            <Text style={styles.summaryTitle}>This month</Text>
          </View>
        </View>

        {/* Filters row */}
        <View style={styles.filtersRow}>
          <View style={styles.searchBox}>
            <Image
              source={require('../../../assets/icons/recordings/search.png')}
              style={styles.searchIcon}
              resizeMode="contain"
            />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="search by"
              placeholderTextColor="#9CA3AF"
              style={styles.searchInput}
            />
          </View>

          <Pressable
            style={styles.dropdownBtn}
            onPress={() => setStatusOpen(true)}
          >
            <Text style={styles.dropdownBtnText}>{selectedStatus}</Text>
            <ChevronDownSvg width={16} height={16} />
          </Pressable>

          <Pressable
            style={styles.iconDropdownBtn}
            onPress={() => setTimeOpen(true)}
          >
            <CalendarSvg width={20} height={20} />
          </Pressable>
        </View>

        {/* Cards */}
        <View style={styles.cardsWrap}>
          {isLoading || isFetching ? (
            <View style={{ paddingVertical: 18 }}>
              <ActivityIndicator color="#2563EB" />
            </View>
          ) : null}

          {filteredRecordings.map(item => (
            <View key={item.id} style={styles.recordCard}>
              <View style={styles.cardHeader}>
                <View style={styles.thumbWrap}>
                  <Image
                    source={item.thumbnail}
                    style={styles.thumbnail}
                    resizeMode="cover"
                  />
                  <Text style={styles.durationText}>{item.duration}</Text>
                </View>

                <View style={styles.cardHeaderInfo}>
                  <Text style={styles.recordTitle}>{item.title}</Text>

                  <View
                    style={[
                      styles.statusBadge,
                      item.status === 'Completed' &&
                        styles.statusBadgeCompleted,
                      item.status === 'Rejected' && styles.statusBadgeRejected,
                      item.status === 'Pending' && styles.statusBadgePending,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusBadgeText,
                        item.status === 'Completed' &&
                          styles.statusTextCompleted,
                        item.status === 'Rejected' && styles.statusTextRejected,
                        item.status === 'Pending' && styles.statusTextPending,
                      ]}
                    >
                      {item.status}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.metaList}>
                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Order ID</Text>
                  <Text style={styles.metaValue}>{item.orderId}</Text>
                </View>

                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Date & Time</Text>
                  <Text style={styles.metaValue}>{item.dateTime}</Text>
                </View>

                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Company name</Text>
                  <Text style={styles.metaValue}>{item.companyName}</Text>
                </View>
              </View>

              <View style={styles.actionRow}>
                <Pressable
                  style={[styles.actionBtn, styles.viewBtn]}
                  onPress={() => onView(item.id)}
                >
                  <Image
                    source={require('../../../assets/icons/recordings/eye.png')}
                    style={styles.actionIcon}
                    resizeMode="contain"
                  />
                  <Text style={styles.viewBtnText}>View</Text>
                </Pressable>

                <Pressable
                  style={[styles.actionBtn, styles.downloadBtn]}
                  onPress={() => onDownload(item.id)}
                >
                  <Image
                    source={require('../../../assets/icons/recordings/download.png')}
                    style={styles.actionIcon}
                    resizeMode="contain"
                  />
                  <Text style={styles.downloadBtnText}>Download</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </View>

        <View style={{ height: 14 }} />
      </ScrollView>

      {/* Status dropdown */}
      <DropdownModal
        visible={statusOpen}
        options={['All Status', ...STATUS_OPTIONS]}
        selectedValue={selectedStatus}
        onClose={() => setStatusOpen(false)}
        onSelect={value => {
          setSelectedStatus(value as RecordingStatus | 'All Status');
          setStatusOpen(false);
        }}
      />

      {/* Time dropdown */}
      <DropdownModal
        visible={timeOpen}
        options={TIME_OPTIONS}
        selectedValue={selectedTime}
        onClose={() => setTimeOpen(false)}
        onSelect={value => {
          setSelectedTime(value as TimeFilter);
          setTimeOpen(false);
        }}
      />
    </SafeAreaView>
  );
}

type DropdownModalProps = {
  visible: boolean;
  options: string[];
  selectedValue: string;
  onSelect: (value: string) => void;
  onClose: () => void;
};

function DropdownModal({
  visible,
  options,
  selectedValue,
  onSelect,
  onClose,
}: DropdownModalProps) {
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

  content: {
    padding: 16,
    gap: 14,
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
    minHeight: 96,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 12,
    paddingVertical: 14,
    justifyContent: 'center',
  },

  summaryValue: {
    fontSize: 20,
    fontWeight: '900',
    color: '#111827',
  },

  summaryTitle: {
    marginTop: 8,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '700',
    color: '#6B7280',
  },

  filtersRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },

  searchBox: {
    flex: 1.2,
    height: 50,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },

  searchIcon: {
    width: 18,
    height: 18,
    marginRight: 8,
  },

  searchInput: {
    flex: 1,
    color: '#111827',
    fontSize: 15,
    fontWeight: '500',
  },

  dropdownBtn: {
    flex: 1,
    height: 50,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  dropdownBtnText: {
    color: '#6B7280',
    fontSize: 15,
    fontWeight: '500',
  },

  dropdownIcon: {
    width: 16,
    height: 16,
  },

  iconDropdownBtn: {
    width: 50,
    height: 50,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },

  iconDropdownImage: {
    width: 20,
    height: 20,
  },

  cardsWrap: {
    gap: 14,
  },

  recordCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 14,
  },

  cardHeader: {
    flexDirection: 'row',
    gap: 12,
  },

  thumbWrap: {
    width: 84,
    height: 84,
    borderRadius: 10,
    overflow: 'hidden',
    position: 'relative',
  },

  thumbnail: {
    width: '100%',
    height: '100%',
  },

  durationText: {
    position: 'absolute',
    right: 6,
    bottom: 4,
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },

  cardHeaderInfo: {
    flex: 1,
    justifyContent: 'flex-start',
  },

  recordTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '900',
    color: '#111827',
  },

  statusBadge: {
    marginTop: 10,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
  },

  statusBadgeCompleted: {
    backgroundColor: '#ECFDF3',
    borderColor: '#BBF7D0',
  },

  statusBadgeRejected: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },

  statusBadgePending: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },

  statusBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },

  statusTextCompleted: {
    color: '#16A34A',
  },

  statusTextRejected: {
    color: '#DC2626',
  },

  statusTextPending: {
    color: '#D97706',
  },

  metaList: {
    marginTop: 16,
    gap: 10,
  },

  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },

  metaLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: '#4B5563',
  },

  metaValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
    color: '#111827',
  },

  actionRow: {
    marginTop: 18,
    flexDirection: 'row',
    gap: 12,
  },

  actionBtn: {
    flex: 1,
    height: 48,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },

  viewBtn: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D1D5DB',
  },

  downloadBtn: {
    backgroundColor: '#FFFFFF',
    borderColor: '#93C5FD',
  },

  actionIcon: {
    width: 18,
    height: 18,
  },

  viewBtnText: {
    color: '#374151',
    fontSize: 15,
    fontWeight: '700',
  },

  downloadBtnText: {
    color: '#2362EB',
    fontSize: 15,
    fontWeight: '700',
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.12)',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },

  dropdownSheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignSelf: 'center',
    width: 260,
  },

  dropdownItem: {
    minHeight: 42,
    borderRadius: 10,
    paddingHorizontal: 12,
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
});

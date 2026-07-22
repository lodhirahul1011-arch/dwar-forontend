import React, {useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableWithoutFeedback,
  View,
} from 'react-native';

import BlueHeader from '../../../components/layout/BlueHeader';
import {
  useGetAnalyticsMonthlyReportQuery,
  type AnalyticsMonthlyReport,
} from '../../../services/api/analyticsApi';
import FilterSvg from '../../../assets/icons/analytis/filter.svg';
import PdfSvg from '../../../assets/icons/analytis/pdf-01.svg';
import ElementsSvg from '../../../assets/icons/analytis/elements.svg';
import ShareSvg from '../../../assets/icons/analytis/elements (1).svg';
import TickSvg from '../../../assets/icons/analytis/tick-02.svg';

type CategoryItem = {
  id: string;
  title: string;
  subtitle: string;
  count: number;
  percent: string;
};

type MemberItem = {
  id: string;
  initials: string;
  name: string;
  meta: string[];
  deliveries: number;
  tone: 'blue' | 'orange' | 'green';
};

type InsightItem = {
  id: string;
  label: string;
  count: number;
};

type CategoryFilter = {
  key: string;
  label: string;
};

const FALLBACK_CATEGORY_ITEMS: CategoryItem[] = [
  {
    id: 'business',
    title: 'Business Deliveries',
    subtitle: 'Textile sample, supplies',
    count: 10,
    percent: '21%',
  },
  {
    id: 'household',
    title: 'Household',
    subtitle: 'Home, kitchen, household',
    count: 10,
    percent: '21%',
  },
  {
    id: 'personal',
    title: 'Personal',
    subtitle: 'Individual Purchases',
    count: 12,
    percent: '21%',
  },
];

const FALLBACK_FAMILY_MEMBERS: MemberItem[] = [
  {
    id: 'rajesh',
    initials: 'RK',
    name: 'Rajesh Kumar',
    meta: ['10 Business', '5 Personal'],
    deliveries: 15,
    tone: 'blue',
  },
  {
    id: 'meena',
    initials: 'M',
    name: 'Meena',
    meta: [],
    deliveries: 12,
    tone: 'orange',
  },
  {
    id: 'brothers-family',
    initials: 'B',
    name: 'Brothers family',
    meta: [],
    deliveries: 8,
    tone: 'green',
  },
  {
    id: 'others',
    initials: 'B',
    name: 'Others',
    meta: [],
    deliveries: 15,
    tone: 'green',
  },
];

const FALLBACK_INSIGHTS: InsightItem[] = [
  {id: 'approve', label: 'Approve this delivery', count: 2},
  {id: 'recording', label: 'Video Recording saved', count: 47},
  {id: 'otp', label: 'COD payments tracked', count: 6},
  {id: 'receipts', label: 'Business receipts generated', count: 10},
];

export default function AnalyticsStack() {
  const [activeMonth, setActiveMonth] = useState<string>(getMonthKey(new Date()));
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  const {data, isLoading, isFetching, isError, refetch} =
    useGetAnalyticsMonthlyReportQuery({
      month: activeMonth,
      category: selectedCategory,
    });

  const report = data ?? null;
  const monthOptions = report?.availableMonths?.length
    ? report.availableMonths
    : [
        {
          key: activeMonth,
          label: formatMonthLabel(new Date()),
        },
      ];

  useEffect(() => {
    if (!report?.availableMonths?.length) return;
    const hasActiveMonth = report.availableMonths.some(item => item.key === activeMonth);
    if (!hasActiveMonth) {
      setActiveMonth(report.availableMonths[report.availableMonths.length - 1]?.key ?? activeMonth);
    }
  }, [activeMonth, report]);

  const categoryFilters = useMemo<CategoryFilter[]>(() => {
    return report?.filters?.availableCategories?.length
      ? report.filters.availableCategories
      : [{key: 'all', label: 'Filter'}];
  }, [report]);

  const activeFilter = useMemo(() => {
    return (
      categoryFilters.find(item => item.key === selectedCategory) ??
      categoryFilters[0] ?? {key: 'all', label: 'Filter'}
    );
  }, [categoryFilters, selectedCategory]);

  const summary = useMemo(() => {
    if (!report) {
      return {
        title: 'Total Deliveries',
        value: 43,
        variance: '12% vs apr',
      };
    }

    return {
      title: 'Total Deliveries',
      value: report.totalDeliveries,
      variance: buildComparisonLabel(report.comparison),
    };
  }, [report]);

  const categoryItems = useMemo(() => {
    if (!report?.categories?.length) {
      if (selectedCategory === 'all') {
        return FALLBACK_CATEGORY_ITEMS;
      }
      return FALLBACK_CATEGORY_ITEMS.filter(item => item.id === selectedCategory);
    }

    const mappedItems = report.categories.map(item => ({
        id: item.key,
        title: item.label,
        subtitle: getCategorySubtitle(item.key),
        count: item.count,
        percent: `${item.percentage}%`,
      }));
    if (selectedCategory === 'all') {
      return mappedItems;
    }
    return mappedItems.filter(item => item.id === selectedCategory);
  }, [report, selectedCategory]);

  const familyMembers = useMemo(() => {
    if (!report?.byFamilyMember?.length) {
      return FALLBACK_FAMILY_MEMBERS;
    }

    const tones: Array<MemberItem['tone']> = ['blue', 'orange', 'green'];

    return report.byFamilyMember.slice(0, 4).map((item, index) => ({
      id: item.memberId,
      initials: getInitials(item.name),
      name: item.name,
      meta: [],
      deliveries: item.count,
      tone: tones[Math.min(index, tones.length - 1)],
    }));
  }, [report]);

  const securityInsights = useMemo(() => {
    if (!report?.securityInsights) {
      return FALLBACK_INSIGHTS;
    }

    return [
      {
        id: 'approve',
        label: 'Approve this delivery',
        count: report.securityInsights.approvedDeliveries,
      },
      {
        id: 'recording',
        label: 'Video Recording saved',
        count: report.securityInsights.videoRecordingsSaved,
      },
      {
        id: 'otp',
        label: 'COD payments tracked',
        count: report.securityInsights.codPaymentsTracked,
      },
      {
        id: 'receipts',
        label: 'Business receipts generated',
        count: report.securityInsights.businessReceiptsGenerated,
      },
    ];
  }, [report]);

  const subtitle = report ? `${report.monthLabel} summary` : 'Monthly summary';

  return (
    <SafeAreaView style={styles.safe} testID="analytics-screen">
      <BlueHeader
        title="Monthly Report"
        subtitle={subtitle}
        compact
        leftAligned
      />

      <View style={styles.monthBand}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.monthRow}>
          {monthOptions.map(item => {
            const isActive = item.key === activeMonth;

            return (
              <Pressable
                key={item.key}
                style={[styles.monthChip, isActive && styles.monthChipActive]}
                onPress={() => setActiveMonth(item.key)}
                testID={isActive ? 'analytics-active-month' : undefined}>
                <Text
                  style={[
                    styles.monthChipText,
                    isActive && styles.monthChipTextActive,
                  ]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        {isLoading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color="#2563EB" />
            <Text style={styles.stateText}>Loading analytics...</Text>
          </View>
        ) : isError ? (
          <View style={styles.centerState}>
            <Text style={styles.stateTitle}>Could not load analytics</Text>
            <Pressable style={styles.retryButton} onPress={() => refetch()}>
              <Text style={styles.retryButtonText}>Retry</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {isFetching ? (
              <Text style={styles.refreshingText}>Refreshing report...</Text>
            ) : null}

            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>{summary.title}</Text>
              <Text style={styles.summaryValue} testID="analytics-delivery-count">
                {summary.value}
              </Text>
              <Text style={styles.summaryTrend}>{summary.variance}</Text>
            </View>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Delivery Categories</Text>

              <Pressable
                style={styles.filterButton}
                onPress={() => setIsFilterOpen(true)}>
                <FilterSvg width={13} height={13} />
                <Text style={styles.filterButtonText}>{activeFilter.label}</Text>
              </Pressable>
            </View>

            <View style={styles.cardGroup}>
              {categoryItems.map(item => (
                <View key={item.id} style={styles.categoryCard}>
                  <View style={styles.categoryImage}>
                    <Text style={styles.categoryImageText}>
                      {getInitials(item.title)}
                    </Text>
                  </View>

                  <View style={styles.categoryBody}>
                    <View style={styles.categoryTopRow}>
                      <Text style={styles.categoryTitle}>{item.title}</Text>
                      <Text style={styles.categoryCount}>{item.count}</Text>
                    </View>

                    <View style={styles.categoryBottomRow}>
                      <Text style={styles.categorySubtitle}>{item.subtitle}</Text>
                      <Text style={styles.categoryPercent}>{item.percent}</Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>

            <Text style={styles.sectionTitle}>By Family Member</Text>

            <View style={styles.memberList}>
              {familyMembers.map(item => (
                <View key={item.id} style={styles.memberRow}>
                  <View style={[styles.memberAvatar, avatarToneStyles[item.tone]]}>
                    <Text
                      style={[
                        styles.memberAvatarText,
                        avatarTextToneStyles[item.tone],
                      ]}>
                      {item.initials}
                    </Text>
                  </View>

                  <View style={styles.memberBody}>
                    <Text style={styles.memberName}>{item.name}</Text>

                    {item.meta.length ? (
                      <View style={styles.memberMetaRow}>
                        {item.meta.map(tag => (
                          <View key={tag} style={styles.memberTag}>
                            <Text style={styles.memberTagText}>{tag}</Text>
                          </View>
                        ))}
                      </View>
                    ) : null}
                  </View>

                  <Text style={styles.memberDeliveryText}>
                    {item.deliveries} Deliveries
                  </Text>
                </View>
              ))}
            </View>

            <Text style={styles.sectionTitle}>Expense Reports</Text>

            <View style={styles.actionsSection}>
              <View style={styles.actionsGrid}>
                <Pressable
                  style={styles.actionCard}>
                  <View style={[styles.actionIconWrap, styles.actionIconBlue]}>
                    <PdfSvg width={18} height={18} />
                  </View>
                  <Text style={styles.actionText}>PDF Report</Text>
                </Pressable>

                <View style={styles.actionCardSpacer} />

                <Pressable
                  style={styles.actionCard}>
                  <View style={[styles.actionIconWrap, styles.actionIconGreen]}>
                    <ElementsSvg width={18} height={18} />
                  </View>
                  <Text style={styles.actionText}>Excel Export</Text>
                </Pressable>
              </View>

              <Pressable
                style={[styles.actionCard, styles.actionCardWide]}>
                <View style={[styles.actionIconWrap, styles.actionIconPurple]}>
                  <ShareSvg width={20} height={20} />
                </View>
                <Text style={styles.actionText}>WhatsApp Share</Text>
              </Pressable>
            </View>

            <View style={styles.insightsCard}>
              <Text style={styles.insightsTitle}>Security Insights</Text>

              {securityInsights.map(item => (
                <View key={item.id} style={styles.insightRow}>
                  <View style={styles.insightLabelRow}>
                    <TickSvg width={14} height={14} />
                    <Text style={styles.insightText}>{item.label}</Text>
                  </View>

                  <Text style={styles.insightCount}>{item.count}</Text>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>

      <Modal visible={isFilterOpen} transparent animationType="fade">
        <TouchableWithoutFeedback onPress={() => setIsFilterOpen(false)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.dropdownSheet}>
                {categoryFilters.map(item => {
                  const isSelected = item.key === selectedCategory;

                  return (
                    <Pressable
                      key={item.key}
                      style={[
                        styles.dropdownItem,
                        isSelected && styles.dropdownItemSelected,
                      ]}
                      onPress={() => {
                        setSelectedCategory(item.key);
                        setIsFilterOpen(false);
                      }}>
                      <Text
                        style={[
                          styles.dropdownItemText,
                          isSelected && styles.dropdownItemTextSelected,
                        ]}>
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </SafeAreaView>
  );
}

function buildComparisonLabel(comparison?: AnalyticsMonthlyReport['comparison']) {
  if (!comparison) return '0% vs prev';

  const label = getComparisonShortMonth(comparison.previousMonthLabel);
  return `${Math.abs(comparison.changePercentage)}% vs ${label}`;
}

function getComparisonShortMonth(value?: string) {
  if (!value) return 'prev';
  const lower = value.toLowerCase();
  if (lower.startsWith('september')) return 'sept';
  return lower.slice(0, 3);
}

function getMonthKey(date: Date) {
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  return `${date.getFullYear()}-${month}`;
}

function formatMonthLabel(date: Date) {
  const month = date.toLocaleDateString('en-US', {month: 'short'});
  const normalizedMonth = month === 'Sep' ? 'Sept' : month;
  return `${normalizedMonth} ${date.getFullYear()}`;
}

function getCategorySubtitle(key: string) {
  if (key === 'business') return 'Textile sample, supplies';
  if (key === 'household') return 'Home, kitchen, household';
  if (key === 'personal') return 'Individual Purchases';
  return 'Other deliveries';
}

function getInitials(name: string) {
  const parts = String(name || 'Others').trim().split(/\s+/);
  const first = parts[0]?.[0] ?? 'O';
  const second = parts[1]?.[0] ?? '';
  return `${first}${second}`.toUpperCase();
}

const avatarToneStyles = StyleSheet.create({
  blue: {
    backgroundColor: '#E0E9FF',
  },
  orange: {
    backgroundColor: '#FFF1E1',
  },
  green: {
    backgroundColor: '#E8F7E8',
  },
});

const avatarTextToneStyles = StyleSheet.create({
  blue: {
    color: '#5B82FF',
  },
  orange: {
    color: '#F0A33B',
  },
  green: {
    color: '#6BBB79',
  },
});

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 28,
  },

  monthBand: {
    backgroundColor: '#2563EB',
    paddingTop: 8,
    paddingBottom: 12,
  },

  monthRow: {
    gap: 10,
    paddingLeft: 10,
    paddingRight: 20,
  },

  monthChip: {
    minWidth: 94,
    height: 31,
    borderRadius: 4,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1F57D6',
  },

  monthChipActive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E0E4F1',
  },

  monthChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  monthChipTextActive: {
    color: '#2A61E8',
  },

  centerState: {
    paddingTop: 80,
    alignItems: 'center',
    justifyContent: 'center',
  },

  stateTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#202228',
    marginBottom: 10,
  },

  stateText: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: '500',
    color: '#5D6270',
  },

  retryButton: {
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: '#DBEAFE',
  },

  retryButtonText: {
    color: '#1D4ED8',
    fontWeight: '800',
  },

  refreshingText: {
    color: '#2563EB',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 10,
  },

  summaryCard: {
    marginTop: 32,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E4EC',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 12,
  },

  summaryLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#444852',
  },

  summaryValue: {
    marginTop: 10,
    fontSize: 47,
    lineHeight: 52,
    fontWeight: '800',
    color: '#21242C',
  },

  summaryTrend: {
    marginTop: 2,
    fontSize: 14,
    fontWeight: '600',
    color: '#2F66F3',
  },

  sectionHeader: {
    marginTop: 28,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#202228',
    marginBottom: 14,
  },

  filterButton: {
    height: 29,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#B9BEC8',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },

  filterButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#40454F',
  },

  cardGroup: {
    gap: 12,
    marginBottom: 22,
  },

  categoryCard: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E4EC',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },

  categoryImage: {
    width: 49,
    height: 49,
    borderRadius: 8,
    backgroundColor: '#F5F7FB',
    alignItems: 'center',
    justifyContent: 'center',
  },

  categoryImageText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#2F66F3',
  },

  categoryBody: {
    flex: 1,
    marginLeft: 10,
  },

  categoryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },

  categoryTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: '#292D35',
  },

  categoryCount: {
    fontSize: 28,
    fontWeight: '800',
    color: '#2F66F3',
  },

  categoryBottomRow: {
    marginTop: 3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },

  categorySubtitle: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
    color: '#5D6270',
  },

  categoryPercent: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5D6270',
  },

  memberList: {
    marginBottom: 24,
  },

  memberRow: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#C9CDD6',
    paddingVertical: 10,
  },

  memberAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  memberAvatarText: {
    fontSize: 16,
    fontWeight: '800',
  },

  memberBody: {
    flex: 1,
    paddingRight: 8,
  },

  memberName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#22242A',
  },

  memberMetaRow: {
    marginTop: 4,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },

  memberTag: {
    borderRadius: 999,
    backgroundColor: '#EFF2F6',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },

  memberTagText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#8690A3',
  },

  memberDeliveryText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#2F66F3',
  },

  actionsSection: {
    marginBottom: 24,
  },

  actionsGrid: {
    flexDirection: 'row',
    alignItems: 'stretch',
    marginBottom: 16,
  },

  actionCard: {
    flex: 1,
    minHeight: 110,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E4EC',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 16,
  },

  actionCardSpacer: {
    width: 16,
  },

  actionCardWide: {
    minHeight: 108,
  },

  actionIconWrap: {
    width: 43,
    height: 43,
    borderRadius: 21.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },

  actionIconBlue: {
    backgroundColor: '#E8F0FF',
  },

  actionIconGreen: {
    backgroundColor: '#EBFAEF',
  },

  actionIconPurple: {
    backgroundColor: '#EEF0FF',
  },

  actionText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#292D35',
    textAlign: 'center',
  },

  insightsCard: {
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#2F66F3',
    backgroundColor: '#EEF3FF',
    paddingHorizontal: 14,
    paddingVertical: 16,
  },

  insightsTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#282D35',
    marginBottom: 8,
  },

  insightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 3,
    gap: 8,
  },

  insightLabelRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },

  insightText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    color: '#30343C',
  },

  insightCount: {
    fontSize: 14,
    fontWeight: '500',
    color: '#202228',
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
    minHeight: 48,
    borderRadius: 10,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },

  dropdownItemSelected: {
    backgroundColor: '#F3F4F6',
  },

  dropdownItemText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#111827',
  },

  dropdownItemTextSelected: {
    fontWeight: '700',
    color: '#2563EB',
  },
});

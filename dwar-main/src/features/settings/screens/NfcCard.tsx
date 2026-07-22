import React, { useMemo, useState } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
  Alert,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { RootStackParamList } from '../../../navigation/RootNavigator';
import BlueHeader from '../../../components/layout/BlueHeader';
import { useAppSelector } from '../../../store/hooks';
import {
  useNfcCardsQuery,
  useNfcCardsOverviewQuery,
  useRegisterNfcCardMutation,
  useRemoveNfcCardMutation,
} from '../../../services/api/nfcApi';

type Props = NativeStackScreenProps<RootStackParamList, 'NfcCard'>;

const NFC_DIGIT_LENGTH = 16;

function sanitizeCardNumber(value: string) {
  return value.replace(/\D/g, '').slice(0, NFC_DIGIT_LENGTH);
}

function formatCardNumber(value: string) {
  const digits = sanitizeCardNumber(value);
  const chunks = digits.match(/.{1,4}/g) ?? [];
  return chunks.join(' ');
}

function formatCardNumberWithMask(value: string) {
  const digits = sanitizeCardNumber(value);
  const masked = `${digits}${'X'.repeat(Math.max(0, NFC_DIGIT_LENGTH - digits.length))}`;
  const chunks = masked.match(/.{1,4}/g) ?? [];
  return chunks.join(' ');
}

export default function NfcCard({ navigation }: Props) {
  const authUser = useAppSelector(state => state.auth.user);
  const registeredUserName = authUser?.name?.trim() || 'Registered User';

  const [addModalVisible, setAddModalVisible] = useState(false);
  const [cardHolderName, setCardHolderName] = useState(registeredUserName);
  const [cardUid, setCardUid] = useState('');

  const {
    data,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useNfcCardsOverviewQuery();
  const {
    data: nfcCardsData,
    isLoading: isCardsListLoading,
    isFetching: isCardsListFetching,
    isError: isCardsListError,
    refetch: refetchCardsList,
  } = useNfcCardsQuery();
  const [registerNfcCard, { isLoading: isRegistering }] = useRegisterNfcCardMutation();
  const [removeNfcCard, { isLoading: isRemoving }] = useRemoveNfcCardMutation();

  const overview = data?.data;
  const fallbackRegisteredCard =
    nfcCardsData?.data.items.find(card => card.status !== 'removed') ?? null;
  const registeredCard = overview?.registeredCard ?? fallbackRegisteredCard;
  const warning = overview?.warning;
  const isCardActive = registeredCard?.status === 'active';

  const addFormError = useMemo(() => {
    if (!cardUid.trim()) {
      return '';
    }

    if (cardUid.trim().length !== NFC_DIGIT_LENGTH) {
      return 'Card number must be exactly 16 digits.';
    }

    return '';
  }, [cardUid]);

  const handleRemoveCard = () => {
    if (!registeredCard?._id || isRemoving) {
      return;
    }

    Alert.alert(
      'Remove Card',
      'Are you sure you want to remove this NFC card?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await removeNfcCard({ cardId: registeredCard._id }).unwrap();
            } catch (error) {
              const message =
                (error as { data?: { message?: string; error?: string } })?.data?.message ||
                (error as { data?: { message?: string; error?: string } })?.data?.error ||
                'Could not remove NFC card. Please try again.';
              Alert.alert('Remove failed', message);
            }
          },
        },
      ],
    );
  };

  const openAddModal = () => {
    setCardHolderName(registeredUserName);
    setCardUid('');
    setAddModalVisible(true);
  };

  const closeAddModal = () => {
    if (isRegistering) return;
    setAddModalVisible(false);
    setCardHolderName(registeredUserName);
    setCardUid('');
  };

  const handleRegisterCard = async () => {
    if (!cardHolderName.trim()) {
      Alert.alert('Invalid details', 'Registered user name is required.');
      return;
    }

    if (addFormError) {
      Alert.alert('Invalid details', addFormError);
      return;
    }

    try {
      await registerNfcCard({
        label: cardHolderName.trim(),
        uid: cardUid.trim(),
        cardType: 'access',
        meta: {
          source: 'settings_nfc',
          registrationMethod: 'manual',
        },
      }).unwrap();
      closeAddModal();
    } catch (error) {
      const message =
        (error as { data?: { message?: string; error?: string } })?.data?.message ||
        (error as { data?: { message?: string; error?: string } })?.data?.error ||
        'Could not register NFC card. Please try again.';
      Alert.alert('Registration failed', message);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <BlueHeader
        title="NFC Card"
        onBackPress={() => navigation.goBack()}
        compact
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {warning ? (
          <View style={styles.infoBanner}>
            <Image
              source={require('../../../assets/icons/common/info.png')}
              style={styles.infoBannerIcon}
              resizeMode="contain"
            />
            <View style={styles.infoBannerTextWrap}>
              <Text style={styles.infoBannerTitle}>{warning.title}</Text>
              <Text style={styles.infoBannerText}>{warning.message}</Text>
            </View>
          </View>
        ) : null}

        <Text style={styles.sectionTitle}>Registered Card</Text>

        {isLoading || isFetching || isCardsListLoading || isCardsListFetching ? (
          <View style={styles.emptyCard}>
            <ActivityIndicator color="#2362EB" />
            <Text style={styles.emptySub}>Loading NFC card details...</Text>
          </View>
        ) : isError || isCardsListError ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Could not load NFC card</Text>
            <Text style={styles.emptySub}>
              We could not fetch your NFC card details right now.
            </Text>
            <Pressable
              style={styles.addCardBtn}
              onPress={() => {
                refetch();
                refetchCardsList();
              }}
            >
              <Text style={styles.addCardBtnText}>Retry</Text>
            </Pressable>
          </View>
        ) : registeredCard ? (
          <>
            <View style={styles.nfcCard}>
              <View style={styles.cardTopRow}>
                <View>
                  <Text style={styles.cardTopLabel}>NFC Access Card</Text>
                  <Text style={styles.cardTitle}>{registeredCard.label}</Text>
                </View>

                <View style={styles.cardIconWrap}>
                  <Image
                    source={require('../../../assets/icons/common/nfc-card.png')}
                    style={styles.cardTopIcon}
                    resizeMode="contain"
                  />
                </View>
              </View>

              <View style={styles.cardBlock}>
                <Text style={styles.cardSmallLabel}>Card Number</Text>
                <Text style={styles.cardNumber}>{registeredCard.serialMasked}</Text>
              </View>

              <View style={styles.cardBottomRow}>
                <View>
                  <Text style={styles.cardSmallLabel}>Added On</Text>
                  <Text style={styles.cardDate}>{registeredCard.addedOnLabel}</Text>
                </View>

                <View
                  style={[
                    styles.activeBadge,
                    !isCardActive && styles.inactiveBadge,
                  ]}
                >
                  <Text
                    style={[
                      styles.activeBadgeText,
                      !isCardActive && styles.inactiveBadgeText,
                    ]}
                  >
                    {registeredCard.statusLabel}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.infoCard}>
              <Text style={styles.infoCardTitle}>Card Information</Text>

              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Status</Text>
                <Text
                  style={[
                    styles.infoValue,
                    isCardActive
                      ? styles.infoValueActive
                      : styles.infoValueInactive,
                  ]}
                >
                  {registeredCard.statusLabel}
                </Text>
              </View>

              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Last Used</Text>
                <Text style={styles.infoValue}>{registeredCard.lastUsedLabel}</Text>
              </View>

              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Total Access</Text>
                <Text style={styles.infoValue}>
                  {registeredCard.totalAccessCount} times
                </Text>
              </View>
            </View>

            <Pressable
              style={[styles.removeBtn, isRemoving && styles.buttonDisabled]}
              onPress={handleRemoveCard}
              disabled={isRemoving}
            >
              <Image
                source={require('../../../assets/icons/common/delete-red.png')}
                style={styles.removeBtnIcon}
                resizeMode="contain"
              />
              <Text style={styles.removeBtnText}>
                {isRemoving ? 'Removing...' : 'Remove Card'}
              </Text>
            </Pressable>
          </>
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No card registered</Text>
            <Text style={styles.emptySub}>
              Your NFC card information will appear here once a card is added.
            </Text>
            <Pressable style={styles.addCardBtn} onPress={openAddModal}>
              <Text style={styles.addCardBtnText}>Add NFC Card</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.howToCard}>
          <Text style={styles.howToTitle}>How to use NFC Card</Text>

          <View style={styles.stepRow}>
            <View style={styles.stepCircle}>
              <Text style={styles.stepNumber}>1</Text>
            </View>
            <Text style={styles.stepText}>
              Tap "Add NFC Card" and confirm the registered user
            </Text>
          </View>

          <View style={styles.stepRow}>
            <View style={styles.stepCircle}>
              <Text style={styles.stepNumber}>2</Text>
            </View>
            <Text style={styles.stepText}>
              Enter the 16-digit card number in the shown format
            </Text>
          </View>

          <View style={styles.stepRow}>
            <View style={styles.stepCircle}>
              <Text style={styles.stepNumber}>3</Text>
            </View>
            <Text style={styles.stepText}>
              Your card will be registered and ready to use
            </Text>
          </View>
        </View>

        <View style={{ height: 20 }} />
      </ScrollView>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        pointerEvents={addModalVisible ? 'auto' : 'none'}
        style={[styles.modalOverlay, !addModalVisible && styles.hiddenOverlay]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={closeAddModal} />
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Add NFC Card</Text>
            <Pressable onPress={closeAddModal} hitSlop={10}>
              <Text style={styles.modalClose}>Cancel</Text>
            </Pressable>
          </View>

          <Text style={styles.inputLabel}>Registered User</Text>
          <TextInput
            value={cardHolderName}
            onChangeText={setCardHolderName}
            placeholder="Registered User"
            placeholderTextColor="#9CA3AF"
            style={[styles.input, styles.inputDisabled]}
            editable={false}
          />

          <Text style={styles.inputLabel}>Card Number</Text>
          <View style={styles.maskedInputWrap}>
            <Text style={styles.maskedInputText}>
              <Text style={styles.maskedInputFilled}>
                {formatCardNumber(cardUid)}
              </Text>
              <Text style={styles.maskedInputPlaceholder}>
                {formatCardNumberWithMask(cardUid).slice(
                  formatCardNumber(cardUid).length,
                )}
              </Text>
            </Text>
            <TextInput
              value={formatCardNumber(cardUid)}
              onChangeText={text => setCardUid(sanitizeCardNumber(text))}
              placeholder=""
              style={styles.maskedInputField}
              keyboardType={Platform.select({
                ios: 'number-pad',
                android: 'number-pad',
                default: 'number-pad',
              })}
              maxLength={19}
              editable={!isRegistering}
              selectionColor="#2362EB"
            />
          </View>

          {!!addFormError && <Text style={styles.formError}>{addFormError}</Text>}

          <Pressable
            style={[
              styles.submitBtn,
              (!!addFormError || !cardHolderName.trim() || cardUid.length !== NFC_DIGIT_LENGTH || isRegistering) &&
                styles.buttonDisabled,
            ]}
            onPress={handleRegisterCard}
            disabled={
              !!addFormError ||
              !cardHolderName.trim() ||
              cardUid.length !== NFC_DIGIT_LENGTH ||
              isRegistering
            }
          >
            <Text style={styles.submitBtnText}>
              {isRegistering ? 'Registering...' : 'Register NFC Card'}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },

  content: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 24,
  },

  infoBanner: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  infoBannerIcon: {
    width: 24,
    height: 24,
    marginRight: 12,
    marginTop: 2,
  },

  infoBannerTextWrap: {
    flex: 1,
  },

  infoBannerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#92400E',
    marginBottom: 8,
  },

  infoBannerText: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: '500',
    color: '#92400E',
  },

  sectionTitle: {
    marginTop: 24,
    marginBottom: 16,
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
  },

  nfcCard: {
    backgroundColor: '#2362EB',
    borderRadius: 26,
    paddingHorizontal: 20,
    paddingVertical: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },

  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },

  cardTopLabel: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 10,
  },

  cardTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },

  cardIconWrap: {
    width: 54,
    height: 54,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  cardTopIcon: {
    width: 24,
    height: 24,
  },

  cardBlock: {
    marginTop: 34,
  },

  cardSmallLabel: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 10,
  },

  cardNumber: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.6,
  },

  cardBottomRow: {
    marginTop: 34,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },

  cardDate: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },

  activeBadge: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: '#22C55E',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  inactiveBadge: {
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FDBA74',
  },

  activeBadgeText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },

  inactiveBadgeText: {
    color: '#EA580C',
  },

  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 18,
    paddingVertical: 18,
    marginBottom: 16,
  },

  infoCardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 18,
  },

  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 34,
    marginBottom: 10,
  },

  infoLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6B7280',
  },

  infoValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },

  infoValueActive: {
    color: '#22C55E',
  },

  infoValueInactive: {
    color: '#EA580C',
  },

  removeBtn: {
    height: 62,
    borderRadius: 18,
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginBottom: 18,
  },

  removeBtnIcon: {
    width: 20,
    height: 20,
    marginRight: 10,
  },

  removeBtnText: {
    color: '#EF4444',
    fontSize: 16,
    fontWeight: '800',
  },

  addCardBtn: {
    marginTop: 16,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#2362EB',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    alignSelf: 'flex-start',
  },

  addCardBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },

  emptyCard: {
    minHeight: 130,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingVertical: 22,
    justifyContent: 'center',
    marginBottom: 18,
  },

  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 8,
  },

  emptySub: {
    fontSize: 14,
    lineHeight: 24,
    fontWeight: '500',
    color: '#6B7280',
  },

  howToCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 18,
    paddingVertical: 18,
  },

  howToTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 18,
  },

  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
  },

  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 999,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 1,
  },

  stepNumber: {
    color: '#2362EB',
    fontSize: 14,
    fontWeight: '800',
  },

  stepText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 28,
    fontWeight: '500',
    color: '#6B7280',
  },

  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.34)',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },

  hiddenOverlay: {
    display: 'none',
  },

  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 18,
  },

  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },

  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#111827',
  },

  modalClose: {
    fontSize: 14,
    fontWeight: '700',
    color: '#6B7280',
  },

  inputLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 8,
    marginTop: 10,
  },

  input: {
    height: 50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 14,
    fontSize: 15,
    color: '#111827',
    backgroundColor: '#FFFFFF',
  },

  maskedInputWrap: {
    height: 50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    paddingHorizontal: 14,
    position: 'relative',
  },

  maskedInputText: {
    fontSize: 15,
    letterSpacing: 0.8,
    fontFamily: Platform.select({
      ios: 'Menlo',
      android: 'monospace',
      default: 'monospace',
    }),
  },

  maskedInputFilled: {
    color: '#111827',
  },

  maskedInputPlaceholder: {
    color: '#9CA3AF',
  },

  maskedInputField: {
    ...StyleSheet.absoluteFillObject,
    paddingHorizontal: 14,
    color: 'transparent',
    backgroundColor: 'transparent',
    fontSize: 15,
    letterSpacing: 0.8,
    fontFamily: Platform.select({
      ios: 'Menlo',
      android: 'monospace',
      default: 'monospace',
    }),
  },

  inputDisabled: {
    backgroundColor: '#F3F4F6',
    color: '#4B5563',
  },

  formError: {
    marginTop: 10,
    fontSize: 12,
    fontWeight: '700',
    color: '#DC2626',
  },

  submitBtn: {
    marginTop: 18,
    height: 50,
    borderRadius: 14,
    backgroundColor: '#2362EB',
    alignItems: 'center',
    justifyContent: 'center',
  },

  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },

  buttonDisabled: {
    opacity: 0.6,
  },
});

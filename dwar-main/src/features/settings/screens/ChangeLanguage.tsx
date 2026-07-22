import React, { useEffect, useMemo, useState } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
  ImageSourcePropType,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { RootStackParamList } from '../../../navigation/RootNavigator';
import BlueHeader from '../../../components/layout/BlueHeader';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import {
  preferencesActions,
  type AppLanguage,
} from '../../../store/slices/preferencesSlice';
import { setStoredLanguage } from '../../../services/storage/languageStorage';
import { useAppTranslation } from '../../../services/i18n';

type Props = NativeStackScreenProps<RootStackParamList, 'ChangeLanguage'>;

type LanguageItem = {
  id: AppLanguage;
  title: string;
  nativeLabel: string;
  flag: ImageSourcePropType;
  isAvailable: boolean;
};

const ukFlag = require('../../../assets/icons/settings/change-language/uk-flag.png');
const indiaFlag = require('../../../assets/icons/settings/change-language/ind-flag.png');
const selectedIcon = require('../../../assets/icons/common/check-circle-outline-blue.png');

export default function ChangeLanguage({ navigation }: Props) {
  const dispatch = useAppDispatch();
  const savedLanguage = useAppSelector(state => state.preferences.language);
  const { t } = useAppTranslation();

  const languages = useMemo<LanguageItem[]>(
    () => [
      {
        id: 'en',
        title: 'English',
        nativeLabel: 'English',
        flag: ukFlag,
        isAvailable: true,
      },
      {
        id: 'hi',
        title: 'Hindi',
        nativeLabel: 'हिन्दी',
        flag: indiaFlag,
        isAvailable: true,
      },
      {
        id: 'ta',
        title: 'Tamil',
        nativeLabel: 'தமிழ்',
        flag: indiaFlag,
        isAvailable: false,
      },
      {
        id: 'te',
        title: 'Telugu',
        nativeLabel: 'తెలుగు',
        flag: indiaFlag,
        isAvailable: false,
      },
      {
        id: 'bn',
        title: 'Bengali',
        nativeLabel: 'বাংলা',
        flag: indiaFlag,
        isAvailable: false,
      },
      {
        id: 'mr',
        title: 'Marathi',
        nativeLabel: 'मराठी',
        flag: indiaFlag,
        isAvailable: false,
      },
      {
        id: 'gu',
        title: 'Gujarati',
        nativeLabel: 'ગુજરાતી',
        flag: indiaFlag,
        isAvailable: false,
      },
      {
        id: 'kn',
        title: 'Kannada',
        nativeLabel: 'ಕನ್ನಡ',
        flag: indiaFlag,
        isAvailable: false,
      },
      {
        id: 'ml',
        title: 'Malayalam',
        nativeLabel: 'മലയാളം',
        flag: indiaFlag,
        isAvailable: false,
      },
      {
        id: 'pa',
        title: 'Punjabi',
        nativeLabel: 'ਪੰਜਾਬੀ',
        flag: indiaFlag,
        isAvailable: false,
      },
    ],
    [],
  );

  const [selectedLanguage, setSelectedLanguage] = useState<AppLanguage>('en');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setSelectedLanguage(savedLanguage);
  }, [savedLanguage]);

  const onConfirm = async () => {
    try {
      setIsSaving(true);
      dispatch(preferencesActions.languageUpdated(selectedLanguage));
      await setStoredLanguage(selectedLanguage);
      navigation.goBack();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <BlueHeader
        title={t('change_language')}
        onBackPress={() => navigation.goBack()}
        compact
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.subtitle}>{t('select_preferred_language')}</Text>

        <View style={styles.listWrap}>
          {languages.map(item => {
            const selected = item.id === selectedLanguage;
            const statusLabel = item.isAvailable
              ? t('available_now')
              : t('coming_soon');

            return (
              <Pressable
                key={item.id}
                style={[
                  styles.languageCard,
                  selected && styles.languageCardSelected,
                  !item.isAvailable && styles.languageCardDisabled,
                ]}
                onPress={() => item.isAvailable && setSelectedLanguage(item.id)}
                disabled={!item.isAvailable}
              >
                <View style={styles.leftWrap}>
                  <Image
                    source={item.flag}
                    style={styles.flagIcon}
                    resizeMode="contain"
                  />

                  <View style={styles.textWrap}>
                    <Text style={styles.languageTitle}>{item.title}</Text>
                    <Text style={styles.languageNative}>{item.nativeLabel}</Text>
                  </View>
                </View>

                <View style={styles.trailingWrap}>
                  <Text
                    style={[
                      styles.statusText,
                      item.isAvailable
                        ? styles.statusTextAvailable
                        : styles.statusTextUpcoming,
                    ]}
                  >
                    {statusLabel}
                  </Text>
                  {selected && item.isAvailable ? (
                    <Image
                      source={selectedIcon}
                      style={styles.checkIcon}
                      resizeMode="contain"
                    />
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>

      <View style={styles.bottomBar}>
        <Pressable
          style={[styles.confirmBtn, isSaving && styles.confirmBtnDisabled]}
          onPress={onConfirm}
          disabled={isSaving}
        >
          <Text style={styles.confirmText}>
            {isSaving ? t('saving') : t('confirm_language')}
          </Text>
        </Pressable>
      </View>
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

  subtitle: {
    fontSize: 14,
    lineHeight: 22,
    color: '#6B7280',
    fontWeight: '500',
    marginBottom: 18,
  },

  listWrap: {
    gap: 14,
  },

  languageCard: {
    minHeight: 98,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingVertical: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  languageCardSelected: {
    borderWidth: 2,
    borderColor: '#2362EB',
  },

  languageCardDisabled: {
    backgroundColor: '#F9FAFB',
    borderColor: '#E5E7EB',
  },

  leftWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 12,
  },

  flagIcon: {
    width: 48,
    height: 48,
    marginRight: 14,
  },

  textWrap: {
    flex: 1,
  },

  trailingWrap: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    minWidth: 88,
    gap: 8,
  },

  languageTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111827',
  },

  languageNative: {
    marginTop: 6,
    fontSize: 14,
    fontWeight: '500',
    color: '#6B7280',
  },

  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },

  statusTextAvailable: {
    color: '#2362EB',
  },

  statusTextUpcoming: {
    color: '#9CA3AF',
  },

  checkIcon: {
    width: 24,
    height: 24,
  },

  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 16,
  },

  confirmBtn: {
    height: 56,
    borderRadius: 14,
    backgroundColor: '#2362EB',
    alignItems: 'center',
    justifyContent: 'center',
  },

  confirmBtnDisabled: {
    backgroundColor: '#9BB7F0',
  },

  confirmText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },

  bottomSpacer: {
    height: 96,
  },
});

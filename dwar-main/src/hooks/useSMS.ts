import {useEffect, useRef, useState} from 'react';
import {AppState} from 'react-native';
import {fetchSMS, subscribeToSmsChanges} from '../services/sms/smsService';
import {
  explainDeliverySmsMatch,
  parseDeliverySMS,
  type ParsedDeliverySms,
} from '../utils/smsParser';

export const useSMS = () => {
  const [data, setData] = useState<ParsedDeliverySms[]>([]);
  const isLoadingRef = useRef(false);
  const lastRunRef = useRef(0);
  const pendingForcedRefreshRef = useRef(false);
  const isBootstrappedRef = useRef(false);
  const seenSmsKeysRef = useRef<Set<string>>(new Set());
  const debugEnabledRef = useRef(typeof __DEV__ !== 'undefined' && __DEV__);

  useEffect(() => {
    let isActive = true;
    let appState = AppState.currentState;
    const debugEnabled = debugEnabledRef.current;
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const startOfTodayMs = startOfToday.getTime();

    const getItemKey = (item: ParsedDeliverySms) => {
      if (item.smsId) return `sms:${item.smsId}`;
      if (item.trackingId && item.smsDate != null) {
        return `tracking-date:${item.trackingId}:${item.smsDate}`;
      }
      if (item.smsDate != null) return `date:${item.smsDate}:${item.text}`;
      if (item.trackingId) return `tracking:${item.trackingId}:${item.text}`;
      return `text:${item.company}:${item.text}`;
    };

    const mergeParsed = (
      current: ParsedDeliverySms[],
      incoming: ParsedDeliverySms[],
    ) => {
      const map = new Map<string, ParsedDeliverySms>();

      [...incoming, ...current].forEach(item => {
        map.set(getItemKey(item), item);
      });

      return Array.from(map.values()).sort(
        (a, b) => (b.smsDate ?? 0) - (a.smsDate ?? 0),
      );
    };

    const getLatestSmsDate = (messages: Awaited<ReturnType<typeof fetchSMS>>) =>
      messages.reduce<number | null>((latest, item) => {
        const dateValue =
          typeof item.date === 'number' && Number.isFinite(item.date)
            ? item.date
            : null;
        if (dateValue == null) return latest;
        return latest == null ? dateValue : Math.max(latest, dateValue);
      }, null);

    const filterTodaySms = (messages: Awaited<ReturnType<typeof fetchSMS>>) =>
      messages.filter(item => {
        const dateValue =
          typeof item.date === 'number' && Number.isFinite(item.date)
            ? item.date
            : null;
        return dateValue != null && dateValue >= startOfTodayMs;
      });

    const bootstrap = async () => {
      if (isBootstrappedRef.current) return;

      try {
        const latestInboxSms = filterTodaySms(await fetchSMS({limit: 50}));
        const latestInboxDate = getLatestSmsDate(latestInboxSms);
        const bootParsed = parseDeliverySMS(latestInboxSms);
        seenSmsKeysRef.current = new Set(bootParsed.map(getItemKey));
        setData([]);
        isBootstrappedRef.current = true;

        if (debugEnabled) {
          console.log(
            '[useSMS] bootstrap complete latestSmsDate=',
            Math.max(startOfTodayMs, latestInboxDate ?? startOfTodayMs),
            'bootParsed=',
            bootParsed.length,
          );
        }
      } catch {
        isBootstrappedRef.current = true;
      }
    };

    const refresh = async (force = false) => {
      if (!isBootstrappedRef.current) {
        await bootstrap();
      }
      if (isLoadingRef.current) {
        if (force) {
          pendingForcedRefreshRef.current = true;
          if (debugEnabled) {
            console.log('[useSMS] refresh queued while loading');
          }
        }
        return;
      }
      const now = Date.now();
      // Basic debounce to avoid burst refreshes when SMS DB updates in batches.
      if (!force && now - lastRunRef.current < 750) return;

      isLoadingRef.current = true;
      lastRunRef.current = now;
      try {
        if (debugEnabled) {
          console.log('[useSMS] refresh start force=', force);
        }
        const sms = await fetchSMS({limit: 20});
        const todaySms = filterTodaySms(sms);
        if (debugEnabled) {
          console.log(
            '[useSMS] refresh fetched sms count=',
            sms.length,
            'todaySmsCount=',
            todaySms.length,
          );
          todaySms.slice(0, 5).forEach((item, index) => {
            const body =
              typeof item.body === 'string' ? item.body : String(item.body ?? '');
            const match = explainDeliverySmsMatch(body);
            console.log('[useSMS] sms sample', index, {
              id: item.id ?? null,
              address: item.address ?? null,
              date: item.date ?? null,
              match,
              bodyPreview: body.slice(0, 180),
            });
          });
        }
        const parsed = parseDeliverySMS(todaySms);
        const unseenParsed = parsed.filter(item => {
          const key = getItemKey(item);
          if (seenSmsKeysRef.current.has(key)) {
            return false;
          }
          seenSmsKeysRef.current.add(key);
          return true;
        });
        const latestFetchedDate = getLatestSmsDate(sms);

        if (debugEnabled) {
          console.log(
            '[useSMS] refresh parsed=',
            parsed.length,
            'unseenParsed=',
            unseenParsed.length,
            'latestFetchedDate=',
            latestFetchedDate,
          );
        }
        if (isActive) {
          if (unseenParsed.length > 0) {
            setData(current => mergeParsed(current, unseenParsed));
          }
        }
      } finally {
        isLoadingRef.current = false;
        if (pendingForcedRefreshRef.current) {
          pendingForcedRefreshRef.current = false;
          void refresh(true);
        }
      }
    };

    void bootstrap();

    const unsubscribeSms = subscribeToSmsChanges(() => {
      // Only refresh when app is active to avoid unnecessary work.
      if (debugEnabled) {
        console.log('[useSMS] native smsChanged, appState=', appState);
      }
      if (appState === 'active') {
        void refresh(true);
      }
    });

    const subscription = AppState.addEventListener('change', nextState => {
      appState = nextState;
      if (debugEnabled) {
        console.log('[useSMS] AppState=', nextState);
      }
      if (nextState === 'active') {
        void refresh(true);
      }
    });

    // Fallback polling (in case ContentObserver doesn't fire on some OEM ROMs).
    const interval = setInterval(() => {
      if (debugEnabled) {
        console.log('[useSMS] poll tick, appState=', appState);
      }
      if (appState === 'active') {
        void refresh();
      }
    }, 5_000);

    return () => {
      isActive = false;
      unsubscribeSms();
      subscription.remove();
      clearInterval(interval);
    };
  }, []);

  return data;
};

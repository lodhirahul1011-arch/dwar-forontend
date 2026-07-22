import { useEffect, useRef, useCallback } from 'react';
import { useSelector } from 'react-redux';
import { useSMS } from './useSMS';
import type { RootState } from '../store';
import { useReceiveDeliverySmsMutation } from '../services/api/deliveryApi';

const SYNC_INTERVAL = 5 * 1000;

function getSyncErrorMessage(error: unknown): string {
  if (!error) return 'Unknown error';
  if (error instanceof Error) return error.message;

  const maybeError = error as {
    status?: number | string;
    error?: string;
    data?: {message?: string; error?: string};
  };

  if (maybeError.data?.error) return maybeError.data.error;
  if (maybeError.data?.message) return maybeError.data.message;
  if (maybeError.error) return maybeError.error;
  if (maybeError.status) return `Request failed with status ${maybeError.status}`;

  try {
    return JSON.stringify(error);
  } catch (_jsonError) {
    return 'Unknown error';
  }
}

export function useSmsDeliverySync() {
  const detectedSms = useSMS();
  const [receiveDeliverySms] = useReceiveDeliverySmsMutation();
  const accessToken = useSelector((state: RootState) => state.auth?.accessToken);
  const authBootstrapped = useSelector(
    (state: RootState) => state.auth?.isBootstrapped,
  );
  const syncedIdsRef = useRef<Set<string>>(new Set());
  const lastSyncRef = useRef<number>(0);
  const syncInProgressRef = useRef<boolean>(false);
  const isInitializedRef = useRef<boolean>(false);

  const generateSmsId = useCallback((
    smsId?: string | null,
    smsText?: string,
    senderPhone?: string | null,
  ): string => {
    if (smsId) return `native:${smsId}`;
    return `${senderPhone || 'unknown'}:${(smsText || '').substring(0, 80)}`;
  }, []);

  const syncSmsWithBackend = useCallback(async () => {
    if (!authBootstrapped || !accessToken) {
      return;
    }

    if (syncInProgressRef.current) {
      console.log('[SmsSyncHook] Sync already in progress, skipping');
      return;
    }

    if (!detectedSms || detectedSms.length === 0) {
      return;
    }

    const now = Date.now();
    if (now - lastSyncRef.current < SYNC_INTERVAL) {
      return;
    }

    syncInProgressRef.current = true;
    lastSyncRef.current = now;

    try {
      let syncedCount = 0;

      for (const sms of detectedSms) {
        const smsId = generateSmsId(sms.smsId, sms.text, sms.sender);
        if (syncedIdsRef.current.has(smsId)) {
          continue;
        }

        try {
          console.log(`[SmsSyncHook] Sending SMS from ${sms.sender || 'unknown'} to backend`);
          await receiveDeliverySms({
            smsText: sms.text,
            senderPhone: sms.sender || undefined,
            messageId: smsId,
          }).unwrap();
          syncedIdsRef.current.add(smsId);
          syncedCount += 1;
          console.log(`[SmsSyncHook] Synced SMS ${smsId}`);
        } catch (error) {
          console.error('[SmsSyncHook] Error syncing SMS:', getSyncErrorMessage(error), error);
        }
      }

      if (syncedCount > 0) {
        console.log(`[SmsSyncHook] Successfully synced ${syncedCount} SMS to backend`);
      }
    } finally {
      syncInProgressRef.current = false;
    }
  }, [accessToken, authBootstrapped, detectedSms, generateSmsId, receiveDeliverySms]);

  useEffect(() => {
    if (!accessToken) {
      syncedIdsRef.current.clear();
      lastSyncRef.current = 0;
    }
  }, [accessToken]);

  useEffect(() => {
    if (!isInitializedRef.current) {
      isInitializedRef.current = true;
      console.log('[SmsSyncHook] SMS delivery sync initialized');
    }
    if (!authBootstrapped || !accessToken) {
      return;
    }
    void syncSmsWithBackend();
  }, [accessToken, authBootstrapped, detectedSms, syncSmsWithBackend]);

  return {
    syncedCount: syncedIdsRef.current.size,
    isInitialized: isInitializedRef.current,
    manualSync: syncSmsWithBackend,
  };
}

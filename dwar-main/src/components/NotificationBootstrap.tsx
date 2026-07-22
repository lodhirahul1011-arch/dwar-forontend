import { useEffect } from 'react';
import { useAppSelector } from '../store/hooks';
import { useRegisterPushTokenMutation } from '../services/api/notificationsApi';
import { setupForegroundNotifications } from '../services/notifications/pushNotifications';

export default function NotificationBootstrap() {
  const accessToken = useAppSelector(state => state.auth.accessToken);
  const isBootstrapped = useAppSelector(state => state.auth.isBootstrapped);
  const [registerPushToken] = useRegisterPushTokenMutation();

  useEffect(() => {
    if (!isBootstrapped || !accessToken) {
      return;
    }

    let unsubscribe: (() => void) | undefined;

    setupForegroundNotifications(registerPushToken)
      .then(nextUnsubscribe => {
        unsubscribe = nextUnsubscribe;
      })
      .catch(error => {
        console.log('[notifications] bootstrap failed', String(error));
      });

    return () => {
      unsubscribe?.();
    };
  }, [accessToken, isBootstrapped, registerPushToken]);

  return null;
}

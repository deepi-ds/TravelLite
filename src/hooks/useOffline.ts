import { useCallback, useEffect, useState } from 'react';

export function useOffline() {
  const [browserOnline, setBrowserOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [simulateOffline, setSimulateOffline] = useState<boolean>(false);
  const [swReady, setSwReady] = useState<boolean>(false);
  const [lastOnlineChange, setLastOnlineChange] = useState<string | null>(null);

  useEffect(() => {
    const handleOnline = () => {
      setBrowserOnline(true);
      setLastOnlineChange(new Date().toISOString());
    };
    const handleOffline = () => {
      setBrowserOnline(false);
      setLastOnlineChange(new Date().toISOString());
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready
        .then(() => setSwReady(true))
        .catch(() => setSwReady(false));
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const refreshOfflineCache = useCallback(async (): Promise<boolean> => {
    if (!('serviceWorker' in navigator)) return false;
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg?.active) {
        reg.active.postMessage({ type: 'CACHE_CORE_NOW' });
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  const isOffline = !browserOnline || simulateOffline;

  return {
    isOnline: !isOffline,
    isOffline,
    browserOnline,
    simulateOffline,
    setSimulateOffline,
    swReady,
    lastOnlineChange,
    refreshOfflineCache,
  };
}

import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

// Chrome/Edge/Android fire this before offering install; not in lib.dom yet.
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function PWAPrompt() {
  const [online, setOnline] = useState(navigator.onLine);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [offlineReadyDismissed, setOfflineReadyDismissed] = useState(false);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      // Look for a new version hourly while the app stays open.
      if (registration) setInterval(() => registration.update(), 60 * 60 * 1000);
    },
  });

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    const onInstallable = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstallEvent(null);

    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    window.addEventListener('beforeinstallprompt', onInstallable);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('beforeinstallprompt', onInstallable);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    await installEvent.userChoice;
    setInstallEvent(null);
  };

  return (
    <>
      {!online && (
        <div className="pwa-offline-bar" role="status">
          You're offline. The app is available, but saving and loading data needs a connection.
        </div>
      )}

      {(needRefresh || (offlineReady && !offlineReadyDismissed) || installEvent) && (
        <div className="pwa-toast" role="status">
          {needRefresh ? (
            <>
              <span>A new version of MARRC is available.</span>
              <div className="pwa-toast-actions">
                <button type="button" className="pwa-btn-primary" onClick={() => updateServiceWorker(true)}>
                  Reload
                </button>
                <button type="button" className="pwa-btn-ghost" onClick={() => setNeedRefresh(false)}>
                  Later
                </button>
              </div>
            </>
          ) : installEvent ? (
            <>
              <span>Install MARRC on this device for quick access.</span>
              <div className="pwa-toast-actions">
                <button type="button" className="pwa-btn-primary" onClick={handleInstall}>
                  Install
                </button>
                <button type="button" className="pwa-btn-ghost" onClick={() => setInstallEvent(null)}>
                  Not now
                </button>
              </div>
            </>
          ) : (
            <>
              <span>Ready to open quickly, even on a weak connection.</span>
              <div className="pwa-toast-actions">
                <button type="button" className="pwa-btn-ghost" onClick={() => setOfflineReadyDismissed(true)}>
                  OK
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}

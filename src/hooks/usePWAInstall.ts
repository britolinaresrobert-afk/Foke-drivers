import { useEffect, useState } from 'react';
import { detectInstallPlatform, trackAnalyticsEvent } from '../firebase';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type InstallSource = 'pwa_prompt' | 'appinstalled' | 'standalone';

const INSTALL_SOURCE_STORAGE_KEY = 'foke_pwa_install_source_v1';

function readStoredInstallSource(): InstallSource | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = window.localStorage.getItem(INSTALL_SOURCE_STORAGE_KEY);
    if (val === 'pwa_prompt' || val === 'appinstalled' || val === 'standalone') {
      return val;
    }
    return null;
  } catch {
    return null;
  }
}

function saveInstallSource(source: InstallSource): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(INSTALL_SOURCE_STORAGE_KEY, source);
  } catch {
    // Ignore storage failures
  }
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [installSource, setInstallSource] = useState<InstallSource | null>(() =>
    readStoredInstallSource()
  );
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;

    if (isStandalone) {
      setIsInstalled(true);
      const nextSource = readStoredInstallSource() ?? 'standalone';
      setInstallSource(nextSource);
      saveInstallSource(nextSource);
    } else if (readStoredInstallSource()) {
      setIsInstalled(true);
    }

    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIOSDevice = /iphone|ipad|ipod/.test(userAgent);
    setIsIOS(isIOSDevice);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setInstallSource('appinstalled');
      saveInstallSource('appinstalled');
      setDeferredPrompt(null);
      void trackAnalyticsEvent('pwa_app_installed', {
        source: 'appinstalled',
        platform: detectInstallPlatform(),
      });
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setInstallSource('pwa_prompt');
      saveInstallSource('pwa_prompt');
      setDeferredPrompt(null);
      void trackAnalyticsEvent('pwa_app_installed', {
        source: 'pwa_prompt',
        platform: detectInstallPlatform(),
      });
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    installSource,
    isIOS,
    install,
  };
}

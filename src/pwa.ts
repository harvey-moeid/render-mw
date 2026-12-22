import { useCallback, useEffect, useState } from 'react';

const BASE = import.meta.env.BASE_URL;

export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

// ---- Install to Home Screen ------------------------------------------------
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

// Captured at module load so the event is not missed if Chrome fires it before React mounts.
let deferredInstall: InstallEvent | null = null;
const installListeners = new Set<() => void>();
const notifyInstall = () => installListeners.forEach((listener) => listener());
window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); deferredInstall = event as InstallEvent; notifyInstall(); });
window.addEventListener('appinstalled', () => { deferredInstall = null; notifyInstall(); });

export function useInstall() {
  const [, rerender] = useState(0);
  useEffect(() => {
    const listener = () => rerender((n) => n + 1);
    installListeners.add(listener);
    return () => { installListeners.delete(listener); };
  }, []);
  const install = useCallback(async () => {
    const event = deferredInstall;
    if (!event) return false;
    deferredInstall = null; notifyInstall();
    await event.prompt();
    return (await event.userChoice).outcome === 'accepted';
  }, []);
  return { canInstall: deferredInstall !== null, installed: isStandalone(), install };
}

// ---- Service worker + update handling --------------------------------------
let swStarted = false;
let registration: ServiceWorkerRegistration | undefined;

function startServiceWorker(onUpdateReady: (apply: () => void) => void) {
  if (swStarted || !('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  swStarted = true;
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  // Reload once when a new worker takes over. Skipped on the very first install.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    window.location.reload();
  });
  const announce = (reg: ServiceWorkerRegistration) => {
    const waiting = reg.waiting;
    if (waiting && navigator.serviceWorker.controller) onUpdateReady(() => waiting.postMessage({ type: 'SKIP_WAITING' }));
  };
  navigator.serviceWorker.register(`${BASE}sw.js`, { scope: BASE }).then((reg) => {
    registration = reg;
    announce(reg);
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      worker?.addEventListener('statechange', () => { if (worker.state === 'installed') announce(reg); });
    });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => undefined); });
    window.setInterval(() => reg.update().catch(() => undefined), 60 * 60 * 1000);
  }).catch((error) => console.warn('Service worker registration failed:', error));
}

/** Returns a function that activates the waiting update, or null when the app is up to date. */
export function useAppUpdate() {
  const [apply, setApply] = useState<(() => void) | null>(null);
  useEffect(() => { startServiceWorker((fn) => setApply(() => fn)); }, []);
  return apply;
}

export async function checkForUpdate(): Promise<'available' | 'latest' | 'unsupported' | 'error'> {
  if (!registration) return 'unsupported';
  try { await registration.update(); } catch { return 'error'; }
  const worker = registration.installing;
  if (worker && worker.state !== 'installed') {
    await new Promise<void>((resolve) => worker.addEventListener('statechange', () => { if (worker.state !== 'installing') resolve(); }));
  }
  return registration.waiting ? 'available' : 'latest';
}

// ---- Connectivity ----------------------------------------------------------
export function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const up = () => setOnline(true), down = () => setOnline(false);
    window.addEventListener('online', up); window.addEventListener('offline', down);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, []);
  return online;
}

// ---- Notifications ---------------------------------------------------------
const NOTIFY_KEY = 'rs-notify';
export const notificationsSupported = () => 'Notification' in window && 'serviceWorker' in navigator;
export const notificationsEnabled = () => {
  try { return notificationsSupported() && Notification.permission === 'granted' && localStorage.getItem(NOTIFY_KEY) === '1'; } catch { return false; }
};
export function setNotificationsPref(on: boolean) { try { localStorage.setItem(NOTIFY_KEY, on ? '1' : '0'); } catch { /* ignore */ } }

export async function showNotification(title: string, body: string) {
  if (!notificationsSupported() || Notification.permission !== 'granted') return;
  const options: NotificationOptions = { body, icon: `${BASE}icon-192.png`, badge: `${BASE}icon-192.png`, tag: 'render-status', data: { url: BASE } };
  const reg = await navigator.serviceWorker.getRegistration();
  if (reg) await reg.showNotification(title, options); else new Notification(title, options);
}

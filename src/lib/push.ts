import { apiFetch } from './api.ts';

export type BrowserPushState = 'supported' | 'granted' | 'denied' | 'unsupported';

export function getBrowserNotificationPermission(): BrowserPushState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  return 'supported';
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const view = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i += 1) {
    view[i] = raw.charCodeAt(i);
  }
  return view;
}

export interface EnablePushResult {
  ok: boolean;
  permission: BrowserPushState;
  subscribed: boolean;
  vapidConfigured: boolean;
  message: string;
}

export async function enableWebPushSubscription(): Promise<EnablePushResult> {
  if (!isWebPushSupported()) {
    return {
      ok: false,
      permission: 'unsupported',
      subscribed: false,
      vapidConfigured: false,
      message: 'This browser does not support Web Push notifications.',
    };
  }

  let keyInfo: { vapidPublicKey: string | null; configured: boolean };
  try {
    keyInfo = await apiFetch<{ vapidPublicKey: string | null; configured: boolean }>('/api/push/public-key');
  } catch {
    return {
      ok: false,
      permission: getBrowserNotificationPermission(),
      subscribed: false,
      vapidConfigured: false,
      message: 'Could not reach server to check push configuration.',
    };
  }

  const permission = await Notification.requestPermission();
  if (permission === 'denied') {
    return {
      ok: false,
      permission: 'denied',
      subscribed: false,
      vapidConfigured: keyInfo.configured,
      message: 'Browser notification permission was denied. In-app alerts remain active.',
    };
  }
  if (permission !== 'granted') {
    return {
      ok: false,
      permission: 'supported',
      subscribed: false,
      vapidConfigured: keyInfo.configured,
      message: 'Notification permission was dismissed.',
    };
  }

  if (!keyInfo.configured || !keyInfo.vapidPublicKey) {
    return {
      ok: true,
      permission: 'granted',
      subscribed: false,
      vapidConfigured: false,
      message:
        'Browser alerts enabled while Kaam Saathi is open. Configure VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY on the server for background Web Push.',
    };
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    const existing = await registration.pushManager.getSubscription();
    const subscription =
      existing ||
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyInfo.vapidPublicKey),
      }));

    const json = subscription.toJSON();
    await apiFetch('/api/push/subscribe', {
      method: 'POST',
      body: JSON.stringify({
        endpoint: json.endpoint,
        keys: json.keys?.p256dh && json.keys?.auth ? { p256dh: json.keys.p256dh, auth: json.keys.auth } : undefined,
        provider: 'web-push',
      }),
    });

    return {
      ok: true,
      permission: 'granted',
      subscribed: true,
      vapidConfigured: true,
      message: 'Background Web Push notifications are active on this device.',
    };
  } catch (err) {
    return {
      ok: false,
      permission: 'granted',
      subscribed: false,
      vapidConfigured: keyInfo.configured,
      message: err instanceof Error ? err.message : 'Unable to register Web Push subscription.',
    };
  }
}

export async function disableWebPushSubscription(): Promise<void> {
  let endpoint: string | undefined;
  if (typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window) {
    try {
      const registration = await navigator.serviceWorker.ready;
      const existing = await registration.pushManager.getSubscription();
      if (existing) {
        endpoint = existing.endpoint;
        await existing.unsubscribe();
      }
    } catch {
      // Ignore browser unsubscribe errors and still clean up server record
    }
  }
  await apiFetch('/api/push/subscribe', {
    method: 'DELETE',
    body: JSON.stringify({ endpoint }),
  }).catch(() => {});
}

export interface DetectedCoords {
  lat: number;
  lon: number;
}

// Strict one-shot geolocation request (never continuous background tracking)
export function detectCurrentLocationOnce(): Promise<DetectedCoords> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      reject(new Error('Geolocation is not supported on this device. Please select a location manually.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: Number(position.coords.latitude.toFixed(6)),
          lon: Number(position.coords.longitude.toFixed(6)),
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('Location permission denied. Using your manually selected location instead.'));
        } else if (err.code === err.TIMEOUT) {
          reject(new Error('Location request timed out. Please select your area manually.'));
        } else {
          reject(new Error('Unable to detect your location right now. Please select it manually.'));
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  });
}

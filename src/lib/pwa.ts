import { registerSW } from 'virtual:pwa-register';

let swRegistration: ServiceWorkerRegistration | undefined;

export function initPWA() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      swRegistration = registration;
      if (registration) {
        // Check for updates periodically when the installed web app returns to focus
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            registration.update().catch(() => {});
          }
        });
      }
    },
  });
}

export interface ForceUpdateResult {
  ok: boolean;
  error?: string;
}

export async function forceLatestUpdate(): Promise<ForceUpdateResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      ok: false,
      error: 'You are offline. Connect to the internet to check for updates.',
    };
  }

  try {
    // 1. Verify live network connectivity to the app server before clearing offline caches
    const pingResponse = await fetch(`/?_update_check=${Date.now()}`, {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
      },
    });

    if (!pingResponse.ok) {
      return {
        ok: false,
        error: 'Could not reach the update server. Please try again.',
      };
    }

    // 2. Clear all Cache Storage buckets (does NOT touch IndexedDB storyboard data)
    if ('caches' in window) {
      const cacheKeys = await caches.keys();
      await Promise.all(cacheKeys.map((key) => caches.delete(key)));
    }

    // 3. Unregister existing Service Workers so the fresh reload fetches the latest build
    if ('serviceWorker' in navigator) {
      if (swRegistration) {
        await swRegistration.unregister().catch(() => {});
      }
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.unregister().catch(() => {})));
    }

    // 4. Refresh the root HTML entry in the browser HTTP disk cache (important for macOS Safari Web Apps)
    await fetch(window.location.pathname || '/', {
      cache: 'reload',
    }).catch(() => {});

    // 5. Reload the app cleanly to boot the newly fetched version
    window.location.reload();
    return { ok: true };
  } catch (err) {
    console.error('Force latest update failed:', err);
    return {
      ok: false,
      error: 'Update failed. Please check your connection and try again.',
    };
  }
}

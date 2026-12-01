/**
 * Partner vote alerts — "When my partner votes" on the Household screen.
 *
 * - Each phone in a shared kitchen registers its Expo push token and its alert
 *   switches with the hd-push edge function (keyed by the household device token).
 * - When you ask your partner to vote, or your partner picks, the phone that acted
 *   calls hd-push "notify"; the server pings every other member whose switch is on.
 * - While the app is open, household sync also spots the change and shows an
 *   in-app toast, so the push banner is hidden in the foreground (no doubles).
 */
import { useEffect } from 'react';
import { Alert, AppState as RNAppState, Linking, Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useApp } from '@/lib/store';
import { syncNow } from '@/lib/household';
import { whenHydrated } from '@/lib/use-share-inbox';

export const VOTE_TAG = 'hd-vote';

async function callPush(body: Record<string, unknown>): Promise<unknown> {
  const base = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!base || !anon) return null;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(`${base.replace(/\/+$/, '')}/functions/v1/hd-push`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: anon, authorization: `Bearer ${anon}` },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    return await res.json().catch(() => null);
  } finally {
    clearTimeout(t);
  }
}

/** Ask for notification permission if we still can. True when alerts can show. */
export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted) return true;
    if (!cur.canAskAgain) return false;
    const next = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
    return next.granted;
  } catch {
    return false;
  }
}

/** Turning an alert switch on: make sure iOS will actually show it, or say how to fix it. */
export async function confirmAlertsAllowed(): Promise<void> {
  if (Platform.OS === 'web') return;
  if (await ensureNotificationPermission()) return;
  Alert.alert('Notifications are off', 'Turn on notifications for Honey, Dinner? in Settings so these alerts can reach you.', [
    { text: 'Not now', style: 'cancel' },
    { text: 'Open Settings', onPress: () => void Linking.openSettings() },
  ]);
}

let lastSignature = '';

/** Tell the server this phone's push token and switches. Cheap to call; skips when nothing changed. */
export async function registerPushDevice(force = false): Promise<void> {
  const { household, voteNudges, expiryNudges } = useApp.getState();
  if (!household || Platform.OS === 'web') return;
  let expoToken: string | null = null;
  try {
    const perm = await Notifications.getPermissionsAsync();
    if (perm.granted) {
      const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ?? Constants.easConfig?.projectId;
      expoToken = (await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)).data;
    }
  } catch {
    expoToken = null; // simulator, no network, or APNs not ready yet: still save the switches
  }
  const signature = `${household.token}|${expoToken ?? ''}|${voteNudges}|${expiryNudges}`;
  if (!force && signature === lastSignature) return;
  try {
    const res = (await callPush({ action: 'register', token: household.token, expoToken, voteAlerts: voteNudges, expiryAlerts: expiryNudges })) as { ok?: boolean } | null;
    if (res?.ok) lastSignature = signature;
  } catch {
    /* try again next time the app opens */
  }
}

/** Ping the other people in the kitchen (server checks their switches). */
export function notifyPartner(event: 'vote-request' | 'vote-picked', title?: string): void {
  const h = useApp.getState().household;
  if (!h) return;
  void callPush({ action: 'notify', token: h.token, event, title: title?.slice(0, 80) }).catch(() => {});
}

/** Keeps this phone registered for partner alerts and opens the right screen when one is tapped. */
export function useVoteAlerts() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const schedule = (ms = 1500) => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void registerPushDevice(), ms);
    };
    const unsub = useApp.subscribe((s, prev) => {
      if (s.household?.token !== prev.household?.token || s.voteNudges !== prev.voteNudges || s.expiryNudges !== prev.expiryNudges) schedule(800);
    });
    whenHydrated(() => schedule(2000));
    const appSub = RNAppState.addEventListener('change', (st) => {
      if (st === 'active') schedule(1000); // permission may have changed in Settings
    });
    // Arrived while open: pull the change now so the in-app toast shows right away.
    const recv = Notifications.addNotificationReceivedListener((n) => {
      if ((n.request.content.data as { tag?: unknown } | undefined)?.tag === VOTE_TAG) void syncNow();
    });
    const handled = new Set<string>();
    const open = (res: Notifications.NotificationResponse | null) => {
      if (!res) return;
      const id = res.notification.request.identifier;
      const data = res.notification.request.content.data as { url?: unknown; tag?: unknown } | undefined;
      if (handled.has(id) || data?.tag !== VOTE_TAG || typeof data.url !== 'string') return;
      handled.add(id);
      const url = data.url;
      whenHydrated(() => {
        void syncNow();
        setTimeout(() => router.push(url as never), 700);
      });
    };
    void Notifications.getLastNotificationResponseAsync().then(open).catch(() => {});
    const tap = Notifications.addNotificationResponseReceivedListener(open);
    return () => {
      unsub();
      appSub.remove();
      recv.remove();
      tap.remove();
      if (timer) clearTimeout(timer);
    };
  }, []);
}

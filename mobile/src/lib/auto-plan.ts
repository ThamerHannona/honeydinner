/**
 * Sunday Auto-Plan: once a week, at the day and time you pick, FridgeGenie plans the coming
 * dinners (your eating style, allergies, what's in the kitchen, what you loved) and fills the
 * grocery list. A local notification fires at that time; the plan itself is built the moment
 * the app is next opened (or right away if it's open), so it's ready when you tap.
 */
import { useEffect } from 'react';
import { AppState } from 'react-native';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { toast, useApp } from '@/lib/store';
import { useCatalog } from '@/lib/catalog';
import { DEFAULT_PREFS, buildMagicWeek } from '@/lib/magic-plan';
import { addPlanToGroceries, planRecipe } from '@/lib/plan';
import { whenHydrated } from '@/lib/use-share-inbox';

const TAG = 'hd-autoplan';
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function autoPlanLabel(a: { day: number; hour: number; minute: number }): string {
  const h = a.hour % 12 === 0 ? 12 : a.hour % 12;
  const m = a.minute ? `:${String(a.minute).padStart(2, '0')}` : '';
  return `${DAY_NAMES[a.day]}s at ${h}${m} ${a.hour < 12 ? 'AM' : 'PM'}`;
}

/** The most recent scheduled moment at or before now. */
function lastSlot(a: { day: number; hour: number; minute: number }, now = new Date()): Date {
  const d = new Date(now);
  d.setHours(a.hour, a.minute, 0, 0);
  const back = (d.getDay() - a.day + 7) % 7;
  d.setDate(d.getDate() - back);
  if (d.getTime() > now.getTime()) d.setDate(d.getDate() - 7);
  return d;
}

/** Plan the week if a scheduled run is due and hasn't happened yet. Returns dinners placed. */
export function runAutoPlanIfDue(): number {
  const st = useApp.getState();
  const a = st.autoPlan;
  if (!a?.on || !st.onboarded) return 0;
  const slot = lastSlot(a);
  // Turned on after this week's slot already passed: wait for the next one.
  if (st.autoPlanLast && new Date(st.autoPlanLast).getTime() >= slot.getTime()) return 0;
  if (!st.autoPlanLast) { st.setAutoPlanLast(new Date().toISOString()); return 0; }
  if (!useCatalog.getState().items.length && st.recipes.length < 5) return 0; // cookbook still loading; try again soon
  st.setAutoPlanLast(new Date().toISOString());

  const prefs = st.planPrefs ?? DEFAULT_PREFS;
  const week = buildMagicWeek(prefs).filter(({ date }) => !useApp.getState().plan.some((e) => e.date === date && e.slot === 'dinner'));
  if (!week.length) return 0;
  for (const { date, recipe } of week) planRecipe(recipe, date, 'dinner');
  const entries = useApp.getState().plan.filter((e) => week.some((w) => w.date === e.date) && e.slot === 'dinner');
  const { added } = addPlanToGroceries(entries);
  toast(`FridgeGenie planned ${week.length} dinner${week.length === 1 ? '' : 's'}${added ? ` and added ${added} item${added === 1 ? '' : 's'} to your list` : ''}. 🍽️`);
  return week.length;
}

async function ensurePermission(): Promise<boolean> {
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  if (!cur.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } })).granted;
}

/** (Re)schedule the weekly reminder to match the setting. */
export async function scheduleAutoPlan(): Promise<boolean> {
  const all = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  await Promise.all(all.filter((n) => n.content.data?.tag === TAG).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier))).catch(() => {});
  const a = useApp.getState().autoPlan;
  if (!a?.on) return true;
  if (!(await ensurePermission())) return false;
  const n = (useApp.getState().planPrefs ?? DEFAULT_PREFS).days.length || 5;
  await Notifications.scheduleNotificationAsync({
    content: { title: `Your ${n} dinners are ready 🍽️`, body: 'FridgeGenie planned your week and filled your grocery list. Tap to see it.', data: { tag: TAG, url: '/plan' }, sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: a.day + 1, hour: a.hour, minute: a.minute },
  });
  return true;
}

/** Mounted once in the root layout. */
export function useAutoPlan() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const check = () => {
      if (timer) clearTimeout(timer);
      runAutoPlanIfDue();
      const a = useApp.getState().autoPlan;
      if (!a?.on) return;
      // App left open across the scheduled time: run then, too.
      const next = lastSlot(a).getTime() + 7 * 86400000;
      const wait = Math.min(next - Date.now() + 2000, 6 * 3600000);
      timer = setTimeout(check, Math.max(60000, wait));
    };
    whenHydrated(() => setTimeout(check, 2500));
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') setTimeout(check, 1200); });
    const unsubCat = useCatalog.subscribe((c, p) => { if (c.items.length && !p.items.length) check(); });
    const unsubSet = useApp.subscribe((c, p) => {
      if (c.autoPlan !== p.autoPlan) check(); // the Auto-Plan screen reschedules the reminder itself
    });
    const handled = new Set<string>();
    const open = (res: Notifications.NotificationResponse | null) => {
      if (!res) return;
      const id = res.notification.request.identifier;
      if (handled.has(id) || res.notification.request.content.data?.tag !== TAG) return;
      handled.add(id);
      whenHydrated(() => setTimeout(() => { runAutoPlanIfDue(); router.push('/plan'); }, 700));
    };
    void Notifications.getLastNotificationResponseAsync().then(open).catch(() => {});
    const tap = Notifications.addNotificationResponseReceivedListener(open);
    return () => { sub.remove(); unsubCat(); unsubSet(); tap.remove(); if (timer) clearTimeout(timer); };
  }, []);
}

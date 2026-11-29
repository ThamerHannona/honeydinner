import * as Notifications from 'expo-notifications';

/** Keep the promise on the paywall: a heads-up 2 days before the 7-day free trial turns into a paid plan. */
export async function scheduleTrialReminder(): Promise<void> {
  try {
    let perm = await Notifications.getPermissionsAsync();
    if (!perm.granted && perm.canAskAgain) perm = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
    if (!perm.granted) return;
    const when = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    when.setHours(10, 0, 0, 0);
    await Notifications.cancelScheduledNotificationAsync('hd-trial-reminder').catch(() => {});
    await Notifications.scheduleNotificationAsync({
      identifier: 'hd-trial-reminder',
      content: {
        title: 'Your free week of Plus ends in 2 days',
        body: 'Keep it and you don’t need to do anything. To cancel, open Settings → your name → Subscriptions.',
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when },
    });
  } catch {
    /* a missed reminder should never break the purchase flow */
  }
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';

const KEY = 'hd-review-asked-v1';

/**
 * Ask for an App Store rating right after a "that was great" moment (first recipe landed, first dinner
 * decided). Asked at most once from the app; Apple also limits how often the prompt can appear.
 */
export async function askForReviewOnce(delayMs = 1200): Promise<void> {
  try {
    if (await AsyncStorage.getItem(KEY)) return;
    if (!(await StoreReview.hasAction())) return;
    await AsyncStorage.setItem(KEY, String(Date.now()));
    setTimeout(() => { void StoreReview.requestReview().catch(() => {}); }, delayMs);
  } catch {
    /* never block the flow for a rating */
  }
}

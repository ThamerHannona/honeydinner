// Tap-to-talk for FridgeGenie: listens once, shows the words live, and hands back
// the final sentence ("chicken and rice, 50 grams of protein, something spicy").
// Also reads FridgeGenie's answer aloud with the on-device voice.
import { useCallback, useEffect, useRef, useState } from 'react';
import * as Speech from 'expo-speech';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useApp } from '@/lib/store';

const LANG: Record<string, string> = { en: 'en-US', ar: 'ar-SA', es: 'es-US', original: 'en-US' };

type Phase = 'idle' | 'starting' | 'listening';

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function useDictation(onFinal: (text: string) => void, onProblem?: (message: string) => void) {
  const [listening, setListening] = useState(false);
  const [partial, setPartial] = useState('');
  const finalRef = useRef('');
  // idle → starting (asked the recognizer to start) → listening (recognizer said "start").
  // Events that arrive while idle, or a stray "end" while starting, belong to an earlier
  // session and are ignored, so a late event can never end (or block) the next one.
  const phaseRef = useRef<Phase>('idle');
  const sessionRef = useRef(0);
  const startedAtRef = useRef(0);
  const lastEndedAtRef = useRef(0);
  const retriedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onFinalRef = useRef(onFinal);
  onFinalRef.current = onFinal;
  const onProblemRef = useRef(onProblem);
  onProblemRef.current = onProblem;

  const clearTimer = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
  };

  /** Back to idle so the mic can be tapped again, whatever happened. */
  const reset = useCallback(() => {
    clearTimer();
    phaseRef.current = 'idle';
    sessionRef.current += 1;
    lastEndedAtRef.current = Date.now();
    setListening(false);
  }, []);

  const finish = useCallback(() => {
    if (phaseRef.current === 'idle') return;
    reset();
    const text = finalRef.current.trim();
    if (text) onFinalRef.current(text);
    else onProblemRef.current?.('I didn’t catch that. Tap the mic and try again, a little closer to the phone.');
  }, [reset]);

  const begin = useCallback(async (session: number): Promise<boolean> => {
    // Let the previous recognition fully wind down first. Starting a new one while the old
    // task is still finishing lets the old task's late "no speech" error cancel the new one,
    // which is what made the mic stop working after a quick tap or a "didn't hear" result.
    try {
      const state = await ExpoSpeechRecognitionModule.getStateAsync();
      if (state !== 'inactive') {
        try { ExpoSpeechRecognitionModule.abort(); } catch { /* ignore */ }
        for (let i = 0; i < 15; i++) {
          await wait(100);
          if ((await ExpoSpeechRecognitionModule.getStateAsync()) === 'inactive') break;
        }
      }
    } catch { /* ignore */ }
    const sinceLast = Date.now() - lastEndedAtRef.current;
    if (sinceLast < 700) await wait(700 - sinceLast);
    if (sessionRef.current !== session) return false;
    try {
      ExpoSpeechRecognitionModule.start({
        lang: LANG[useApp.getState().recipeLanguage] ?? 'en-US',
        interimResults: true,
        continuous: false,
        addsPunctuation: true,
        contextualStrings: ['grams of protein', 'carbs', 'calories', 'FridgeGenie'],
      });
    } catch {
      return false;
    }
    // If the recognizer never says it started, don't leave the button stuck on "Listening".
    clearTimer();
    timerRef.current = setTimeout(() => {
      if (sessionRef.current === session && phaseRef.current === 'starting') {
        try { ExpoSpeechRecognitionModule.abort(); } catch { /* ignore */ }
        reset();
        onProblemRef.current?.('Voice didn’t work that time. Tap the mic to try again.');
      }
    }, 5000);
    return true;
  }, [reset]);

  useSpeechRecognitionEvent('start', () => {
    if (phaseRef.current !== 'starting') return;
    clearTimer();
    phaseRef.current = 'listening';
    startedAtRef.current = Date.now();
  });
  useSpeechRecognitionEvent('result', (e) => {
    if (phaseRef.current !== 'listening') return;
    const text = e.results?.[0]?.transcript ?? '';
    finalRef.current = text;
    setPartial(text);
    if (e.isFinal) {
      try { ExpoSpeechRecognitionModule.stop(); } catch { /* ignore */ }
      finish();
    }
  });
  useSpeechRecognitionEvent('end', () => {
    if (phaseRef.current === 'listening') finish();
  });
  useSpeechRecognitionEvent('error', (e) => {
    const phase = phaseRef.current;
    if (phase === 'idle') return;
    const code = String((e as { error?: string })?.error ?? '');
    if (code === 'aborted') return; // our own abort, or a leftover from an earlier session
    // A "no speech" a moment after starting is a leftover from the previous session,
    // not a real result: quietly start over once.
    if ((code === 'no-speech' || code === 'speech-timeout' || code === 'busy') && !finalRef.current &&
        (phase === 'starting' || Date.now() - startedAtRef.current < 1200) && !retriedRef.current) {
      retriedRef.current = true;
      clearTimer();
      try { ExpoSpeechRecognitionModule.abort(); } catch { /* ignore */ }
      phaseRef.current = 'starting';
      const session = ++sessionRef.current;
      lastEndedAtRef.current = Date.now();
      void begin(session).then((ok) => { if (!ok && sessionRef.current === session) reset(); });
      return;
    }
    try { ExpoSpeechRecognitionModule.abort(); } catch { /* ignore */ }
    reset();
    if (code === 'no-speech' || code === 'speech-timeout') onProblemRef.current?.('I didn’t hear anything. Tap the mic and talk after the beep.');
    else if (code === 'not-allowed') onProblemRef.current?.('Turn on the microphone and speech recognition for Honey, Dinner? in Settings.');
    else if (code === 'network') onProblemRef.current?.('Voice needs an internet connection right now. Try again in a moment.');
    else onProblemRef.current?.('Voice didn’t work that time. Tap the mic to try again.');
  });

  const start = useCallback(async () => {
    if (phaseRef.current !== 'idle') return true;
    Speech.stop();
    // Claim the session right away so a double tap can't start two.
    phaseRef.current = 'starting';
    const session = ++sessionRef.current;
    finalRef.current = '';
    retriedRef.current = false;
    setPartial('');
    setListening(true);
    const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync().catch(() => null);
    if (sessionRef.current !== session) return true; // stopped while asking
    if (!perm?.granted) {
      reset();
      return false;
    }
    const ok = await begin(session);
    if (!ok && sessionRef.current === session) {
      reset();
      return false;
    }
    return true;
  }, [begin, reset]);

  /** Stop listening and use what was heard so far. */
  const stop = useCallback(() => {
    const phase = phaseRef.current;
    if (phase === 'idle') return;
    if (phase === 'starting' || !finalRef.current.trim()) {
      // Stopped before anything was heard (or before the mic even opened): cancel cleanly
      // instead of asking the recognizer for a result, so the next tap starts fresh.
      try { ExpoSpeechRecognitionModule.abort(); } catch { /* ignore */ }
      reset();
      onProblemRef.current?.('I didn’t hear anything. Tap the mic and talk after the beep.');
      return;
    }
    // Ask the recognizer for its final words, then use them (or whatever was heard) within ~1.5s.
    try { ExpoSpeechRecognitionModule.stop(); } catch { /* ignore */ }
    setListening(false);
    const session = sessionRef.current;
    clearTimer();
    timerRef.current = setTimeout(() => { if (sessionRef.current === session) finish(); }, 1500);
  }, [finish, reset]);

  useEffect(() => () => {
    clearTimer();
    phaseRef.current = 'idle';
    sessionRef.current += 1;
    try { ExpoSpeechRecognitionModule.abort(); } catch { /* ignore */ }
    Speech.stop();
  }, []);

  return { listening, partial, start, stop };
}

/** FridgeGenie talks back (on-device voice, free, works offline). */
export function sayAloud(text: string) {
  Speech.stop();
  if (!text) return;
  const lang = useApp.getState().recipeLanguage;
  Speech.speak(text, { language: LANG[lang] ?? 'en-US', rate: 0.98, pitch: 1.05 });
}

export function stopSpeaking() {
  Speech.stop();
}

export interface MacroTargets {
  proteinMin?: number;
  carbsMax?: number;
  caloriesMax?: number;
  fatMax?: number;
}

/** Pull macro targets out of what someone said or typed. */
export function parseMacros(text: string): MacroTargets {
  const t = text.toLowerCase().replace(/grams?|gr\b/g, 'g');
  const out: MacroTargets = {};
  const n = (re: RegExp) => {
    const m = t.match(re);
    return m ? Number(m[1]) : undefined;
  };
  out.proteinMin = n(/(\d{1,3})\s*g?\s*(?:of\s+)?protein/) ?? n(/protein\s*(?:of\s*)?(?:at least|over|above|min(?:imum)?)?\s*(\d{1,3})/);
  out.carbsMax = n(/(?:under|less than|below|max(?:imum)?|up to|no more than)\s*(\d{1,3})\s*g?\s*(?:of\s+)?carb/) ?? n(/(\d{1,3})\s*g?\s*(?:of\s+)?carbs?\s*(?:max|or less)/);
  out.caloriesMax = n(/(?:under|less than|below|max(?:imum)?|up to|no more than)\s*(\d{3,4})\s*(?:cal|kcal|calorie)/) ?? n(/(\d{3,4})\s*(?:cal|kcal|calories)\s*(?:max|or less)/);
  out.fatMax = n(/(?:under|less than|below|max(?:imum)?|up to|no more than)\s*(\d{1,3})\s*g?\s*(?:of\s+)?fat/);
  // Plain-English targets: "low-calorie", "light", "high protein", "low carb".
  if (out.caloriesMax === undefined && /\b(low[- ]?cal(orie)?s?|light|lighter|skinny|diet)\b/.test(t)) out.caloriesMax = /dessert|snack|treat|sweet/.test(t) ? 350 : 500;
  if (out.proteinMin === undefined && /\bhigh[- ]?protein|protein[- ]?packed\b/.test(t)) out.proteinMin = 35;
  if (out.carbsMax === undefined && /\blow[- ]?carbs?\b/.test(t)) out.carbsMax = 30;
  (Object.keys(out) as (keyof MacroTargets)[]).forEach((k) => out[k] === undefined && delete out[k]);
  return out;
}

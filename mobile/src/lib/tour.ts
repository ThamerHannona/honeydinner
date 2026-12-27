import React from 'react';
import type { View } from 'react-native';
import { create } from 'zustand';

/**
 * The 30-second "first look" tour of Tonight. FridgeGenie spotlights one part of the screen at a
 * time. Parts register themselves with <TourTarget id="…">; the overlay measures them live
 * (measureInWindow), so the spotlight is right on every phone size.
 */

export type TourStepId = 'hello' | 'tonight-card' | 'tile-genie' | 'tile-week' | 'fab' | 'tab-pantry' | 'tab-groceries' | 'done';

export interface TourStep {
  id: TourStepId;
  /** Registered target to spotlight; none = a centred card. */
  target?: string;
  title: string;
  body: string;
  /** Targets inside the Tonight scroll view are scrolled into view first. */
  inScroll?: boolean;
}

export const TOUR_STEPS: TourStep[] = [
  { id: 'hello', title: 'Hi, I’m FridgeGenie!', body: 'Let me show you around. It takes 30 seconds.' },
  { id: 'tonight-card', target: 'tonight-card', inScroll: true, title: 'Tonight’s dinner', body: 'I pick one dinner for tonight from what you have. Tap “Let’s make this” to cook it, or swap it for another.' },
  { id: 'tile-genie', target: 'tile-genie', inScroll: true, title: 'What can I make?', body: 'Not feeling it? I’ll find dinners you can make right now, starting with what needs using up.' },
  { id: 'tile-week', target: 'tile-week', inScroll: true, title: 'Plan your week', body: 'Tap here to plan dinners for every night. Turn on Auto-Plan and I’ll do it for you every Sunday.' },
  { id: 'fab', target: 'fab', title: 'The + button', body: 'Save a recipe from TikTok or Instagram, or scan a receipt or your fridge so I know what you have.' },
  { id: 'tab-pantry', target: 'tab-pantry', title: 'Your kitchen', body: 'Everything you have, and what to use first. Scans fill it for you.' },
  { id: 'tab-groceries', target: 'tab-groceries', title: 'One shared list', body: 'Anything a recipe needs lands here, sorted by aisle and shared with your partner.' },
  { id: 'done', title: 'You’re all set!', body: 'Want step-by-step help with a feature? The guides walk you through each one.' },
];

interface TourState {
  /** Index into TOUR_STEPS while the tour is showing, otherwise null. */
  step: number | null;
  start: () => void;
  next: () => void;
  stop: () => void;
  /** Lets the Tonight screen scroll a target into view. */
  scrollTo: ((y: number) => void) | null;
  setScrollTo: (fn: ((y: number) => void) | null) => void;
  /** Bumped when a target lays out, so the overlay re-measures. */
  layoutTick: number;
  bump: () => void;
}

export const useTour = create<TourState>()((set, get) => ({
  step: null,
  start: () => set({ step: 0 }),
  next: () => {
    const s = get().step;
    if (s === null) return;
    set({ step: s + 1 >= TOUR_STEPS.length ? null : s + 1 });
  },
  stop: () => set({ step: null }),
  scrollTo: null,
  setScrollTo: (fn) => set({ scrollTo: fn }),
  layoutTick: 0,
  bump: () => set((s) => ({ layoutTick: s.layoutTick + 1 })),
}));

/** id → the native view to measure. Plain map: refs don't belong in React state. */
export const tourTargets = new Map<string, React.RefObject<View | null>>();

export interface Rect { x: number; y: number; w: number; h: number }

export function measureTarget(id: string): Promise<Rect | null> {
  const ref = tourTargets.get(id);
  return new Promise((resolve) => {
    const node = ref?.current;
    if (!node) return resolve(null);
    node.measureInWindow((x, y, w, h) => resolve(w > 0 && h > 0 ? { x, y, w, h } : null));
  });
}

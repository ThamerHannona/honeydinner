/** Honey, Dinner? — the single source of truth for the light design system.
 * Kept safe to load in Tailwind's Node process as well as the Expo app.
 */
export const colors = {
  cream: '#F4EDE0', paper: '#FFFFFF', ink: '#14110D', inkSoft: '#4E483F',
  muted: '#5E574D', hairline: '#D8CDB9', quietFill: '#EFE8DC',
  brandGreen: '#1DAF3A', forest: '#14702A', onGreen: '#FBF6EA',
  honey: '#F4AA22', honeyText: '#7A4E00', honeyOnForest: '#FFD36B', alert: '#FF5A3C',
  plateWheat: '#EBDDC6', plateSage: '#D9E4D6', plateRose: '#EED6D2', plateLilac: '#DEDDE8',
  checkboxBorder: '#C9BEA9', selectedCard: '#FFE7B0',
  // Fixed foregrounds for brand fills and intentionally dark cooking/camera surfaces.
  onHoney: '#14110D', onInk: '#FBF6EA', night: '#14110D',
  transparent: 'transparent', paperOverlay: '#FFFFFFDD', timerTrack: '#FFFFFF1F',
  googleYellow: '#FFC107', googleRed: '#FF3D00', googleGreen: '#4CAF50', googleBlue: '#1976D2',
  instagram: '#E1306C', facebook: '#1877F2', snapchat: '#FFFC00',
} as const;

// Compatibility names keep existing screens/data contracts intact.
const lightPalette = {
  ...colors,
  leaf: colors.brandGreen, leafDark: colors.forest, leafSoft: colors.plateSage,
  honeyDark: colors.honeyText, honeySoft: colors.selectedCard,
  creamDeep: colors.quietFill, line: colors.hairline,
  inkFaint: colors.muted, berry: colors.alert, berrySoft: colors.plateRose, white: colors.paper,
} as const;
export type ThemeColors = { [K in keyof typeof lightPalette]: string };
export const C: ThemeColors = lightPalette;
export const darkC: ThemeColors = {
  ...C,
  cream: '#191712', paper: '#26231E', white: '#26231E',
  ink: '#F4EDE0', inkSoft: '#DDD3C4', muted: '#BEB3A3', inkFaint: '#BEB3A3',
  hairline: '#544B3E', line: '#544B3E', checkboxBorder: '#897A63',
  quietFill: '#302B23', creamDeep: '#302B23', paperOverlay: '#26231EDD',
  honeyText: '#FFD36B', honeyDark: '#FFD36B', selectedCard: '#4A3619', honeySoft: '#4A3619',
  plateWheat: '#403527', plateSage: '#283D2D', plateRose: '#442C29', plateLilac: '#353342',
  leafSoft: '#283D2D', berrySoft: '#442C29',
  // Forest remains a fixed brand fill, with cream onGreen in either mode.
  forest: '#14702A', leafDark: '#65D37A',
};
export const plateTints = [C.plateWheat, C.plateSage, C.plateRose, C.plateLilac] as const;
export const fonts = {
  body: 'Nunito_500Medium', medium: 'Nunito_600SemiBold', semibold: 'Nunito_700Bold', bold: 'Nunito_800ExtraBold',
  display: 'Fraunces_600SemiBold', displayItalic: 'Fraunces_600SemiBold_Italic',
  label: 'BarlowCondensed_700Bold', logo: 'BarlowCondensed_800ExtraBold',
  hand: 'CaveatBrush_400Regular',
} as const;
export const typography = {
  screen: { fontFamily: fonts.display, fontSize: 42, lineHeight: 48, letterSpacing: -1.6 },
  recipe: { fontFamily: fonts.display, fontSize: 30, lineHeight: 34, letterSpacing: -1 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  button: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22 },
  caption: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fonts.label, fontSize: 15, lineHeight: 18, letterSpacing: 0.9, textTransform: 'uppercase' },
  badge: { fontFamily: fonts.label, fontSize: 13, lineHeight: 16, letterSpacing: 0.78, textTransform: 'uppercase' },
  logo: { fontFamily: fonts.logo, fontSize: 21, lineHeight: 23, letterSpacing: 1.26 },
} as const;
export const spacing = { unit: 8, screen: 20, xs: 8, sm: 16, md: 24, lg: 32, xl: 40, xxl: 48 } as const;
export const shape = { card: 24, hero: 28, tile: 22, pill: 999, border: 1.5, icon: 44, fab: 58, checkbox: 26, checkboxBorder: 1.75, chip: 38, button: 56, stamp: 82, plateInset: 13 } as const;
export const offsets = { cta: { x: 4, y: 4 }, hero: { x: 6, y: 6 }, fab: { x: 3, y: 3 }, selected: { x: 5, y: 5 } } as const;
export const motion = { pressScale: 0.96, rise: 10, stagger: 32, mascotDuration: 3200, pressIn: { damping: 30, stiffness: 700, mass: 0.6 }, pressOut: { damping: 24, stiffness: 420, mass: 0.7 } } as const;
export const signature = {
  highlight: { radius: 4, rotate: '-2deg', top: '16%', bottom: '4%', padding: 5 },
  genie: { radius: 16, tailRadius: 4, fontSize: 19, lineHeight: 23, rotate: '-1.2deg', avatar: 40 },
  stamp: { rotate: '-10deg', labelSize: 8 },
  logo: { radius: 10, largeSize: 52, rotate: '-3deg' },
} as const;

/** Premium lift for white cards: a warm, wide, low-opacity shadow (two-tone brand keeps
 *  HardShadow for the hero/sticker pieces; everything else floats softly). */
export const softShadow = (dark = false) => (dark
  ? { shadowColor: '#000000', shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 4 }
  : { shadowColor: '#5A3A10', shadowOpacity: 0.1, shadowRadius: 16, shadowOffset: { width: 0, height: 7 }, elevation: 4 });
// Retired soft-shadow exports: legacy surfaces remain flat, new shadows use HardShadow.
export const shadow = {};
export const shadowStrong = {};

type HapticKind = 'tap' | 'soft' | 'medium' | 'success' | 'select' | 'rigid' | 'warning' | 'check' | 'celebrate';
let lastAt = 0;
let lastKind: HapticKind | null = null;
/** One vocabulary of small, crafted haptics. "success" is a soft two-beat pop (the stock iOS
 *  success buzz is reserved for "celebrate", the few big moments), so everyday actions stay subtle. */
function impact(kind: HapticKind) {
  // Lazy loading lets Tailwind read the same file without importing native modules.
  const { Platform } = require('react-native') as typeof import('react-native');
  if (Platform.OS === 'web') return;
  // De-dupe: two triggers for one gesture within 40ms feel like a stutter.
  const now = Date.now();
  if (now - lastAt < 40 && lastKind === kind) return;
  lastAt = now; lastKind = kind;
  const H = require('expo-haptics') as typeof import('expo-haptics');
  const I = H.ImpactFeedbackStyle;
  const go = (p: Promise<unknown>) => { p.catch(() => {}); };
  const later = (ms: number, f: () => Promise<unknown>) => setTimeout(() => go(f()), ms);
  switch (kind) {
    case 'select': go(H.selectionAsync()); break;
    case 'soft': go(H.impactAsync(I.Soft)); break;
    case 'rigid': go(H.impactAsync(I.Rigid)); break;
    case 'medium': go(H.impactAsync(I.Medium)); break;
    case 'warning': go(H.notificationAsync(H.NotificationFeedbackType.Warning)); break;
    case 'check': go(H.impactAsync(I.Rigid)); later(70, () => H.impactAsync(I.Soft)); break; // tick-tock
    case 'success': go(H.impactAsync(I.Light)); later(85, () => H.impactAsync(I.Soft)); break; // soft pop
    case 'celebrate': go(H.notificationAsync(H.NotificationFeedbackType.Success)); later(220, () => H.impactAsync(I.Soft)); break;
    default: go(H.impactAsync(I.Light));
  }
}
export const haptic = {
  tap: () => impact('tap'), soft: () => impact('soft'), medium: () => impact('medium'), select: () => impact('select'),
  rigid: () => impact('rigid'), warning: () => impact('warning'), success: () => impact('success'),
  check: () => impact('check'), celebrate: () => impact('celebrate'),
};
export const inputStyle = {
  height: 52, borderRadius: shape.tile, backgroundColor: C.paper,
  borderWidth: shape.border, borderColor: C.hairline, paddingHorizontal: spacing.sm,
  fontFamily: fonts.medium, fontSize: 15, color: C.ink,
} as const;
export const theme = { colors, fonts, typography, spacing, shape, offsets, motion, signature, plateTints } as const;

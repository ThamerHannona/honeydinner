import React, { useEffect } from 'react';
import { Platform, Pressable, type PressableProps, type StyleProp, StyleSheet, Text, type TextProps, type TextStyle, View, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, FadeIn, FadeInDown, SlideInLeft, SlideInRight, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { cn } from '@/lib/cn';
import { fonts, haptic, motion, offsets, shape, signature, softShadow, typography } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import type { Member } from '@/lib/types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GenieAvatar } from './fridge-genie';

type Weight = 'regular' | 'semibold' | 'bold' | 'extrabold';
const BODY: Record<Weight, string> = { regular: fonts.body, semibold: fonts.semibold, bold: fonts.bold, extrabold: fonts.bold };

const RTL_CHARS = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;

export function Txt({ weight = 'regular', display = false, label = false, italic = false, className, style, ...rest }: TextProps & { weight?: Weight; display?: boolean; label?: boolean; italic?: boolean; className?: string }) {
  const flat = StyleSheet.flatten(style);
  const isLabel = !display && (label || className?.split(' ').includes('uppercase') || flat?.textTransform === 'uppercase');
  const isItalic = italic || flat?.fontStyle === 'italic';
  const font = display ? isItalic ? fonts.displayItalic : fonts.display : isLabel ? weight === 'extrabold' ? fonts.logo : fonts.label : BODY[weight];
  // Arabic (or Hebrew/Persian) recipe text reads right-to-left: align it to the right
  // unless the layout explicitly centers it.
  const firstText = typeof rest.children === 'string' ? rest.children : Array.isArray(rest.children) && typeof rest.children[0] === 'string' ? rest.children[0] : '';
  const rtl = !!firstText && RTL_CHARS.test(firstText);
  const rtlStyle = rtl ? { writingDirection: 'rtl' as const, textAlign: flat?.textAlign === 'center' || className?.includes('text-center') ? ('center' as const) : ('right' as const) } : null;
  return <Text {...rest} className={cn('text-ink text-base', className)} style={[
    { fontFamily: display || isLabel ? font : Platform.OS === 'ios' ? 'System' : 'sans-serif', fontWeight: display || isLabel ? undefined : weight === 'regular' ? '400' : weight === 'semibold' ? '600' : '700' }, isLabel && { ...typography.badge }, style, rtlStyle,
    // A size set in `style` keeps text-base's 24px line height unless we give it one, which clips tall
    // serif letters (the tops of l, i, h) at bigger sizes. Give every custom size a line height that fits.
    typeof flat?.fontSize === 'number' && flat.lineHeight == null && !className?.includes('leading-') && { lineHeight: Math.round(flat.fontSize * (display ? 1.2 : 1.32)) },
    // Use the real italic face rather than synthetic italic on serif headlines.
    display && isItalic && { fontFamily: fonts.displayItalic, fontStyle: 'normal' },
  ]} />;
}

const APressable = Animated.createAnimatedComponent(Pressable);
export function PressableScale({ children, style, scaleTo = motion.pressScale, haptics = true, onPress, className, revealIndex, ...rest }: Omit<PressableProps, 'style'> & { style?: ViewStyle | ViewStyle[]; scaleTo?: number; haptics?: boolean; className?: string; revealIndex?: number }) {
  const reduced = useReducedMotion();
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  const node = <APressable {...rest} accessibilityRole={rest.accessibilityRole ?? 'button'}
    aria-checked={rest['aria-checked'] ?? rest.accessibilityState?.checked}
    aria-selected={rest['aria-selected'] ?? rest.accessibilityState?.selected}
    aria-disabled={rest['aria-disabled'] ?? rest.accessibilityState?.disabled ?? rest.disabled ?? undefined}
    aria-busy={rest['aria-busy'] ?? rest.accessibilityState?.busy}
    onPressIn={(e) => { if (!reduced) s.value = withSpring(scaleTo, motion.pressIn); rest.onPressIn?.(e); }}
    onPressOut={(e) => { if (!reduced) s.value = withSpring(1, motion.pressOut); rest.onPressOut?.(e); }}
    onPress={(e) => { if (haptics) { if (rest.accessibilityRole === 'checkbox' || rest.accessibilityRole === 'switch' || rest.accessibilityRole === 'radio' || rest.accessibilityRole === 'tab' || rest.accessibilityState?.selected !== undefined) haptic.select(); else haptic.tap(); } onPress?.(e); }} style={[{ minWidth: 44, minHeight: 44, justifyContent: 'center' }, a, style, { minWidth: 44, minHeight: 44 }]}>{children}</APressable>;
  const content = className ? <View className={className}>{node}</View> : node;
  return revealIndex === undefined ? content : <ListReveal index={revealIndex}>{content}</ListReveal>;
}

/** A duplicate shape, not a native drop shadow. No blur on any platform. */
/**
 * Depth under a card or button. Final design (Dec 2026): a soft, low shadow instead of the old offset
 * ink block, so the app reads calm and premium. Same props, so every screen updates at once.
 */
export function HardShadow({ children, y = offsets.cta.y, radius = shape.card, enabled = true, style }: { children: React.ReactNode; color?: string; x?: number; y?: number; radius?: number; enabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const { isDark } = useTheme();
  return <View style={[{ position: 'relative', borderRadius: radius }, enabled ? { shadowColor: '#14110D', shadowOpacity: isDark ? 0.35 : 0.1, shadowRadius: 14, shadowOffset: { width: 0, height: Math.min(8, Math.max(3, y + 2)) }, elevation: 4 } : null, style]}>
    {children}
  </View>;
}

export function Highlight({ children, testID, style }: { children: React.ReactNode; testID?: string; style?: TextStyle }) {
  const { C } = useTheme();
  return <View testID={testID} style={{ position: 'relative', alignSelf: 'flex-start', paddingHorizontal: signature.highlight.padding }}>
    <View accessible={false} pointerEvents="none" style={{ position: 'absolute', top: signature.highlight.top, bottom: signature.highlight.bottom, left: 0, right: 0, borderRadius: signature.highlight.radius, backgroundColor: C.honey, transform: [{ rotate: signature.highlight.rotate }] }} />
    <Txt display italic style={{ color: C.onHoney, ...style }}>{children}</Txt>
  </View>;
}

/**
 * FridgeGenie's voice: a small handwritten note from the mascot that slides in from
 * the edge of the screen. Paper + ink (not a solid green block) so it reads as an
 * aside and never competes with the screen's real content.
 */
export function GenieBubble({ text, children, testID, style, avatar = true, slideFrom = 'left', delay = 0 }: { text?: string; children?: React.ReactNode; testID?: string; style?: StyleProp<ViewStyle>; avatar?: boolean; slideFrom?: 'left' | 'right' | null; delay?: number }) {
  const { C } = useTheme();
  const reduced = useReducedMotion();
  const entering = reduced || !slideFrom ? undefined : (slideFrom === 'right' ? SlideInRight : SlideInLeft).delay(delay).springify().damping(20).stiffness(80).mass(1);
  const g = signature.genie;
  return <Animated.View entering={entering} testID={testID} accessibilityRole="text" style={[{ flexDirection: 'row', alignItems: 'flex-end', gap: 4 }, style]}>
    {avatar ? <View style={{ marginBottom: -2 }}><GenieAvatar size={g.avatar} /></View> : null}
    <View style={{ flexShrink: 1, backgroundColor: C.paper, borderRadius: g.radius, borderBottomLeftRadius: avatar ? g.tailRadius : g.radius, borderWidth: 1.5, borderColor: C.ink, paddingHorizontal: 14, paddingTop: 7, paddingBottom: 8, transform: [{ rotate: g.rotate }], shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 3 } }}>
      <Txt style={{ fontFamily: fonts.hand, fontSize: g.fontSize, lineHeight: g.lineHeight, color: C.ink }}>{children ?? text}</Txt>
    </View>
  </Animated.View>;
}

export function MatchStamp({ have, total, testID }: { have: number; total: number; testID?: string }) {
  const { C } = useTheme();
  return <View testID={testID} accessibilityLabel={`${have} of ${total} ingredients in your kitchen`} style={{ width: shape.stamp, height: shape.stamp, borderRadius: shape.stamp / 2, backgroundColor: C.ink, justifyContent: 'center', alignItems: 'center', transform: [{ rotate: signature.stamp.rotate }] }}>
    <View style={{ flexDirection: 'row', alignItems: 'baseline' }}><Txt display style={{ fontSize: 36, lineHeight: 40, color: C.cream }}>{have}</Txt><Txt display style={{ fontSize: 20, color: C.honey }}>/{total}</Txt></View>
    <Txt label style={{ fontSize: signature.stamp.labelSize, lineHeight: 10, letterSpacing: 0.48, color: C.cream }}>In your kitchen</Txt>
  </View>;
}

export function StatusDot({ status }: { status: 'today' | 'soon' | 'fresh' }) {
  const { C } = useTheme();
  return <View accessibilityLabel={status} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: status === 'today' ? C.alert : status === 'soon' ? C.honey : C.brandGreen, borderWidth: status === 'soon' ? 1 : 0, borderColor: C.ink }} />;
}

/** The framed plate can contain a real recipe photo; no recipe assets are replaced. */
export function Plate({ children, size, testID }: { children?: React.ReactNode; size: number; testID?: string }) {
  const { C } = useTheme();
  return <View testID={testID} style={{ width: size, height: size, borderRadius: size / 2, borderWidth: shape.border, borderColor: C.ink, backgroundColor: C.paper, padding: shape.plateInset }}>
    <View style={{ flex: 1, borderRadius: size / 2, borderWidth: shape.border, borderColor: C.ink, overflow: 'hidden' }}>{children}</View>
  </View>;
}

export function Button({ label, onPress, variant = 'primary', icon, testID, disabled, loading, className }: { label: string; onPress?: () => void; variant?: 'primary' | 'honey' | 'outline' | 'ghost' | 'dark'; icon?: React.ReactNode; testID?: string; disabled?: boolean; loading?: boolean; className?: string }) {
  const { C } = useTheme();
  const dark = variant === 'primary' || variant === 'dark';
  const fg = dark ? C.cream : variant === 'honey' ? C.onHoney : variant === 'ghost' ? C.leafDark : C.ink;
  return <PressableScale testID={testID} onPress={disabled || loading ? undefined : onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled || !!loading, busy: !!loading }} disabled={disabled || loading}>
    <HardShadow color={C.honey} radius={shape.pill} enabled={dark ? !disabled : false}>
      <View className={cn('flex-row items-center justify-center rounded-full px-6', className)} style={{ minHeight: shape.button, paddingVertical: 14, gap: 8, opacity: disabled ? 0.4 : 1, backgroundColor: dark ? C.ink : variant === 'honey' ? C.honey : C.transparent, borderWidth: variant === 'outline' ? shape.border : 0, borderColor: C.ink }}>
        {loading ? <Skeleton testID={testID ? `${testID}-loading` : 'button-loading'} width={18} height={18} borderRadius={9} style={{ backgroundColor: fg }} /> : icon}
        <Txt weight="bold" style={[typography.button, { color: fg }]}>{label}</Txt>
      </View>
    </HardShadow>
  </PressableScale>;
}

export function IconButton({ children, onPress, testID, label, className, style }: { children: React.ReactNode; onPress?: () => void; testID?: string; label: string; className?: string; style?: ViewStyle }) {
  return <PressableScale testID={testID} onPress={onPress} accessibilityLabel={label} accessibilityRole="button" hitSlop={6}>
    <View className={cn('h-11 w-11 items-center justify-center rounded-full bg-cream-deep', className)} style={style}>{children}</View>
  </PressableScale>;
}

export function Chip({ label, active, onPress, icon, testID }: { label: string; active?: boolean; onPress?: () => void; icon?: React.ReactNode; testID?: string }) {
  const { C } = useTheme();
  return <PressableScale testID={testID} onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!active }} style={{ minHeight: shape.icon, justifyContent: 'center' }}>
    <View className="flex-row items-center rounded-full px-4" style={{ height: shape.chip, gap: 6, borderWidth: shape.border, borderColor: C.ink, backgroundColor: active ? C.ink : C.transparent }}>
      {icon}<Txt label style={{ color: active ? C.cream : C.ink }}>{label}</Txt>
    </View>
  </PressableScale>;
}

export function Avatar({ member, size = 32, ring = false }: { member?: Member; size?: number; ring?: boolean }) {
  const { C } = useTheme();
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: member?.color ?? C.muted, alignItems: 'center', justifyContent: 'center', borderWidth: shape.border, borderColor: C.ink, ...(ring ? { margin: 2 } : {}) }}>
    <Txt weight="bold" style={{ color: C.cream, fontSize: size * 0.42 }}>{member?.initials ?? '?'}</Txt>
  </View>;
}

export function MatchBadge({ have, total, compact = false, ingredients = false, testID }: { have: number; total: number; compact?: boolean; ingredients?: boolean; testID?: string }) {
  const { C } = useTheme();
  const full = have === total && total > 0;
  const close = total - have <= 2;
  return <View testID={testID} className="flex-row items-center self-start rounded-full px-2.5 py-1" style={{ backgroundColor: full ? C.brandGreen : close ? C.honey : C.paper, borderWidth: shape.border, borderColor: C.ink }}>
    <Txt label style={{ color: full || close ? C.onHoney : C.ink }}>{compact ? `${have}/${total}` : ingredients ? `You have ${have}/${total} ingredients` : full ? `You have all ${total}` : `You have ${have}/${total}`}</Txt>
  </View>;
}

/** The one card style for secondary surfaces: paper, hairline edge, soft radius. The honey hero card is the only loud card on a screen. */
const OUTER_KEYS = new Set(['margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical', 'flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf', 'width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'position', 'top', 'bottom', 'left', 'right', 'zIndex', 'transform', 'opacity']);

/** White card with a soft warm shadow. The shadow sits on an outer view because the inner
 *  one clips its children to the rounded corners (iOS drops shadows on clipped views). */
export function Card({ children, testID, style, padded = true, flat = false }: { children: React.ReactNode; testID?: string; style?: StyleProp<ViewStyle>; padded?: boolean; flat?: boolean }) {
  const { C, isDark } = useTheme();
  const flatStyle = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>;
  const outer: Record<string, unknown> = {};
  const inner: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(flatStyle)) (OUTER_KEYS.has(k) ? outer : inner)[k] = v;
  const radius = typeof inner.borderRadius === 'number' ? inner.borderRadius : 20;
  return (
    <View testID={testID} style={[{ borderRadius: radius, backgroundColor: (inner.backgroundColor as string) ?? C.paper }, flat ? null : softShadow(isDark), outer as ViewStyle]}>
      <View style={[{ flexGrow: 1, backgroundColor: C.paper, borderRadius: radius, borderWidth: 1, borderColor: C.hairline, overflow: 'hidden' }, padded && { padding: 14 }, inner as ViewStyle]}>{children}</View>
    </View>
  );
}

/** Section header: small caps label with an optional action on the right. */
export function SectionHeader({ children, right, style }: { children: React.ReactNode; right?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }, style]}><Txt label weight="extrabold" accessibilityRole="header" style={typography.label}>{children}</Txt>{right}</View>;
}

export function SectionTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return <View className="mb-3 flex-row items-end justify-between px-5"><Txt label style={typography.label}>{children}</Txt>{right}</View>;
}

type AnimProps = React.ComponentProps<typeof Animated.View>;
type AViewProps = { entering?: AnimProps['entering']; exiting?: AnimProps['exiting']; layout?: AnimProps['layout']; className?: string; style?: StyleProp<ViewStyle>; testID?: string; children?: React.ReactNode };
export function AView({ entering, exiting, layout, className, style, children, testID }: AViewProps) {
  const reduced = useReducedMotion();
  return <Animated.View entering={reduced ? undefined : entering} exiting={reduced ? undefined : exiting} layout={reduced ? undefined : layout}><View className={className} style={style} testID={testID}>{children}</View></Animated.View>;
}

/** Quiet loading placeholder; respects the device's Reduce Motion setting. */
export function Skeleton({ width = '100%', height = 18, borderRadius = 9, testID = 'skeleton', style }: { width?: number | string; height?: number; borderRadius?: number; testID?: string; style?: StyleProp<ViewStyle> }) {
  const { C } = useTheme();
  const reduced = useReducedMotion();
  const opacity = useSharedValue(0.55);
  useEffect(() => {
    opacity.value = reduced ? 0.65 : withRepeat(withTiming(0.95, { duration: 900 }), -1, true);
    return () => cancelAnimation(opacity);
  }, [reduced, opacity]);
  const animation = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View testID={testID} accessibilityLabel="Loading" accessibilityState={{ busy: true }} style={[{ width: width as ViewStyle['width'], height, borderRadius, backgroundColor: C.hairline }, animation, style]} />;
}

/** A short content reveal, never a large or distracting slide. */
export function ListReveal({ children, index = 0, style }: { children: React.ReactNode; index?: number; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  return <Animated.View entering={reduced ? undefined : FadeInDown.duration(220).delay(Math.min(index, 5) * 35)} style={style}>{children}</Animated.View>;
}

/** Cream strip behind the status bar / Dynamic Island so scrolled content never runs under the clock. */
export function StatusScrim({ visible = true }: { visible?: boolean }) {
  const { C } = useTheme();
  const insets = useSafeAreaInsets();
  if (!visible) return null;
  return <Animated.View entering={FadeIn.duration(150)} pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: C.cream, opacity: 0.96, zIndex: 50 }} />;
}

/** Segmented control whose ink pill glides between options (same feel as the tab bar). */
export function SlidingSegments<K extends string>({ options, value, onChange, testID, height = 44, track, pill, testIDPrefix }: { options: readonly { key: K; label: string; icon?: (on: boolean) => React.ReactNode }[]; value: K; onChange: (k: K) => void; testID?: string; height?: number; track?: StyleProp<ViewStyle>; pill?: string; testIDPrefix?: string }) {
  const { C } = useTheme();
  const reduced = useReducedMotion();
  const [w, setW] = React.useState(0);
  const idx = Math.max(0, options.findIndex((o) => o.key === value));
  const x = useSharedValue(idx);
  React.useEffect(() => { x.value = reduced ? idx : withSpring(idx, { damping: 26, stiffness: 320, mass: 0.7 }); }, [idx, reduced, x]);
  // Width comes from plain React state (never a worklet value that can stay 0 after a remount, which left the
  // pill invisible: cream label on a white track). Only the slide is animated, and it re-runs when width changes.
  const seg = w / Math.max(1, options.length);
  const pillStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * seg }, { scaleX: 1 + 0.06 * Math.abs(Math.sin(x.value * Math.PI)) }] }), [seg]);
  return (
    <View testID={testID} accessibilityRole="tablist" style={[{ borderRadius: 999, padding: 4 }, track]}>
      <View style={{ flexDirection: 'row' }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w ? <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, height, borderRadius: 999, width: seg, backgroundColor: pill ?? C.ink }, pillStyle]} /> : null}
      {options.map((o) => {
        const on = o.key === value;
        return (
          <PressableScale key={o.key} testID={testIDPrefix ? `${testIDPrefix}${o.key}` : undefined} accessibilityRole="tab" accessibilityLabel={o.label} accessibilityState={{ selected: on }} haptics={false} scaleTo={0.97} style={{ flex: 1 }} onPress={() => { if (!on) { haptic.select(); onChange(o.key); } }}>
            <View style={{ height, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 999, backgroundColor: w ? 'transparent' : on ? (pill ?? C.ink) : 'transparent' }}>
              {o.icon ? o.icon(on) : null}
              <Txt weight="extrabold" style={{ fontSize: 14, color: on ? C.cream : C.inkSoft }}>{o.label}</Txt>
            </View>
          </PressableScale>
        );
      })}
      </View>
    </View>
  );
}

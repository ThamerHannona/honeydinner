import { C as staticC } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Globe, Image as ImageIcon, Sparkles } from 'lucide-react-native';
import { fonts, offsets, shape, signature, typography } from '@/lib/theme';
import type { SourcePlatform } from '@/lib/types';
import { GenieBubble, Txt } from './ui';
import { FridgeMascot, GenieAvatar } from './fridge-genie';
export { AnimatedFridgeGenie, FridgeMascot, GenieAvatar } from './fridge-genie';

/* ---------- Condensed speech-bubble wordmark ---------- */

type LogoSize = 'sm' | 'md' | 'lg';

// Duplicate the complete silhouette for an absolute hard shadow, tail included.
function LogoShape({ width, height, tail, color, outlined = false }: {
  width: number; height: number; tail: number; color: string; outlined?: boolean;
}) {
  const { C } = useTheme();
  const r = signature.logo.radius;
  const bubble = `M${r} 0H${width - r}Q${width} 0 ${width} ${r}V${height - r}Q${width} ${height} ${width - r} ${height}H${tail + r}L0 ${height + tail}V${r}Q0 0 ${r} 0Z`;
  return (
    <Svg width={width + shape.border * 2} height={height + tail + shape.border * 2}
      viewBox={`${-shape.border} ${-shape.border} ${width + shape.border * 2} ${height + tail + shape.border * 2}`}>
      <Path d={bubble} fill={color} stroke={outlined ? C.ink : color}
        strokeWidth={outlined ? shape.border : 0} />
    </Svg>
  );
}

export function LogoBubble({ size = 'md', inverted = false, testID = 'app-logo' }: {
  size?: LogoSize; inverted?: boolean; testID?: string;
}) {
  const { C } = useTheme();
  const large = size === 'lg';
  const width = large ? 232 : 148;
  const height = large ? 146 : 33;
  const tail = large ? 16 : 5;
  const bg = inverted ? C.onGreen : C.brandGreen;
  const fg = inverted ? C.forest : C.onGreen;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Honey, Dinner?" testID={testID}
      style={{ width: large ? 244 : width + shape.border * 2, height: large ? 183 : height + tail + shape.border * 2 }}>
      <View style={{ width: width + shape.border * 2, height: height + tail + shape.border * 2,
        marginTop: large ? 8 : 0, transform: large ? [{ rotate: signature.logo.rotate }] : undefined }}>
        {large ? (
          <View pointerEvents="none" style={{ position: 'absolute', left: offsets.hero.x, top: offsets.hero.y }}>
            <LogoShape width={width} height={height} tail={tail} color={C.ink} outlined />
          </View>
        ) : null}
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0 }}>
          <LogoShape width={width} height={height} tail={tail} color={bg} outlined={large} />
        </View>
        <View style={{ height: height + shape.border * 2, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ ...typography.logo, fontFamily: fonts.logo, color: fg, textAlign: 'center',
            fontSize: large ? signature.logo.largeSize : typography.logo.fontSize,
            lineHeight: large ? 54 : typography.logo.lineHeight,
            includeFontPadding: false }}>
            {large ? 'HONEY,\nDINNER?' : 'HONEY, DINNER?'}
          </Text>
        </View>
      </View>
    </View>
  );
}

export function Logo({ size = 'md', inverted = false }: { size?: 'sm' | 'md' | 'lg'; inverted?: boolean }) {
  return <LogoBubble size={size} inverted={inverted} />;
}

export function GenieLine({ text }: { text: string; tone?: 'light' | 'honey' }) {
  // Legacy tone remains accepted; all Genie messages use the shared forest bubble.
  return (
    <View className="flex-row items-center" style={{ gap: 10 }} testID="genie-line">
      <GenieAvatar size={36} />
      <GenieBubble text={text} style={{ flex: 1 }} />
    </View>
  );
}


/* ---------- Platform icons ---------- */

export const PLATFORM_COLOR: Record<SourcePlatform, string> = {
  tiktok: staticC.ink,
  instagram: staticC.instagram,
  facebook: staticC.facebook,
  snapchat: staticC.snapchat,
  web: staticC.forest,
  photo: staticC.honeyText,
  genie: staticC.forest,
};

export function PlatformGlyph({ platform, size = 14, color }: { platform: SourcePlatform; size?: number; color?: string }) {
  const { C } = useTheme();
  const fg = color ?? (platform === 'snapchat' ? C.onHoney : C.onGreen);
  switch (platform) {
    case 'tiktok':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M14.6 3h-3.1v12.2a2.7 2.7 0 1 1-2.7-2.7c.3 0 .6 0 .8.1V9.4a5.9 5.9 0 1 0 5 5.8V9.3a7.4 7.4 0 0 0 4.4 1.4V7.6a4.4 4.4 0 0 1-4.4-4.6z" fill={fg} />
        </Svg>
      );
    case 'instagram':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x="3.5" y="3.5" width="17" height="17" rx="5" stroke={fg} strokeWidth="2" />
          <Circle cx="12" cy="12" r="3.8" stroke={fg} strokeWidth="2" />
          <Circle cx="17.2" cy="6.8" r="1.2" fill={fg} />
        </Svg>
      );
    case 'facebook':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H8v3h2.5V21h3z" fill={fg} />
        </Svg>
      );
    case 'snapchat':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path
            d="M12 3c3 0 5 2.2 5 5.2v2.3l1.6-.5c.5-.1.9.4.6.8-.4.6-1.3 1-2 1.2.4 1.6 1.7 3 3.3 3.5.4.1.4.7 0 .8-.8.3-1.6.4-2 .6-.2.3-.2 1-.6 1.1-.6.1-1.4-.2-2.3 0-1 .2-1.8 1.5-3.6 1.5s-2.6-1.3-3.6-1.5c-.9-.2-1.7.1-2.3 0-.4-.1-.4-.8-.6-1.1-.4-.2-1.2-.3-2-.6-.4-.1-.4-.7 0-.8 1.6-.5 2.9-1.9 3.3-3.5-.7-.2-1.6-.6-2-1.2-.3-.4.1-.9.6-.8l1.6.5V8.2C7 5.2 9 3 12 3z"
            fill={C.onInk}
            stroke={C.onHoney}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </Svg>
      );
    case 'web':
      return <Globe size={size} color={fg} strokeWidth={2.4} />;
    case 'photo':
      return <ImageIcon size={size} color={fg} strokeWidth={2.4} />;
    case 'genie':
      return <Sparkles size={size} color={fg} strokeWidth={2.4} />;
  }
}

/* ---------- Official TikTok / Instagram app-icon logos ---------- */

/** Official TikTok note mark (Simple Icons, CC0), 24×24. */
export const TIKTOK_LOGO_PATH =
  'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z';

/** Official Instagram glyph (Simple Icons, CC0), 24×24. */
export const INSTAGRAM_LOGO_PATH =
  'M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077';

/** Full-color app-icon versions of the TikTok and Instagram logos. */
export function OfficialLogo({ platform, size = 34 }: { platform: 'tiktok' | 'instagram'; size?: number }) {
  if (platform === 'tiktok') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityLabel="TikTok">
        <Rect width="24" height="24" rx="6.4" fill="#000000" />
        <G transform="translate(4.66 5.04) scale(0.58)">
          <Path d={TIKTOK_LOGO_PATH} fill="#25F4EE" transform="translate(-0.95 -0.95)" />
          <Path d={TIKTOK_LOGO_PATH} fill="#FE2C55" transform="translate(0.95 0.95)" />
          <Path d={TIKTOK_LOGO_PATH} fill="#FFFFFF" />
        </G>
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityLabel="Instagram">
      <Defs>
        <RadialGradient id="hd-instagram-logo" cx="7.2" cy="25.7" r="30.7" fx="7.2" fy="25.7" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#FDF497" />
          <Stop offset="0.05" stopColor="#FDF497" />
          <Stop offset="0.45" stopColor="#FD5949" />
          <Stop offset="0.6" stopColor="#D6249F" />
          <Stop offset="0.9" stopColor="#285AEB" />
        </RadialGradient>
      </Defs>
      <Rect width="24" height="24" rx="6.4" fill="url(#hd-instagram-logo)" />
      <G transform="translate(5 5) scale(0.5833)">
        <Path d={INSTAGRAM_LOGO_PATH} fill="#FFFFFF" />
      </G>
    </Svg>
  );
}

export function PlatformBadge({ platform, size = 24 }: { platform: SourcePlatform; size?: number }) {
  const { C } = useTheme();
  return (
    <View
      testID={`platform-badge-${platform}`}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: PLATFORM_COLOR[platform],
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1.5,
        borderColor: C.paper,
      }}
    >
      <PlatformGlyph platform={platform} size={size * 0.55} />
    </View>
  );
}

/** A labeled source chip; the compact circular overlay badge remains unchanged. */
export function PlatformPill({ platform, label }: { platform: SourcePlatform; label?: string }) {
  const { C } = useTheme();
  const names: Record<SourcePlatform, string> = {
    tiktok: 'TikTok', instagram: 'Instagram', facebook: 'Facebook',
    snapchat: 'Snapchat', web: 'Web', photo: 'Photo', genie: 'FridgeGenie',
  };
  return (
    <View testID={`platform-pill-${platform}`} accessibilityLabel={label ?? names[platform]}
      className="flex-row items-center self-start px-3 py-1.5"
      style={{ gap: 6, borderRadius: shape.pill, backgroundColor: C.paper,
        borderColor: C.hairline, borderWidth: shape.border }}>
      <PlatformGlyph platform={platform} size={14} color={C.ink} />
      <Text style={{ ...typography.badge, color: C.ink }}>{label ?? names[platform]}</Text>
    </View>
  );
}

/* ---------- Illustrations for empty states ---------- */

export type IllustrationKind = 'fridge' | 'book' | 'basket' | 'bowl';

export function Illustration({ kind, size = 160 }: { kind: IllustrationKind; size?: number }) {
  const { C } = useTheme();
  if (kind === 'fridge') return <FridgeMascot size={size * 0.8} />;
  return (
    <Svg width={size} height={size} viewBox="0 0 160 160">
      <Circle cx="80" cy="84" r="66" fill={C.honeySoft} />
      <Ellipse cx="80" cy="140" rx="46" ry="6" fill={C.creamDeep} />
      {kind === 'book' ? (
        <G>
          <Path d="M28 50 Q54 40 80 52 V128 Q54 116 28 126 Z" fill={C.paper} stroke={C.leaf} strokeWidth="4" strokeLinejoin="round" />
          <Path d="M132 50 Q106 40 80 52 V128 Q106 116 132 126 Z" fill={C.paper} stroke={C.leaf} strokeWidth="4" strokeLinejoin="round" />
          <Path d="M40 66 Q54 61 68 66 M40 80 Q54 75 68 80 M40 94 Q54 89 64 93" stroke={C.line} strokeWidth="4" strokeLinecap="round" fill="none" />
          <Rect x="92" y="62" width="30" height="30" rx="8" fill={C.honey} />
          <Path d="M101 77 l5 5 9 -10" stroke={C.paper} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Path d="M118 26 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill={C.honey} />
        </G>
      ) : null}
      {kind === 'basket' ? (
        <G>
          <Path d="M52 70 Q80 22 108 70" stroke={C.honeyDark} strokeWidth="6" fill="none" strokeLinecap="round" />
          <Circle cx="66" cy="62" r="13" fill={C.berry} />
          <Circle cx="92" cy="60" r="12" fill={C.leaf} />
          <Path d="M92 48 q4 -8 10 -6" stroke={C.leafDark} strokeWidth="3" fill="none" strokeLinecap="round" />
          <Path d="M34 70 H126 L116 128 Q115 134 109 134 H51 Q45 134 44 128 Z" fill={C.honey} />
          <Path d="M58 84 V120 M80 84 V120 M102 84 V120" stroke={C.honeyDark} strokeWidth="4" strokeLinecap="round" />
        </G>
      ) : null}
      {kind === 'bowl' ? (
        <G>
          <Path d="M62 40 q-6 -10 2 -18 M80 38 q-6 -10 2 -18 M98 40 q-6 -10 2 -18" stroke={C.inkFaint} strokeWidth="4" fill="none" strokeLinecap="round" opacity={0.5} />
          <Ellipse cx="80" cy="70" rx="52" ry="12" fill={C.leafSoft} />
          <Path d="M28 70 H132 Q130 128 80 130 Q30 128 28 70 Z" fill={C.leaf} />
          <Circle cx="64" cy="66" r="7" fill={C.honey} />
          <Circle cx="88" cy="64" r="6" fill={C.berry} />
          <Circle cx="104" cy="68" r="5" fill={C.honey} />
          <Path d="M66 92 q14 10 28 0" stroke={C.paper} strokeWidth="4" fill="none" strokeLinecap="round" />
        </G>
      ) : null}
    </Svg>
  );
}

export function EmptyState({
  kind,
  title,
  line,
  action,
  testID,
}: {
  kind: IllustrationKind;
  title: string;
  line: string;
  action?: React.ReactNode;
  testID?: string;
}) {
  return (
    <View className="items-center px-10 py-10" testID={testID}>
      <Illustration kind={kind} />
      <Txt display weight="bold" className="mt-5 text-center text-[22px]">
        {title}
      </Txt>
      <GenieBubble text={line} testID="empty-state-genie-message" style={{ marginTop: 8, alignSelf: 'stretch' }} />
      {action ? <View className="mt-6 w-full">{action}</View> : null}
    </View>
  );
}

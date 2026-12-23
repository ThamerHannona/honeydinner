import React from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

/**
 * Small, static FridgeGenie mascot for icons, badges and tips (the Final design's mascot accent).
 * The animated, full-size genie is AnimatedFridgeGenie in fridge-genie.tsx.
 */
export function GenieIcon({ size = 36, face = true }: { size?: number; face?: boolean }) {
  const w = size * (132 / 150);
  const sw = size < 30 ? 7 : 5;
  return (
    <Svg width={w} height={size} viewBox="0 0 132 150" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <G stroke="#14110D" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
        <Path d="M66 22c-6-12-18-14-24-10 6 2 12 7 14 14" fill="#2E9E4F" />
        <Path d="M68 22c6-12 18-14 24-10-6 2-12 7-14 14" fill="#2E9E4F" />
        <Rect x={40} y={30} width={62} height={92} rx={18} fill="#1F7A3A" />
        <Rect x={32} y={34} width={62} height={92} rx={18} fill="#2E9E4F" />
        <Path d="M33 66h60" fill="none" />
        {face ? <Rect x={82} y={44} width={5} height={16} rx={2.5} fill="#FFD36B" /> : null}
        {face ? <Rect x={82} y={74} width={5} height={22} rx={2.5} fill="#FFD36B" /> : null}
        {face ? <Path d="M55 106c4 5 12 5 16 0" fill="none" /> : null}
        <Path d="M44 128v12M78 128v12" fill="none" />
      </G>
      <Circle cx={54} cy={88} r={face ? 5.5 : 6} fill="#14110D" />
      <Circle cx={72} cy={88} r={face ? 5.5 : 6} fill="#14110D" />
      {face ? <Circle cx={56} cy={86} r={1.8} fill="#FFFFFF" /> : null}
      {face ? <Circle cx={74} cy={86} r={1.8} fill="#FFFFFF" /> : null}
      {face ? <Ellipse cx={46} cy={99} rx={5} ry={3} fill="#F49A7A" /> : null}
      {face ? <Ellipse cx={80} cy={99} rx={5} ry={3} fill="#F49A7A" /> : null}
    </Svg>
  );
}

import React, { useEffect, useMemo } from 'react';
import { Dimensions, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

const COLORS = ['#E8A93A', '#3F7D4E', '#E26D4F', '#1E1A16', '#F3D27A', '#9CC5A1'];

function Piece({ i, w, h, burst }: { i: number; w: number; h: number; burst: number }) {
  const t = useSharedValue(0);
  const seed = useMemo(() => {
    const r = (n: number) => { const x = Math.sin((i + 1) * 9301 + n * 49297 + burst * 233) * 10000; return x - Math.floor(x); };
    return {
      x0: w * (0.35 + r(1) * 0.3),
      dx: (r(2) - 0.5) * w * 1.1,
      up: h * (0.25 + r(3) * 0.25),
      spin: (r(4) - 0.5) * 900,
      delay: r(5) * 120,
      size: 7 + r(6) * 7,
      round: r(7) > 0.6,
      color: COLORS[Math.floor(r(8) * COLORS.length)],
    };
  }, [i, w, h, burst]);

  useEffect(() => {
    t.value = 0;
    t.value = withDelay(seed.delay, withTiming(1, { duration: 1700, easing: Easing.out(Easing.quad) }));
  }, [burst, seed.delay, t]);

  const style = useAnimatedStyle(() => {
    const p = t.value;
    // rise, then fall with gravity
    const y = h * 0.55 - seed.up * Math.sin(Math.min(p * 1.6, 1) * Math.PI / 2) + p * p * h * 0.75;
    return {
      opacity: p === 0 ? 0 : 1 - Math.max(0, (p - 0.75) / 0.25),
      transform: [{ translateX: seed.x0 + seed.dx * p }, { translateY: y }, { rotate: `${seed.spin * p}deg` }],
    };
  });

  return (
    <Animated.View
      style={[
        { position: 'absolute', left: 0, top: 0, width: seed.size, height: seed.round ? seed.size : seed.size * 0.45, borderRadius: seed.round ? seed.size : 2, backgroundColor: seed.color },
        style,
      ]}
    />
  );
}

/** A short confetti burst over the screen. Change `burst` (e.g. a counter) to fire it again. Skipped with Reduce Motion. */
export function Confetti({ burst, count = 46 }: { burst: number; count?: number }) {
  const reduced = useReducedMotion();
  const { width, height } = Dimensions.get('window');
  if (!burst || reduced) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} testID="confetti">
      {Array.from({ length: count }, (_, i) => <Piece key={`${burst}-${i}`} i={i} w={width} h={height} burst={burst} />)}
    </View>
  );
}

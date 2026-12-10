import React from 'react';
import { Modal, Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Trash2 } from 'lucide-react-native';
import { Button, Txt } from '@/components/ui';
import { useTheme } from '@/lib/theme-context';

/** Bottom sheet that confirms deleting a recipe. */
export function ConfirmDelete({
  title,
  visible,
  onCancel,
  onConfirm,
}: {
  title: string | null;
  visible: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { C } = useTheme();
  const reduced = useReducedMotion();
  // One short, calm slide up (no spring, no bounce) while the backdrop fades in.
  const t = useSharedValue(0);
  React.useEffect(() => {
    t.value = visible ? 0 : 1;
    if (visible) t.value = withTiming(1, { duration: reduced ? 0 : 200, easing: Easing.out(Easing.cubic) });
  }, [visible, reduced, t]);
  const backdrop = useAnimatedStyle(() => ({ opacity: t.value }));
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - t.value) * 60 }], opacity: Math.min(1, t.value * 1.5) }));
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onCancel}>
      <Animated.View style={[{ flex: 1, backgroundColor: 'rgba(20,18,14,0.45)', justifyContent: 'flex-end' }, backdrop]}>
        <Pressable testID="confirm-delete-backdrop" accessibilityLabel="Cancel" style={{ flex: 1 }} onPress={onCancel} />
        <Animated.View style={[{ backgroundColor: C.cream, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40, gap: 12 }, sheet]} testID="confirm-delete-sheet">
          <View className="h-12 w-12 items-center justify-center rounded-full" style={{ backgroundColor: '#F6D9D2' }}>
            <Trash2 size={22} color="#B23A26" />
          </View>
          <Txt display weight="extrabold" className="text-[24px] leading-[28px]">Delete {title ? `“${title}”` : 'this recipe'}?</Txt>
          <Txt weight="semibold" className="text-[15px] leading-[21px]" style={{ color: C.inkSoft }}>
            It’s removed from your recipe box — and from your partner’s if you share a kitchen.
          </Txt>
          <Button testID="confirm-delete-yes" variant="dark" label="Delete recipe" icon={<Trash2 size={18} color={C.cream} />} onPress={onConfirm} />
          <Button testID="confirm-delete-no" variant="outline" label="Keep it" onPress={onCancel} />
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

import type { ReactNode } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { tick } from './haptics';
import { useColors } from './theme';
import { Icon, T } from './ui';

const NEED = 88;
let last = 0;
const mark = () => { last = Date.now(); };
/** True right after a swipe, when letting go must not count as a tap on the row. */
export const justSwiped = () => Date.now() - last < 400;

/** Swipe right to edit, left to delete. It reacts before the month swipe around it, so the month stays put. */
export function SwipeRow({ onEdit, onDelete, children }: { onEdit: () => void; onDelete: () => void; children: ReactNode }) {
  const c = useColors();
  const x = useSharedValue(0);
  const width = useSharedValue(400);
  const armed = useSharedValue(false);
  const pan = usePanGesture({
    activeOffsetX: [-12, 12],
    failOffsetY: [-12, 12],
    onActivate: () => { 'worklet'; scheduleOnRN(mark); },
    onUpdate: (e) => {
      'worklet';
      x.value = e.translationX;
      const now = Math.abs(e.translationX) > NEED;
      if (now !== armed.value) { armed.value = now; if (now) scheduleOnRN(tick); }
    },
    onDeactivate: (e) => {
      'worklet';
      const fast = Math.abs(e.velocityX) > 900 && Math.abs(x.value) > 36 && Math.sign(e.velocityX) === Math.sign(x.value);
      const go = Math.abs(x.value) > NEED || fast;
      armed.value = false;
      scheduleOnRN(mark);
      if (go && x.value < 0) x.value = withTiming(-width.value, { duration: 160, easing: Easing.out(Easing.quad) }, (done) => { if (done) scheduleOnRN(onDelete); });
      else {
        x.value = withSpring(0, { damping: 24, stiffness: 260 });
        if (go) scheduleOnRN(onEdit);
      }
    },
  });
  const row = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const edit = useAnimatedStyle(() => ({ opacity: x.value > 0 ? 1 : 0 }));
  const del = useAnimatedStyle(() => ({ opacity: x.value < 0 ? 1 : 0 }));
  const side = { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20 } as const;
  return (
    <GestureDetector gesture={pan}>
      <View style={{ overflow: 'hidden' }} onLayout={(e) => { width.value = e.nativeEvent.layout.width; }}>
        <Animated.View style={[side, { backgroundColor: c.accent }, edit]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <Icon name="pencil" color={c.onAccent} /><T w="s" color={c.onAccent}>Edit</T>
        </Animated.View>
        <Animated.View style={[side, { backgroundColor: c.dangerBg, justifyContent: 'flex-end' }, del]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <T w="s" color={c.danger}>Delete</T><Icon name="trash-can-outline" color={c.danger} />
        </Animated.View>
        <Animated.View style={[{ backgroundColor: c.card }, row]}>{children}</Animated.View>
      </View>
    </GestureDetector>
  );
}

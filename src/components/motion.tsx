import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, FadeIn, FadeInLeft, FadeInRight, FadeOut, LinearTransition } from 'react-native-reanimated';

const out = Easing.out(Easing.cubic);
export const layout = LinearTransition.duration(240).easing(out);
export const fadeIn = FadeIn.duration(200);
export const fadeOut = FadeOut.duration(140);

/** Re-enters from the side you moved toward whenever `id` changes. */
export function Slide({ id, dir, children, style }: { id: string; dir: number; children: ReactNode; style?: object }) {
  // The first render appears at once. Only later changes animate.
  const [first] = useState(id);
  const [moved, setMoved] = useState(false);
  if (!moved && id !== first) setMoved(true);
  const entering = !moved && id === first ? undefined : dir === 0 ? fadeIn : (dir > 0 ? FadeInRight : FadeInLeft).duration(260).easing(out);
  return <Animated.View key={id} entering={entering} style={style}>{children}</Animated.View>;
}

/** Horizontal swipe that leaves vertical scrolling alone. */
export function Swipe({ onStep, children }: { onStep: (n: number) => void; children: ReactNode }) {
  const pan = usePanGesture({
    activeOffsetX: [-24, 24],
    failOffsetY: [-16, 16],
    runOnJS: true,
    onDeactivate: (e) => {
      if (Math.abs(e.translationX) > 56 || Math.abs(e.velocityX) > 600) onStep(e.translationX < 0 ? 1 : -1);
    },
  });
  return <GestureDetector gesture={pan}><View style={{ flex: 1 }}>{children}</View></GestureDetector>;
}

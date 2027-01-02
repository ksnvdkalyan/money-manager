import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { addDays, monthGrid, MON, MONTHS, parts, todayKey, type YM } from '../lib/dates';
import { evaluate, pressKey } from '../lib/money';
import { useSettings } from '../store';
import { ms } from './speed';
import { useColors } from './theme';
import { Badge, Button, Icon, IconButton, MonthSwitch, Press, T, useMoney, useMonth, WIDTH } from './ui';

/** iOS cannot open one sheet while another is still closing, so wait this long between them. */
export const SHEET_GAP = 320;

const EASE = Easing.bezier(0.22, 1, 0.36, 1);

/** Bottom sheet: slides up, follows the finger down, and closes on a flick or a tap outside. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  const c = useColors();
  const { height } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const [mounted, setMounted] = useState(open);
  const y = useSharedValue(1);
  const drag = useSharedValue(0);
  const h = useSharedValue(height);
  const unmount = useCallback(() => setMounted(false), []);

  if (open && !mounted) setMounted(true);
  useEffect(() => {
    if (open) {
      drag.value = 0;
      y.value = withTiming(0, { duration: ms(320), easing: EASE });
    } else {
      y.value = withTiming(1, { duration: ms(200), easing: Easing.in(Easing.quad) }, (done) => { if (done) scheduleOnRN(unmount); });
    }
  }, [open, y, drag, unmount]);

  const pan = usePanGesture({
    activeOffsetY: 8,
    onUpdate: (e) => { 'worklet'; drag.value = Math.max(0, e.translationY); },
    onDeactivate: (e) => {
      'worklet';
      if (drag.value > h.value * 0.3 || e.velocityY > 800) scheduleOnRN(onClose);
      else drag.value = withTiming(0, { duration: 200, easing: EASE });
    },
  });
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: y.value * h.value + drag.value }] }));
  const scrim = useAnimatedStyle(() => ({ opacity: 1 - y.value }));

  if (!mounted) return null;
  return (
    <Modal transparent visible statusBarTranslucent navigationBarTranslucent animationType="none" onRequestClose={onClose}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim }, scrim]}>
          <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close" />
        </Animated.View>
        <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1, justifyContent: 'flex-end' }} pointerEvents="box-none">
          <Animated.View onLayout={(e) => { h.value = e.nativeEvent.layout.height; }} style={[st.sheet, { backgroundColor: c.card, maxHeight: height * 0.88 }, sheet]} accessibilityViewIsModal>
            <GestureDetector gesture={pan}>
              <View style={{ paddingHorizontal: 20, paddingBottom: title ? 14 : 4 }}>
                <View style={[st.grip, { backgroundColor: c.faint }]} />
                {title && <T v="title" style={{ fontSize: 22 }} accessibilityRole="header">{title}</T>}
              </View>
            </GestureDetector>
            <ScrollView bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: bottom + 20, gap: 16 }}>{children}</ScrollView>
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

export type Option<V> = { value: V; label: string; sub?: string; icon?: string };
export function PickSheet<V>({ open, onClose, title, options, value, onPick, note }: { open: boolean; onClose: () => void; title: string; options: Option<V>[]; value?: V; onPick: (v: V) => void; note?: string }) {
  const c = useColors();
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {note && <T v="sub" style={{ lineHeight: 20 }}>{note}</T>}
      <View>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Press key={String(o.value)} scale={0.985} accessibilityState={{ selected: on }} style={st.opt} onPress={() => { onClose(); onPick(o.value); }}>
              {o.icon && <Badge icon={o.icon} />}
              <View style={{ flex: 1 }}>
                <T w={on ? 'b' : 'm'}>{o.label}</T>
                {o.sub && <T v="sub" style={{ fontSize: 13 }}>{o.sub}</T>}
              </View>
              {on && <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: c.accent }}><Icon name="check" size={18} color={c.onAccent} /></View>}
            </Press>
          );
        })}
      </View>
    </Sheet>
  );
}

export function ConfirmSheet({ open, onClose, title, text, action, onConfirm }: { open: boolean; onClose: () => void; title: string; text: string; action: string; onConfirm: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <T v="sub" style={{ fontSize: 15, lineHeight: 22 }}>{text}</T>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button title="Cancel" kind="plain" onPress={onClose} style={{ flex: 1 }} />
        <Button title={action} kind="danger" onPress={() => { onClose(); onConfirm(); }} style={{ flex: 1 }} />
      </View>
    </Sheet>
  );
}

const SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
export function DateSheet({ open, onClose, value, onPick, title = 'Date', min }: { open: boolean; onClose: () => void; value: string; onPick: (k: string) => void; title?: string; min?: string }) {
  return <Sheet open={open} onClose={onClose} title={title}><DateGrid value={value} min={min} onPick={(k) => { onClose(); onPick(k); }} /></Sheet>;
}
function DateGrid({ value, onPick, min }: { value: string; onPick: (k: string) => void; min?: string }) {
  const c = useColors();
  const { weekStart } = useSettings();
  const month = useMonth();
  const [init] = useState(() => parts(value));
  const { go } = month;
  useEffect(() => go({ y: init.y, m: init.m }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const today = todayKey();
  const quick = [['Yesterday', addDays(today, -1)], ['Today', today], ['Tomorrow', addDays(today, 1)]].filter(([, k]) => !min || k >= min);
  return (
    <View style={{ gap: 8 }}>
      <View style={{ alignItems: 'center' }}><MonthSwitch ym={month.ym} onStep={month.step} long /></View>
      <View style={{ flexDirection: 'row' }}>{SHORT.map((_, i) => <T key={i} v="small" style={st.cell}>{SHORT[(i + weekStart) % 7]}</T>)}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', minHeight: 264, alignContent: 'flex-start' }}>
        {monthGrid(month.ym, weekStart).map((k) => {
          const p = parts(k);
          const on = k === value;
          const off = !!min && k < min;
          return (
            <Press key={k} disabled={off} scale={0.88} onPress={() => onPick(k)} accessibilityLabel={`${p.d} ${MONTHS[p.m]} ${p.y}`} accessibilityState={{ selected: on }} style={{ width: '14.285%', height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <View style={[st.day, on && { backgroundColor: c.accent }, !on && k === today && { borderWidth: 1.5, borderColor: c.accentText }]}>
                <T w={on ? 's' : 'r'} color={on ? c.onAccent : p.m === month.ym.m ? c.text : c.faint} style={{ fontSize: 15 }}>{p.d}</T>
              </View>
            </Press>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>{quick.map(([l, k]) => <Button key={l} title={l} kind="plain" onPress={() => onPick(k)} style={{ flex: 1, minHeight: 44, paddingHorizontal: 4 }} />)}</View>
    </View>
  );
}

export function MonthSheet({ open, onClose, value, onPick }: { open: boolean; onClose: () => void; value: YM; onPick: (v: YM) => void }) {
  const c = useColors();
  const [y, setY] = useState(value.y);
  useEffect(() => { if (open) setY(value.y); }, [open, value.y]);
  return (
    <Sheet open={open} onClose={onClose} title="Choose month">
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 20 }}>
        <IconButton icon="chevron-left" label="Previous year" onPress={() => setY(y - 1)} />
        <T v="title">{y}</T>
        <IconButton icon="chevron-right" label="Next year" onPress={() => setY(y + 1)} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 }}>
        {MON.map((name, m) => {
          const on = y === value.y && m === value.m;
          return (
            <View key={name} style={{ width: '25%', paddingHorizontal: 4 }}>
              <Press onPress={() => { onClose(); onPick({ y, m }); }} accessibilityLabel={`${MONTHS[m]} ${y}`} accessibilityState={{ selected: on }} style={{ height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.accent : c.raised }}>
                <T w="m" color={on ? c.onAccent : c.text}>{name}</T>
              </Press>
            </View>
          );
        })}
      </View>
    </Sheet>
  );
}

const KEYS = ['7', '8', '9', 'del', '4', '5', '6', '+', '1', '2', '3', '-', '.', '0', '00', 'ok'];
export function Keypad({ expr, onChange, onOk, okLabel = 'OK', disabled }: { expr: string; onChange: (e: string) => void; onOk: () => void; okLabel?: string; disabled?: boolean }) {
  const c = useColors();
  const names: Record<string, string> = { del: 'Backspace', '+': 'Plus', '-': 'Minus', ok: okLabel };
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
      {KEYS.map((k) => {
        const side = ['del', '+', '-', 'ok'].includes(k);
        const ok = k === 'ok';
        return (
          <View key={k} style={{ width: '25%', padding: 4 }}>
            <Press scale={0.93} disabled={ok && disabled} accessibilityLabel={names[k] ?? k} onPress={() => (ok ? onOk() : onChange(pressKey(expr, k)))} onLongPress={k === 'del' ? () => onChange('') : undefined}
              style={{ height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: ok ? c.accent : side ? 'transparent' : c.raised }}>
              {k === 'del' ? <Icon name="backspace-outline" color={c.text} /> : ok ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><T w="s" color={c.onAccent}>{okLabel}</T><Icon name="check" size={20} color={c.onAccent} /></View> : <T w="s" style={{ fontSize: k === '00' ? 19 : 23 }}>{k}</T>}
            </Press>
          </View>
        );
      })}
    </View>
  );
}

/** Asks for one amount, for budgets, goals and filters. */
export function AmountSheet({ open, onClose, title, initial, onSave, onClear, clearLabel, note }: { open: boolean; onClose: () => void; title: string; initial?: number | null; onSave: (n: number) => void; onClear?: () => void; clearLabel?: string; note?: string }) {
  const money = useMoney();
  const [expr, setExpr] = useState('');
  useEffect(() => { if (open) setExpr(initial ? String(initial) : ''); }, [open, initial]);
  const n = evaluate(expr);
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {note && <T v="sub" style={{ lineHeight: 20 }}>{note}</T>}
      <View>
        <T v="hero" numberOfLines={1} adjustsFontSizeToFit style={{ textAlign: 'right' }}>{money(n)}</T>
        <T v="sub" style={{ textAlign: 'right', minHeight: 20 }}>{/\d[+-]/.test(expr) ? expr.replace(/[+-]/g, ' $& ') : ''}</T>
      </View>
      <Keypad expr={expr} onChange={setExpr} okLabel="Save" disabled={n <= 0} onOk={() => { onClose(); onSave(n); }} />
      {onClear && !!initial && <Button title={clearLabel ?? 'Remove'} kind="danger" onPress={() => { onClose(); onClear(); }} />}
    </Sheet>
  );
}

const st = StyleSheet.create({
  sheet: { borderTopLeftRadius: 36, borderTopRightRadius: 36, width: '100%', maxWidth: WIDTH, alignSelf: 'center' },
  grip: { width: 44, height: 5, borderRadius: 3, alignSelf: 'center', marginTop: 10, marginBottom: 16 },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58, paddingVertical: 8 },
  cell: { width: '14.285%', textAlign: 'center' },
  day: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});

import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { COLORS, ICONS } from '../lib/defaults';
import type { Category, TxType } from '../lib/types';
import { fallbackCategory, useStore } from '../store';
import { toast } from '../components/feedback';
import { tick } from '../components/haptics';
import { ConfirmSheet, Sheet } from '../components/Sheet';
import { tint, useColors } from '../components/theme';
import { Button, Field, GridCell, Icon, IconButton, Press, s, Screen, T, Tile } from '../components/ui';

const COLS = 4;
const ROW = 108;

function Cell({ cat, w, order, onEdit, onRemove, onDrop }: { cat: Category; w: number; order: SharedValue<string[]>; onEdit: () => void; onRemove?: () => void; onDrop: (ids: string[]) => void }) {
  const c = useColors();
  const held = useSharedValue(false);
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const ox = useSharedValue(0);
  const oy = useSharedValue(0);
  const id = cat.id;
  const pan = usePanGesture({
    activateAfterLongPress: 260,
    onActivate: () => {
      'worklet';
      const i = order.value.indexOf(id);
      ox.value = (i % COLS) * w;
      oy.value = Math.floor(i / COLS) * ROW;
      dx.value = ox.value;
      dy.value = oy.value;
      held.value = true;
      scheduleOnRN(tick);
    },
    onUpdate: (e) => {
      'worklet';
      if (!held.value) return;
      dx.value = ox.value + e.translationX;
      dy.value = oy.value + e.translationY;
      const col = Math.max(0, Math.min(COLS - 1, Math.round(dx.value / w)));
      const row = Math.max(0, Math.round(dy.value / ROW));
      const to = Math.min(order.value.length - 1, row * COLS + col);
      const from = order.value.indexOf(id);
      if (to !== from) {
        const next = order.value.filter((x) => x !== id);
        next.splice(to, 0, id);
        order.value = next;
      }
    },
    onFinalize: () => {
      'worklet';
      if (!held.value) return;
      held.value = false;
      scheduleOnRN(onDrop, order.value);
    },
  });
  const style = useAnimatedStyle(() => {
    const i = Math.max(0, order.value.indexOf(id));
    const x = (i % COLS) * w;
    const y = Math.floor(i / COLS) * ROW;
    return held.value
      ? { transform: [{ translateX: dx.value }, { translateY: dy.value }, { scale: withTiming(1.1, { duration: 120 }) }], zIndex: 10 }
      : { transform: [{ translateX: withSpring(x, { damping: 22, stiffness: 260 }) }, { translateY: withSpring(y, { damping: 22, stiffness: 260 }) }, { scale: withTiming(1, { duration: 120 }) }], zIndex: 0 };
  });
  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[{ position: 'absolute', width: w, height: ROW, alignItems: 'center' }, style]}>
        <Pressable onPress={onEdit} accessibilityRole="button" accessibilityLabel={`Edit ${cat.name}`} style={{ alignItems: 'center', gap: 7, width: '100%', paddingTop: 10 }}>
          <Tile cat={cat} size={60} />
          <T v="small" w="m" color={c.text} numberOfLines={1}>{cat.name}</T>
        </Pressable>
        {onRemove && (
          <Pressable onPress={onRemove} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Remove ${cat.name}`} style={{ position: 'absolute', top: 1, left: w / 2 + 18, width: 24, height: 24, borderRadius: 12, backgroundColor: c.chartExpense, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="minus" size={18} color="#1B0B0A" />
          </Pressable>
        )}
      </Animated.View>
    </GestureDetector>
  );
}

function Grid({ cats, onEdit, onRemove }: { cats: Category[]; onEdit: (c: Category) => void; onRemove: (c: Category) => void }) {
  const [w, setW] = useState(0);
  const reorder = useStore((x) => x.reorderCategories);
  const ids = cats.map((x) => x.id);
  const order = useSharedValue(ids);
  const key = ids.join();
  useEffect(() => { order.value = key.split(','); }, [key, order]);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width / COLS)} style={{ height: Math.ceil(cats.length / COLS) * ROW }}>
      {w > 0 && cats.map((x) => <Cell key={x.id} cat={x} w={w} order={order} onEdit={() => onEdit(x)} onRemove={x.id === fallbackCategory(x.type) ? undefined : () => onRemove(x)} onDrop={(next) => reorder(x.type, next)} />)}
    </View>
  );
}

type Draft = { id?: string; name: string; icon: string; color: string };
export default function Categories() {
  const c = useColors();
  const { bottom } = useSafeAreaInsets();
  const q = useLocalSearchParams<{ type?: TxType; add?: string }>();
  const { categories, transactions, settings: { expensesOnly }, saveCategory, deleteCategory } = useStore();
  const [type, setType] = useState<TxType>(q.type === 'income' && !expensesOnly ? 'income' : 'expense');
  const blank: Draft = { name: '', icon: 'star-outline', color: COLORS[7] };
  const [draft, setDraft] = useState<Draft>(blank);
  const [open, setOpen] = useState(q.add === '1');
  const [gone, setGone] = useState<Category | null>(null);
  const cats = categories.filter((x) => x.type === type);
  const used = gone ? transactions.filter((t) => t.categoryId === gone.id).length : 0;
  const name = draft.name.trim();
  const clash = cats.some((x) => x.id !== draft.id && x.name.toLowerCase() === name.toLowerCase());
  const edit = (d: Draft) => { setDraft(d); setOpen(true); };

  return (
    <Screen title="Categories" scroll={false} right={<IconButton icon="plus" label="Add category" onPress={() => edit(blank)} />}>
      {!expensesOnly && <View style={{ backgroundColor: c.card }}>
        <View style={[s.wide, { flexDirection: 'row' }]}>
          {(['expense', 'income'] as const).map((k) => (
            <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: type === k }} onPress={() => setType(k)} style={{ flex: 1, alignItems: 'center', paddingVertical: 13 }}>
              <T w={type === k ? 's' : 'm'} color={type === k ? c.text : c.sub}>{k === 'expense' ? 'Expense' : 'Income'}</T>
              {type === k && <View style={{ position: 'absolute', bottom: 0, width: 72, height: 3, borderRadius: 2, backgroundColor: c.accent }} />}
            </Pressable>
          ))}
        </View>
      </View>}
      <ScrollView contentContainerStyle={[s.wide, { padding: 8, paddingBottom: bottom + 32, gap: 16 }]}>
        <T v="sub" style={{ padding: 8, paddingBottom: 0 }}>Tap to edit. Hold and drag to reorder.</T>
        <Grid key={type} cats={cats} onEdit={edit} onRemove={setGone} />
        <View style={{ paddingHorizontal: 8 }}><Button kind="plain" icon="plus" title="Add category" onPress={() => edit(blank)} /></View>
      </ScrollView>

      <Sheet open={open} onClose={() => setOpen(false)} title={draft.id ? 'Edit category' : 'New category'}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 14 }}>
          <Tile cat={draft} size={52} />
          <View style={{ flex: 1 }}><Field label="Name" value={draft.name} onChangeText={(v) => setDraft({ ...draft, name: v })} maxLength={24} placeholder="Groceries" /></View>
        </View>
        {clash && <T v="sub" color={c.danger}>You already have a category with this name.</T>}
        <View style={s.grid}>
          {COLORS.map((col) => (
            <GridCell key={col} cols={7}>
              <Press scale={0.85} accessibilityLabel={`Colour ${COLORS.indexOf(col) + 1}`} accessibilityState={{ selected: draft.color === col }} onPress={() => setDraft({ ...draft, color: col })} style={{ height: 42, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ width: 42, height: 42, borderRadius: 21, borderWidth: 2, borderColor: draft.color === col ? c.text : 'transparent', padding: 4 }}><View style={{ flex: 1, borderRadius: 16, backgroundColor: col }} /></View>
              </Press>
            </GridCell>
          ))}
        </View>
        <View style={s.grid}>
          {ICONS.map((i) => (
            <GridCell key={i} cols={7}>
              <Press scale={0.85} accessibilityLabel={i.replace(/-/g, ' ')} accessibilityState={{ selected: draft.icon === i }} onPress={() => setDraft({ ...draft, icon: i })} style={{ height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: draft.icon === i ? tint(draft.color, 0.3) : c.raised }}>
                <Icon name={i} size={23} color={draft.icon === i ? draft.color : c.sub} />
              </Press>
            </GridCell>
          ))}
        </View>
        <Button title="Save" disabled={!name || clash} onPress={() => { saveCategory({ ...draft, name, type }); setOpen(false); }} />
      </Sheet>
      <ConfirmSheet open={!!gone} onClose={() => setGone(null)} title={`Remove ${gone?.name ?? 'category'}?`} action="Remove"
        text={used ? `Its ${used} ${used === 1 ? 'transaction moves' : 'transactions move'} to Other. Any budget for it is removed.` : 'Nothing is recorded in it. Any budget for it is removed.'}
        onConfirm={() => { if (gone) { deleteCategory(gone.id); toast(`${gone.name} removed`); } }} />
    </Screen>
  );
}

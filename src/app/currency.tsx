import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, View } from 'react-native';
import { CURRENCIES } from '../lib/money';
import { useSettings, useStore } from '../store';
import { INK, pop, useColors } from '../components/theme';
import { Field, Icon, Row, s, Screen, T } from '../components/ui';

export default function Currency() {
  const c = useColors();
  const { currency } = useSettings();
  const set = useStore((x) => x.setSettings);
  const [q, setQ] = useState('');
  const list = CURRENCIES.filter((x) => `${x.code} ${x.name} ${x.symbol}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <Screen title="Main currency" scroll={false}>
      <FlatList data={list} keyExtractor={(x) => x.code} keyboardShouldPersistTaps="handled" contentContainerStyle={[s.wide, { paddingBottom: 40 }]}
        ListHeaderComponent={<View style={{ padding: 16, gap: 12 }}><Field label="Search" value={q} onChangeText={setQ} placeholder="Rupee, USD" /><T v="sub" style={{ lineHeight: 20 }}>Changes the symbol shown. Amounts you have already entered are not converted.</T></View>}
        renderItem={({ item }) => (
          <Row left={<View style={{ width: 48, height: 48, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: pop(item.code) }}><T w="b" color={INK.panel} numberOfLines={1} maxFontSizeMultiplier={1} style={{ fontSize: item.symbol.length > 2 ? 14 : 20 }}>{item.symbol}</T></View>} title={item.name} sub={item.code} right={item.code === currency ? <Icon name="check" color={c.accentText} /> : <View />}
            onPress={() => { set({ currency: item.code, ...(item.code === 'INR' ? { numberFormat: 'indian' as const } : currency === 'INR' ? { numberFormat: 'intl' as const } : {}) }); router.back(); }} />
        )} />
    </Screen>
  );
}

import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { ACCENTS, accentColors, parseHex } from '../lib/color';
import { useStore } from '../store';
import { Sheet } from './Sheet';
import { useColors } from './theme';
import { Button, Field, Icon, Press, T } from './ui';

/** Changes show at once, behind the sheet and on its own button. */
export function AccentSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const c = useColors();
  const { settings: { accent }, setSettings } = useStore();
  const [text, setText] = useState(accent);
  useEffect(() => { if (open) setText(accent); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (hex: string) => { setSettings({ accent: hex }); setText(hex); };
  const type = (value: string) => {
    setText(value);
    const hex = parseHex(value);
    if (hex) setSettings({ accent: hex });
  };
  return (
    <Sheet open={open} onClose={onClose} title="Button color">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 }}>
        {ACCENTS.map(([name, hex]) => {
          const on = hex === accent;
          const shown = accentColors(hex, c.bg, c.card);
          return (
            <Press key={hex} scale={0.9} onPress={() => pick(hex)} accessibilityLabel={name} accessibilityState={{ selected: on }} style={{ width: '25%', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 52, height: 56, borderRadius: 21, borderWidth: 2.5, borderColor: on ? c.text : 'transparent', padding: 3 }}>
                <View style={{ flex: 1, borderRadius: 16, backgroundColor: shown.accent, alignItems: 'center', justifyContent: 'center' }}>{on && <Icon name="check" color={shown.onAccent} />}</View>
              </View>
              <T v="small" color={on ? c.text : undefined} w={on ? 's' : 'r'}>{name}</T>
            </Press>
          );
        })}
      </View>
      <Field label="Or enter a color code" value={text} onChangeText={type} placeholder="#2F6FED" autoCapitalize="characters" autoCorrect={false} maxLength={7} />
      {!parseHex(text) && <T v="sub" style={{ fontSize: 13 }}>Use 6 letters or numbers, like #2F6FED.</T>}
      <Button title="Done" onPress={onClose} />
    </Sheet>
  );
}

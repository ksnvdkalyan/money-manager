import { useState } from 'react';
import { View } from 'react-native';
import { pickIcon } from '../lib/icon';
import { attempt } from '../lib/share';
import { PickSheet, SHEET_GAP } from './Sheet';
import { useColors } from './theme';
import { PlanMark } from './tx';
import { Icon, Press, Row, T } from './ui';

/** The plan's icon, with a way to replace it with a picture. */
export function PlanIcon({ note, categoryId, image, onChange, size = 68, row }: { note: string; categoryId: string; image?: string; onChange: (image?: string) => void; size?: number; row?: boolean }) {
  const c = useColors();
  const [menu, setMenu] = useState(false);
  const choose = () => attempt(async () => {
    const icon = await pickIcon();
    if (icon) onChange(icon);
  });
  const label = image ? 'Change icon' : 'Upload an icon';
  const open = () => (image ? setMenu(true) : void choose());
  return (
    <>
      {row ? <Row left={<PlanMark note={note} categoryId={categoryId} image={image} size={40} />} title={label} onPress={open} /> : <Press onPress={open} accessibilityLabel={label} style={{ alignItems: 'center', gap: 8, paddingHorizontal: 12 }}>
        <View>
          <PlanMark note={note} categoryId={categoryId} image={image} size={size} />
          <View style={{ position: 'absolute', right: -7, bottom: -7, width: 28, height: 28, borderRadius: 14, backgroundColor: c.accent, borderWidth: 2, borderColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={image ? 'pencil' : 'image-plus'} size={14} color={c.onAccent} />
          </View>
        </View>
        <T v="sub" color={c.accentText} w="m">{label}</T>
      </Press>}
      <PickSheet<'new' | 'none'> open={menu} onClose={() => setMenu(false)} title="Icon" onPick={(v) => (v === 'none' ? onChange(undefined) : setTimeout(choose, SHEET_GAP))}
        options={[{ value: 'new', label: 'Choose another picture', icon: 'image-outline' }, { value: 'none', label: 'Use the standard icon', sub: 'Shows the brand, first letter or category', icon: 'restore' }]} />
    </>
  );
}

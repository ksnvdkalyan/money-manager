import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { isIcon } from './icon-data';

const SIZE = 192;
/** Lets someone choose a picture and returns it as a small square data URI, or null if they cancel. */
export const pickIcon = async (): Promise<string | null> => {
  const r = await launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
  if (r.canceled) return null;
  const { uri, width, height } = r.assets[0];
  const side = Math.min(width, height);
  const edit = ImageManipulator.manipulate(uri);
  // The crop screen is optional on some phones, so a wide picture can still arrive here.
  if (width !== height && side > 0) edit.crop({ originX: Math.floor((width - side) / 2), originY: Math.floor((height - side) / 2), width: side, height: side });
  const image = await edit.resize({ width: SIZE, height: SIZE }).renderAsync();
  const out = await image.saveAsync({ format: SaveFormat.WEBP, compress: 0.9, base64: true });
  const icon = out.base64?.startsWith('data:') ? out.base64 : `data:image/webp;base64,${out.base64}`;
  if (!isIcon(icon)) throw new Error('That picture could not be used. Try another one.');
  return icon;
};

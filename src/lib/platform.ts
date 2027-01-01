import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import type { ComponentRef } from 'react';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

const fresh = (name: string) => {
  const f = new File(Paths.cache, name);
  if (f.exists) f.delete();
  return f;
};

export const shareFile = async (name: string, mime: string, body: string | Uint8Array) => {
  const f = fresh(name);
  f.create();
  await f.write(body);
  await Sharing.shareAsync(f.uri, { mimeType: mime, dialogTitle: name });
};

export const sharePdf = async (name: string, html: string) => {
  // iOS ignores the page margins in the HTML and Android ignores these, so both are set.
  const { uri } = await Print.printToFileAsync({ html, margins: { top: 51, bottom: 51, left: 40, right: 40 } });
  const f = fresh(name);
  await new File(uri).copy(f);
  await Sharing.shareAsync(f.uri, { mimeType: 'application/pdf', dialogTitle: name });
};

export const shareImage = async (name: string, view: ComponentRef<typeof View>) => {
  const shot = await captureRef(view, { format: 'png', quality: 1, result: 'tmpfile' });
  // iOS returns a plain path with a random name; the copy is what people see when they save or send it.
  const f = fresh(name);
  await new File(shot.startsWith('file://') ? shot : `file://${shot}`).copy(f);
  await Sharing.shareAsync(f.uri, { mimeType: 'image/png', dialogTitle: name });
};

export const pickFile = async (): Promise<{ name: string; bytes: Uint8Array } | null> => {
  const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (r.canceled) return null;
  return { name: r.assets[0].name, bytes: await new File(r.assets[0].uri).bytes() };
};

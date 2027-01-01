import * as DocumentPicker from 'expo-document-picker';

const download = (name: string, blob: Blob) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
export const shareFile = async (name: string, mime: string, body: string | Uint8Array) => download(name, new Blob([body as BlobPart], { type: mime }));
export const sharePdf = async (_name: string, html: string) => {
  const w = window.open('', '_blank');
  if (!w) throw new Error('Allow pop-ups to save a PDF.');
  w.document.write(html);
  w.document.close();
  w.print();
};
export const shareImage = async (_name: string, _view: unknown): Promise<void> => {
  throw new Error('Sharing an image works in the phone app.');
};
export const pickFile = async (): Promise<{ name: string; bytes: Uint8Array } | null> => {
  const r = await DocumentPicker.getDocumentAsync({ type: '*/*' });
  if (r.canceled || !r.assets[0].file) return null;
  return { name: r.assets[0].name, bytes: new Uint8Array(await r.assets[0].file.arrayBuffer()) };
};

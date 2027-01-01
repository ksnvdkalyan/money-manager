import { GoogleSignin } from '@react-native-google-signin/google-signin';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { useStore } from '../store';
import { toKey, todayKey } from './dates';
import { fromBackup, stamp, toBackup } from './files';

const ids = (Constants.expoConfig?.extra?.google ?? {}) as { webClientId?: string; iosClientId?: string };
/** False until the OAuth client IDs in google.json are filled in. See docs/google-drive.md. */
export const driveReady = Platform.OS === 'ios' ? !!ids.iosClientId : Platform.OS === 'android' ? !!ids.webClientId : false;

// appDataFolder is a private area of the user's Drive. This app can see nothing else in it.
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const API = 'https://www.googleapis.com/drive/v3/files';
const KEEP = 30;

let configured = false;
const g = () => {
  if (!configured) GoogleSignin.configure({ scopes: [SCOPE], webClientId: ids.webClientId || undefined, iosClientId: ids.iosClientId || undefined });
  configured = true;
  return GoogleSignin;
};

export type Account = { name: string; email: string; photo: string | null };
export const currentAccount = async (): Promise<Account | null> => {
  if (!driveReady || !g().hasPreviousSignIn()) return null;
  const r = await g().signInSilently();
  return r.type === 'success' ? { name: r.data.user.name ?? r.data.user.email, email: r.data.user.email, photo: r.data.user.photo } : null;
};
export const signIn = async () => {
  if (Platform.OS === 'android') await g().hasPlayServices({ showPlayServicesUpdateDialog: true });
  const r = await g().signIn();
  if (r.type !== 'success') return null;
  if (!r.data.scopes.includes(SCOPE)) await g().addScopes({ scopes: [SCOPE] });
  return currentAccount();
};
export const signOut = () => g().signOut();

const call = async (url: string, init: RequestInit = {}, retry = true): Promise<Response> => {
  const { accessToken } = await g().getTokens();
  const r = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${accessToken}` } });
  if (r.status === 401 && retry) {
    await g().clearCachedAccessToken(accessToken);
    return call(url, init, false);
  }
  if (r.status === 403) throw new Error('Google Drive refused access. Sign out, sign in again, and allow Drive access.');
  if (!r.ok) throw new Error(`Google Drive did not respond as expected (${r.status}). Try again later.`);
  return r;
};

export type Backup = { id: string; name: string; size: number; createdTime: string };
export const listBackups = async (): Promise<Backup[]> => {
  const q = new URLSearchParams({ spaces: 'appDataFolder', orderBy: 'createdTime desc', pageSize: '100', fields: 'files(id,name,size,createdTime)' });
  const { files } = await (await call(`${API}?${q}`)).json();
  return files.map((f: any) => ({ ...f, size: Number(f.size) }));
};
export const removeBackup = (id: string) => call(`${API}/${id}`, { method: 'DELETE' });

export const backUp = async () => {
  const edge = `mm${Date.now()}`;
  const meta = { name: `MoneyManager_${stamp()}.json`, parents: ['appDataFolder'] };
  const body = `--${edge}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${edge}\r\nContent-Type: application/json\r\n\r\n${toBackup(useStore.getState())}\r\n--${edge}--`;
  await call('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${edge}` }, body });
  useStore.getState().setLastBackup(Date.now());
  const list = await listBackups();
  await Promise.all(list.slice(KEEP).map((b) => removeBackup(b.id)));
  return list.slice(0, KEEP);
};
export const restoreBackup = async (id: string) => useStore.getState().replaceAll(fromBackup(await (await call(`${API}/${id}?alt=media`)).text()));

let running = false;
/** At most one a day. Never uploads an empty app, so a fresh install cannot push out good backups. */
export const autoBackup = async () => {
  const s = useStore.getState();
  if (!driveReady || running || !s.settings.autoBackup || !s.transactions.length) return;
  if (s.lastBackup && toKey(new Date(s.lastBackup)) === todayKey()) return;
  running = true;
  try {
    if (await currentAccount()) await backUp();
  } catch {
    // Offline or signed out. The next time the app opens tries again.
  } finally {
    running = false;
  }
};

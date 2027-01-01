import { GoogleSignin } from '@react-native-google-signin/google-signin';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { useStore } from '../store';
import { toKey, todayKey } from './dates';
import { fromBackup, stamp, toBackup } from './files';

const ids = (Constants.expoConfig?.extra?.google ?? {}) as { webClientId?: string; iosClientId?: string };
/** False until the OAuth client IDs in google.json are filled in. See docs/google-drive.md. */
export const driveReady = Platform.OS === 'ios' ? !!ids.iosClientId : Platform.OS === 'android' ? !!ids.webClientId : false;

// The app can open only the files it made itself. They sit in a folder the user can see in their Drive.
const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const FOLDER = 'Money Manager';
const FOLDER_TYPE = 'application/vnd.google-apps.folder';
const API = 'https://www.googleapis.com/drive/v3/files';
const KEEP = 30;

const configure = (drive: boolean) => GoogleSignin.configure({ scopes: drive ? [SCOPE] : [], webClientId: ids.webClientId || undefined, iosClientId: ids.iosClientId || undefined });
/** Google's library refuses a second call of the same kind while one is running, so callers share it. */
const shared = <R,>(job: () => Promise<R>) => {
  let now: Promise<R> | null = null;
  return () => (now ??= job().finally(() => { now = null; }));
};

/** Sign-in steps take turns. The app wakes, and checks the account, as soon as Google's own screen closes. */
let last: Promise<unknown> = Promise.resolve();
const inTurn = <R,>(job: () => Promise<R>): Promise<R> => {
  const mine = last.then(job);
  last = mine.catch(() => {});
  return mine;
};

export type Account = { name: string; email: string; photo: string | null; /** False until the user allows access to Drive. */ drive: boolean };
type User = { scopes: string[]; user: { name: string | null; email: string; photo: string | null } };
const account = ({ user, scopes }: User, drive = scopes.includes(SCOPE)): Account => ({ name: user.name ?? user.email, email: user.email, photo: user.photo, drive });

export const currentAccount = shared(() => inTurn(async (): Promise<Account | null> => {
  if (!driveReady) return null;
  configure(true);
  if (!GoogleSignin.hasPreviousSignIn()) return null;
  const full = await GoogleSignin.signInSilently();
  // Android succeeds here only when Drive access was granted. iOS signs in either way and lists what was granted.
  if (full.type === 'success') return account(full.data, Platform.OS === 'android' || undefined);
  configure(false);
  const basic = await GoogleSignin.signInSilently();
  return basic.type === 'success' ? account(basic.data) : null;
}));
export const signIn = async () => {
  if (Platform.OS === 'android') await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const r = await inTurn(() => { configure(false); return GoogleSignin.signIn(); });
  return r.type === 'success' ? currentAccount() : null;
};
/** Shows Google's permission screen. The account comes back with drive still false if the user declines. */
export const grantDrive = async () => {
  try {
    await inTurn(() => GoogleSignin.addScopes({ scopes: [SCOPE] }));
  } catch (e) {
    console.warn('Drive access was not granted', e);
  }
  return currentAccount();
};
export const signOut = () => GoogleSignin.signOut();

const tokens = shared(() => GoogleSignin.getTokens());
const call = async (url: string, init: RequestInit = {}, retry = true): Promise<Response> => {
  const { accessToken } = await tokens();
  const r = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${accessToken}` } });
  if (r.status === 401 && retry) {
    await GoogleSignin.clearCachedAccessToken(accessToken);
    return call(url, init, false);
  }
  if (r.status === 403) throw new Error('Google Drive refused access. Sign out, sign in again, and allow Drive access.');
  if (!r.ok) throw new Error(`Google Drive did not respond as expected (${r.status}). Try again later.`);
  return r;
};

const search = async (params: Record<string, string>) => (await (await call(`${API}?${new URLSearchParams(params)}`)).json()).files as any[];
const findFolder = async (): Promise<string | undefined> =>
  (await search({ q: `name = '${FOLDER}' and mimeType = '${FOLDER_TYPE}' and trashed = false`, orderBy: 'createdTime', pageSize: '1', fields: 'files(id)' }))[0]?.id;
const makeFolder = async (): Promise<string> =>
  (await (await call(`${API}?fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: FOLDER, mimeType: FOLDER_TYPE }) })).json()).id;

export type Backup = { id: string; name: string; size: number; createdTime: string };
export const listBackups = async (folder?: string): Promise<Backup[]> => {
  const id = folder ?? (await findFolder());
  if (!id) return [];
  const files = await search({ q: `'${id}' in parents and mimeType != '${FOLDER_TYPE}' and trashed = false`, orderBy: 'createdTime desc', pageSize: '100', fields: 'files(id,name,size,createdTime)' });
  return files.map((f) => ({ ...f, size: Number(f.size) }));
};
export const removeBackup = (id: string) => call(`${API}/${id}`, { method: 'DELETE' });

/** Shared, so the daily backup and the button never save two copies at once. */
export const backUp = shared(async () => {
  const folder = (await findFolder()) ?? (await makeFolder());
  const edge = `mm${Date.now()}`;
  const meta = { name: `MoneyManager_${stamp()}.json`, parents: [folder] };
  const body = `--${edge}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${edge}\r\nContent-Type: application/json\r\n\r\n${toBackup(useStore.getState())}\r\n--${edge}--`;
  await call('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${edge}` }, body });
  useStore.getState().setLastBackup(Date.now());
  const list = await listBackups(folder);
  await Promise.all(list.slice(KEEP).map((b) => removeBackup(b.id)));
  return list.slice(0, KEEP);
});
export const restoreBackup = async (id: string) => useStore.getState().replaceAll(fromBackup(await (await call(`${API}/${id}?alt=media`)).text()));

let running = false;
/** At most one a day. Never uploads an empty app, so a fresh install cannot push out good backups. */
export const autoBackup = async () => {
  const s = useStore.getState();
  if (!driveReady || running || !s.settings.autoBackup || !s.transactions.length) return;
  if (s.lastBackup && toKey(new Date(s.lastBackup)) === todayKey()) return;
  running = true;
  try {
    if ((await currentAccount())?.drive) await backUp();
  } catch {
    // Offline or signed out. The next time the app opens tries again.
  } finally {
    running = false;
  }
};

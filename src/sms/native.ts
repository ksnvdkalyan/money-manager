import { requireOptionalNativeModule } from 'expo';
import { PermissionsAndroid, Platform } from 'react-native';
import type { Message } from '../lib/sms';

type Native = { addresses: (since: number) => Promise<string[]>; read: (since: number, addresses: string[] | null, limit: number) => Promise<Message[]> };
const native = Platform.OS === 'android' ? requireOptionalNativeModule<Native>('ReadSms') : null;

/** Only Android lets an app read messages. */
export const canRead = !!native;
const READ = 'android.permission.READ_SMS';
export const allowed = async () => canRead && PermissionsAndroid.check(READ);
export const askToRead = async (): Promise<'yes' | 'no' | 'blocked'> => {
  const r = await PermissionsAndroid.request(READ);
  return r === 'granted' ? 'yes' : r === 'never_ask_again' ? 'blocked' : 'no';
};
export const addresses = (since: number) => native!.addresses(since);
export const read = (since: number, from: string[] | null, limit: number) => native!.read(since, from, limit);

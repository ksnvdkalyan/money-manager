import Storage from 'expo-sqlite/kv-store';

// SQLite rather than AsyncStorage: Android's AsyncStorage cannot read a value above 2 MB.
export const storage = {
  getItem: (k: string) => Storage.getItemSync(k),
  setItem: (k: string, v: string) => Storage.setItemSync(k, v),
  removeItem: (k: string) => void Storage.removeItemSync(k),
};

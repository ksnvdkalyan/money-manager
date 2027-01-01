const ls = typeof window === 'undefined' ? undefined : window.localStorage;
export const storage = {
  getItem: (k: string) => ls?.getItem(k) ?? null,
  setItem: (k: string, v: string) => ls?.setItem(k, v),
  removeItem: (k: string) => ls?.removeItem(k),
};

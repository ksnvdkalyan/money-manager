import { palette } from '../components/theme';
import { todayKey } from '../lib/dates';
import { widgetData, type Look } from '../lib/widgets';
import { useStore } from '../store';
import { update } from '.';

export const currentWidgets = () => {
  const s = useStore.getState();
  const { theme, accent } = s.settings;
  const look: Look = { light: palette(theme === 'dark', accent), dark: palette(theme !== 'light', accent) };
  return widgetData(s, look, todayKey());
};

let last = '';
export const syncWidgets = () => {
  try {
    const d = currentWidgets();
    const text = JSON.stringify(d);
    if (text === last) return;
    update(d);
    last = text;
  } catch (e) {
    // An iPhone app signed without an app group has nowhere to share data with widgets. The app itself still works.
    console.warn('Widgets were not updated', e);
  }
};

/** Redraws the widgets shortly after the data changes. */
export const watchWidgets = () => {
  let t: ReturnType<typeof setTimeout> | undefined;
  const stop = useStore.subscribe(() => { clearTimeout(t); t = setTimeout(syncWidgets, 250); });
  return () => { clearTimeout(t); stop(); };
};

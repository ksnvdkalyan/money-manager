import type { WidgetData } from '../lib/widgets';

/** The browser preview has no home screen. */
export const update = (_: WidgetData) => {};
export const pin: ((id: string) => boolean) | null = null;

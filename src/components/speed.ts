import type { Settings } from '../lib/types';
import { useStore } from '../store';

const PACE: Record<Settings['motion'], number> = { smooth: 1.4, normal: 1, fast: 0.5, off: 0 };
const pace = () => PACE[useStore.getState().settings.motion] ?? 1;

/** How long a movement takes at the chosen speed. Call it when the movement starts. */
export const ms = (n: number) => Math.round(n * pace());
export const moves = () => pace() > 0;

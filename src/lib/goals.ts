import { diffDays, parts, shiftYM, todayKey, type YM } from './dates';
import { round2, sum } from './money';
import type { Goal } from './types';

const index = ({ y, m }: YM) => y * 12 + m;
export type GoalMonth = YM & { amount: number; status: 'saved' | 'skipped' | 'open' };

/** How far a goal has come, which months were missed, and whether it will be ready in time. */
export const goalStatus = (g: Goal, today = todayKey()) => {
  const log = [...(g.log ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  const left = round2(Math.max(0, g.target - g.saved));
  const now = parts(today);
  const since = [g.since, log[0]?.date].filter((x) => !!x).sort()[0];

  const months: GoalMonth[] = [];
  if (since) {
    const last = log.at(-1)?.date;
    // Once the goal is reached there is nothing left to skip.
    const end = left || !last ? now : parts(last);
    for (let ym: YM = parts(since); index(ym) <= index(end); ym = shiftYM(ym, 1)) {
      const amount = sum(log.filter((x) => index(parts(x.date)) === index(ym)).map((x) => x.amount));
      const current = index(ym) === index(now);
      // Setting a goal up late in a month is not a missed month.
      if (!amount && index(ym) === index(parts(since)) && !current) continue;
      months.unshift({ y: ym.y, m: ym.m, amount, status: amount > 0 ? 'saved' : current ? 'open' : 'skipped' });
    }
  }

  const ahead = g.deadline && g.deadline > today ? Math.max(1, index(parts(g.deadline)) - index(now)) : 0;
  const pace = !left ? 'reached' : !g.deadline ? null : g.deadline < today ? 'late' : !since || since >= g.deadline ? null
    : g.saved >= g.target * (diffDays(since, today) / diffDays(since, g.deadline)) ? 'on' : 'behind';
  return {
    left, share: Math.min(1, g.saved / g.target), log: log.reverse(), months, pace: pace as 'reached' | 'late' | 'on' | 'behind' | null,
    skipped: months.filter((m) => m.status === 'skipped').length,
    /** What to put aside each month to be ready on time. */
    monthly: left && ahead ? Math.ceil(left / ahead) : 0,
  };
};

import { toast } from '../components/feedback';
import { useStore } from '../store';
import { toCSV, toHTML, toShareCSV, toShareHTML, toXLSX } from './files';
import { sharePdf, shareFile } from './platform';
import { tracked, within } from './reports';
import type { Period } from './types';

export type Format = 'csv' | 'xlsx' | 'pdf';
export const attempt = async (run: () => Promise<unknown>) => {
  try {
    await run();
    return true;
  } catch (e) {
    toast(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    return false;
  }
};
/** Shares the transactions of a period, or all of them when period is null. */
export const shareTransactions = (format: Format, period: Period | null) =>
  attempt(() => {
    const { transactions, categories, settings } = useStore.getState();
    const mine = tracked(transactions, settings);
    const txs = period ? within(mine, period) : mine;
    const name = `money-manager-${period ? `${period.from}-to-${period.to}` : 'all'}.${format}`;
    if (format === 'csv') return shareFile(name, 'text/csv', toCSV(txs, categories, settings));
    if (format === 'xlsx') return shareFile(name, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', toXLSX(txs, categories, settings));
    return sharePdf(name, toHTML(txs, categories, settings, period ? `Transactions, ${period.label}` : 'All transactions'));
  });

/** Shares how spending splits by category, with no amounts anywhere in the file. */
export const sharePercentages = (format: 'csv' | 'pdf', period: Period | null) =>
  attempt(() => {
    const { transactions, categories, settings } = useStore.getState();
    const mine = tracked(transactions, settings);
    const txs = period ? within(mine, period) : mine;
    const name = `report-${period ? `${period.from}-to-${period.to}` : 'all'}.${format}`;
    return format === 'csv' ? shareFile(name, 'text/csv', toShareCSV(txs, categories)) : sharePdf(name, toShareHTML(txs, categories, period ? `Report, ${period.label}` : 'Report, all time'));
  });

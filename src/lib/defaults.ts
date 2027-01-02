import { DEFAULT_ACCENT } from './color';
import type { Category, Settings } from './types';

const c = (type: Category['type'], id: string, name: string, icon: string, color: string): Category => ({ id, name, icon, color, type });

// Icons are MaterialCommunityIcons names.
export const DEFAULT_CATEGORIES: Category[] = [
  c('expense', 'food', 'Food', 'food', '#F0825A'), c('expense', 'rent', 'Rent', 'home', '#7F8AF0'),
  c('expense', 'taxi', 'Taxi', 'car', '#26B5C4'), c('expense', 'shopping', 'Shopping', 'shopping-outline', '#EA7799'),
  c('expense', 'health', 'Health', 'medical-bag', '#67B868'), c('expense', 'fun', 'Entertainment', 'gamepad-variant', '#A484DE'),
  c('expense', 'send', 'Send money', 'send', '#8AA3B2'), c('expense', 'education', 'Education', 'school', '#5E92E6'),
  c('expense', 'travel', 'Travel', 'airplane', '#4E9FE0'), c('expense', 'gym', 'Gym', 'dumbbell', '#E5695F'),
  c('expense', 'coffee', 'Coffee', 'coffee', '#A98274'), c('expense', 'utilities', 'Utilities', 'flash', '#F2914A'),
  c('expense', 'gifts', 'Gifts', 'gift-outline', '#E0708C'), c('expense', 'pets', 'Pets', 'paw', '#AE8777'),
  c('expense', 'subs', 'Subscriptions', 'repeat', '#AB77CC'), c('expense', 'emi', 'EMI', 'bank', '#9F84E0'),
  c('expense', 'other', 'Other', 'dots-horizontal', '#7F9AA6'),
  c('income', 'salary', 'Salary', 'briefcase-outline', '#5DB075'), c('income', 'freelance', 'Freelance', 'laptop', '#4E9FE0'),
  c('income', 'interest', 'Interest', 'percent-outline', '#26B5C4'), c('income', 'refund', 'Refund', 'cash-refund', '#F2914A'),
  c('income', 'gift-in', 'Gifts', 'gift-outline', '#E0708C'), c('income', 'other-in', 'Other', 'dots-horizontal', '#7F9AA6'),
];

export const ICONS = [
  'food', 'silverware-fork-knife', 'coffee', 'glass-cocktail', 'cart-outline', 'shopping-outline', 'tshirt-crew', 'home', 'sofa', 'flash', 'water', 'wifi',
  'cellphone', 'car', 'bus', 'train', 'airplane', 'gas-station', 'bike', 'medical-bag', 'pill', 'dumbbell', 'meditation', 'school', 'book-open-variant',
  'gamepad-variant', 'movie-open', 'music', 'television', 'camera', 'palette', 'gift-outline', 'paw', 'baby-carriage', 'heart', 'account-group', 'hair-dryer', 'hammer-wrench',
  'bank', 'credit-card-outline', 'cash', 'cash-refund', 'piggy-bank-outline', 'chart-line', 'percent-outline', 'briefcase-outline', 'laptop', 'repeat', 'shield-outline',
  'umbrella', 'beach', 'flower', 'send', 'hand-heart', 'star-outline', 'dots-horizontal',
];
export const COLORS = ['#E5695F', '#F0825A', '#F2914A', '#D9A514', '#67B868', '#2FA58A', '#26B5C4', '#4E9FE0', '#5E92E6', '#7F8AF0', '#AB77CC', '#EA7799', '#A98274', '#8AA3B2'];

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system', accent: DEFAULT_ACCENT, currency: 'INR', weekStart: 0, monthStart: 1, numberFormat: 'indian', decimals: 'auto',
  symbolAfter: false, haptics: true, hideBalance: false, swipeActions: false, autoBackup: true,
  percentOnly: false, expensesOnly: false, carryOver: false, motion: 'normal',
};

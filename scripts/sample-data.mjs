// Writes a backup file full of made-up data, for screenshots and manual testing.
// Usage: node scripts/sample-data.mjs 2027-01-18 > sample.json   (then Settings > Import)
const today = process.argv[2] ?? new Date().toISOString().slice(0, 10);
const day = (k, n) => new Date(Date.parse(k) + n * 864e5).toISOString().slice(0, 10);
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = (a) => a[Math.floor(rnd() * a.length)];
const start = `${+today.slice(0, 4) - 1}-${today.slice(5, 7)}-01`;

const plan = (id, categoryId, note, amount, dom, o = {}) => ({ id, type: 'expense', categoryId, note, amount, startDate: start.slice(0, 8) + dom, freq: 'month', interval: 1, auto: true, handled: [], ...o });
const plans = [
  plan('p-rent', 'rent', 'Flat rent', 18000, '03'), plan('p-spotify', 'subs', 'Spotify', 119, '06'), plan('p-netflix', 'subs', 'Netflix', 649, '12'),
  plan('p-gym', 'gym', 'Gym', 1500, '15'), plan('p-google', 'subs', 'Google One', 130, '21'), plan('p-youtube', 'subs', 'YouTube Premium', 149, '24'),
  plan('p-emi', 'emi', 'Bike loan', 4250, '27', { auto: false }), plan('p-salary', 'salary', 'Salary', 82000, '01', { type: 'income' }),
];
const transactions = [];
const add = (date, categoryId, amount, note = '', o = {}) => transactions.push({ id: `s${transactions.length}`, type: 'expense', date, categoryId, amount, note, createdAt: Date.parse(date) + transactions.length, ...o });
for (const p of plans) for (let i = 0; i < 13; i++) {
  const m = +start.slice(5, 7) - 1 + i;
  const k = `${+start.slice(0, 4) + Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}-${p.startDate.slice(8)}`;
  if (k > today) break;
  p.handled.push(k);
  add(k, p.categoryId, p.amount, p.note, { type: p.type, planId: p.id, occurrence: k });
}
const daily = [
  ['food', [120, 620], ['Lunch', 'Dinner out', 'Groceries', 'Biryani', 'Vegetables']], ['coffee', [60, 220], ['Filter coffee', 'With Priya', '']], ['taxi', [90, 420], ['To office', 'Airport', 'Auto', '']],
  ['shopping', [400, 2600], ['Shoes', 'Headphones', 'Shirt']], ['health', [150, 900], ['Pharmacy', 'Dentist']], ['utilities', [300, 1400], ['Electricity', 'Broadband']], ['fun', [200, 900], ['Cinema', 'Bowling']],
];
for (let k = start; k <= today; k = day(k, 1)) for (let n = Math.floor(rnd() * 3.2); n > 0; n--) {
  const [cat, [lo, hi], notes] = daily[Math.floor(rnd() ** 1.8 * daily.length)];
  add(k, cat, Math.round((lo + rnd() * (hi - lo)) / 10) * 10, pick(notes));
}
const data = {
  transactions, plans, categories: [],
  goals: [
    { id: 'g1', name: 'Emergency fund', target: 150000, saved: 96000, icon: 'umbrella', color: '#4E9FE0', deadline: day(today, 180) },
    { id: 'g2', name: 'Trip to Goa', target: 40000, saved: 14500, icon: 'airplane', color: '#26B5C4' },
  ],
  budgets: { total: 45000, byCategory: { food: 6000, shopping: 3000 } }, settings: { theme: 'dark' },
};
console.log(JSON.stringify({ app: 'money-manager', version: 1, createdAt: new Date().toISOString(), data }));

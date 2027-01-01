import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_CATEGORIES } from '../src/lib/defaults';
import { collect, isDue, listSenders, parseMessage, senderKey, type Context, type Message } from '../src/lib/sms';
import type { Transaction } from '../src/lib/types';

// Worded like real bank messages. Names and numbers are made up.
const YES: [string, 'expense' | 'income', number, string, string?][] = [
  ['Sent Rs.150.00\nFrom HDFC Bank A/C *1234\nTo SWIGGY\nOn 01/01/27\nRef 700123456789\nNot You? Call 18002586161/SMS BLOCK UPI to 7308080808', 'expense', 150, 'Swiggy'],
  ['Spent Rs.1,249.50 On HDFC Bank Card 1234 At AMAZON PAY On 2027-01-01:10:11:12.Not You? To Block+Reissue Call 18002586161', 'expense', 1249.5, 'Amazon Pay'],
  ['ICICI Bank Acct XX123 debited for Rs 250.00 on 01-Jan-27; ZOMATO credited. UPI:700112233445. Call 18002662 for dispute. SMS BLOCK 123 to 9215676766.', 'expense', 250, 'Zomato'],
  ['INR 450.00 spent using ICICI Bank Card XX1234 on 01-Jan-27 on UBER INDIA. Avl Limit: INR 1,23,456.00. If not you, call 1800 2662', 'expense', 450, 'Uber India', 'INR'],
  ['Dear UPI user A/C X1234 debited by 120.0 on date 01Jan27 trf to RAMESH KUMAR Refno 700123456789. If not u? call 1800111109. -SBI', 'expense', 120, 'Ramesh Kumar'],
  ['Rs.899.00 spent on your SBI Credit Card ending 1234 at NETFLIX on 01/01/27. Trxn. not done by you? Report at https://sbicard.com/Dispute', 'expense', 899, 'Netflix'],
  ['Spent INR 340\nAxis Bank Card no. XX1234\n01-01-27 10:11:12 IST\nSTARBUCKS\nAvl Limit: INR 50000\nNot you? SMS BLOCK 1234 to 919951860002', 'expense', 340, 'Starbucks', 'INR'],
  ['Rs.500.00 debited from a/c XX1234 on 01-01-27 to VPA swiggy.rzp@icici (UPI Ref No 700123456789). Not you? Call 18002586161', 'expense', 500, 'Swiggy'],
  ['Rs 2,000.00 withdrawn at SBI ATM from A/c XX1234 on 01Jan27. Avl Bal Rs 15,000.00', 'expense', 2000, 'SBI ATM'],
  ['Your A/C XXXXX1234 has been debited by Rs.75 towards PARKING FEES on 01/01/27. Avl Bal: Rs 4,321.10', 'expense', 75, 'Parking Fees'],
  ['Avl Bal Rs 9,000.00. Your a/c XX1234 was debited with Rs 60.00 for CHAI POINT', 'expense', 60, 'Chai Point'],
  ['Dear Customer, Rs.55,000.00 credited to your A/c XX1234 on 01/01/27 by NEFT from ACME TECHNOLOGIES PVT LTD. Salary Jan. Avl Bal Rs 75,000', 'income', 55000, 'Acme Technologies'],
  ['Dear SBI User, your A/c X1234-credited by Rs.700 on 01Jan27 transfer from PRIYA S Ref No 700123456789 -SBI', 'income', 700, 'Priya S'],
  ['Refund of Rs 399.00 from MYNTRA has been credited to your card XX1234 on 01-Jan-27.', 'income', 399, 'Myntra'],
  ['USD 20.00 spent on your card XX1234 at OPENAI on 01-Jan-27.', 'expense', 20, 'Openai', 'USD'],
  ['You have paid ₹45 to Metro Card via UPI. UPI Ref 700123456789', 'expense', 45, 'Metro Card', 'INR'],
  ['Rs 1500 debited from A/c XX123 on 01-01-27. Info: UPI/700123/IRCTC. Bal Rs 200', 'expense', 1500, 'IRCTC'],
  ['Paid Rs.240 to Dr. Mehta Clinic from a/c XX12', 'expense', 240, 'Dr Mehta Clinic'],
  ['Dear Customer, your account 1234 is credited with INR 120.50 towards interest.', 'income', 120.5, 'Interest', 'INR'],
  ['Money received! Rs 300 from Anil at 10:15 AM in your wallet. Never share your OTP with anyone.', 'income', 300, 'Anil'],
  ['Outgoing IPS local transfer\nFrom:*1234\nTo:SAMPLE A. STOR***\nAmount:5001 SAR\nBy:EXAMPLE NATIONAL BANK\nIBAN:*5678\nOn:01/01/27 11:26', 'expense', 5001, 'Sample A. Stor', 'SAR'],
  ['Incoming local transfer\nFrom:OMAR K. ALI\nTo:*1234\nAmount:SAR 1,200.50\nBy:EXAMPLE BANK\nOn:01/01/27 09:10', 'income', 1200.5, 'Omar K. Ali', 'SAR'],
  ['POS Purchase\nAmount 25 SAR\nAt BOLT EU\nCard *1234\nOn 17/12/26 10:00', 'expense', 25, 'Bolt Eu', 'SAR'],
  ['Local Internet purchase\nAmount 135.75 SAR\nAt: NOON\nBalance 900 SAR', 'expense', 135.75, 'Noon', 'SAR'],
  ['SADAD bill payment\nBiller: ELECTRICITY CO\nAmount: 210 SR', 'expense', 210, 'Electricity Co', 'SAR'],
];
test('bank messages become transactions', () => {
  for (const [body, type, amount, note, currency] of YES) assert.deepEqual(parseMessage(body), { type, amount, note, currency }, body);
});

test('messages that are not finished payments are ignored', () => {
  for (const body of [
    '123456 is your OTP for txn of Rs 500.00 at SWIGGY on card XX1234. Do not share it with anyone.',
    'Use OTP 445566 to complete the payment of Rs 999 to AMAZON.', 'Your OTP for the transaction of INR 1200 is 889900.',
    'Your txn of Rs 500 at SWIGGY was declined due to insufficient balance.', 'UPI payment of Rs 250 to ZOMATO has failed. Any amount debited will be reversed in 3 days.',
    'Rs 649 will be debited from your account on 05-Jan-27 for NETFLIX autopay.', 'Ravi has requested Rs 200 from you on UPI. Approve the request to pay.',
    'Your credit card bill of Rs 12,340 is due on 10-Jan-27. Minimum amount due Rs 620.', 'Your electricity bill of Rs 1,420 has been generated. Pay by 12 Jan.',
    'Payment of Rs 5,000 received towards your HDFC Bank Credit Card XX1234. Thank you.', 'You are eligible for a pre-approved loan of Rs 5,00,000. Apply now!',
    'Flat Rs 200 off on orders above Rs 999. Use code NEWYEAR. Get it delivered today, order sent in 10 min', 'Your parcel has been sent and arrives tomorrow.', 'Happy new year! See you at 8', 'Outgoing transfer limit changed\nFrom today you can send more', 'Outgoing IPS local transfer\nAmount:50 SAR\nDeclined', 'Avl Bal in A/c XX1234 is Rs 9,000.00 as on 01-Jan-27',
    '',
  ]) assert.equal(parseMessage(body), null, body);
});

test('senders match across routes and country codes', () => {
  assert.equal(senderKey('AX-HDFCBK-S'), 'HDFCBK');
  assert.equal(senderKey('VM-HDFCBK'), 'HDFCBK');
  assert.equal(senderKey('hdfcbk'), 'HDFCBK');
  assert.equal(senderKey('+91 98765 43210'), senderKey('09876543210'));
  assert.equal(senderKey('57575'), '57575');
});

const at = (h: number, d = 1) => new Date(2027, 0, d, h).getTime();
const msg = (body: string, t = at(10), address = 'AX-HDFCBK-S'): Message => ({ address, body, at: t });
const ctx = (o: Partial<Context> = {}): Context => ({ transactions: [], categories: DEFAULT_CATEGORIES, currency: 'INR', seen: {}, pending: [], ...o });
const tx = (o: Partial<Transaction>): Transaction => ({ id: 'x', type: 'expense', amount: 150, categoryId: 'food', note: 'Swiggy', date: '2027-01-01', createdAt: 0, ...o });
const swiggy = YES[0][0];

test('each message is used once', () => {
  const a = collect([msg(swiggy), msg(swiggy)], ctx());
  assert.equal(a.found.length, 1);
  assert.deepEqual([a.found[0].categoryId, a.found[0].date, a.found[0].warn], ['food', '2027-01-01', undefined]);
  assert.equal(collect([msg(swiggy)], ctx({ seen: a.seen })).found.length, 0);
  assert.equal(collect([msg(swiggy)], ctx({ pending: a.found })).found.length, 0);
  assert.equal(collect([msg(swiggy)], ctx({ transactions: [tx({ msg: a.found[0].id, amount: 999 })] })).found.length, 0);
});

test('messages an older reader passed over are found after an update', () => {
  const missed = msg(YES.find(([b]) => b.startsWith('Outgoing'))![0], at(11), 'EXAMPLEBANK');
  const seen = { [`EXAMPLEBANK|${missed.at}`]: missed.at, [`HDFCBK|${at(10)}`]: at(10) };
  assert.equal(collect([missed, msg(swiggy)], ctx({ seen })).found.length, 0);
  assert.deepEqual(collect([missed, msg(swiggy)], ctx({ seen, again: true })).found.map((p) => p.amount), [5001], 'ignored payments stay ignored');
});

test('possible duplicates and other currencies ask for a look', () => {
  const warn = (ms: Message[], o = {}) => collect(ms, ctx(o)).found.map((p) => p.warn);
  assert.deepEqual(warn([msg(swiggy)], { transactions: [tx({ date: '2026-12-31' })] }), ['duplicate']);
  assert.deepEqual(warn([msg(swiggy)], { transactions: [tx({ date: '2026-12-25' })] }), [undefined]);
  assert.deepEqual(warn([msg(swiggy), msg('You have paid ₹150 to Swiggy via UPI.', at(10) + 60e3, 'JD-PAYAPP')]), [undefined, 'duplicate']);
  assert.deepEqual(warn([msg(swiggy), msg(swiggy, at(10) + 60e3)]), [undefined, undefined], 'two orders from one bank are both real');
  assert.deepEqual(warn([msg(YES[14][0])]), ['currency']);
});

test('a corrected category is remembered', () => {
  assert.equal(collect([msg(swiggy)], ctx({ transactions: [tx({ categoryId: 'fun', date: '2026-12-01' })] })).found[0].categoryId, 'fun');
  const gone = DEFAULT_CATEGORIES.filter((c) => c.id !== 'food');
  assert.equal(collect([msg(swiggy)], ctx({ categories: gone })).found[0].categoryId, 'other');
});

test('senders with payments come first', () => {
  const list = listSenders([msg('Hi there', at(12), '+919876543210'), msg(swiggy, at(9)), msg('Your OTP is 1234', at(11), 'VM-HDFCBK')]);
  assert.deepEqual(list.map((s) => [s.key, s.count, s.payments]), [['HDFCBK', 2, 1], ['9876543210', 1, 0]]);
  assert.equal(list[0].last.at, at(11));
});

test('checks happen as often as chosen', () => {
  const now = at(8, 10);
  assert.ok(isDue('open', now - 1, now) && isDue('weekly', null, now));
  assert.ok(isDue('daily', at(23, 9), now) && !isDue('daily', at(1, 10), now));
  assert.ok(isDue('weekly', at(9, 3), now) && !isDue('weekly', at(9, 4), now));
});

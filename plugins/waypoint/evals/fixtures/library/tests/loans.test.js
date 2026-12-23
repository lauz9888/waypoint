'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createLoans } = require('../src/loans');
const { createStore } = require('../src/store');

const ITEMS = [
  { id: 'b1', type: 'book', title: 'The Long Field' },
  { id: 'b2', type: 'book', title: 'Salt and Iron' },
  { id: 'd1', type: 'dvd', title: 'Night Ferry' },
  ...['x1', 'x2', 'x3', 'x4', 'x5', 'x6'].map((id) => ({ id, type: 'book', title: id })),
];
const MEMBERS = [{ id: 'm1', status: 'active' }, { id: 'm2', status: 'active' }, { id: 'm3', status: 'blocked' }];

function setup(date = '2027-03-01') {
  const clock = { date };
  const loans = createLoans({ store: createStore({ items: ITEMS, members: MEMBERS }), today: () => clock.date });
  return { loans, clock };
}

test('a book is due 21 days after checkout', () => {
  const { loans } = setup();
  assert.strictEqual(loans.checkOut('b1', 'm1').dueOn, '2027-03-22');
});

test('a DVD is due 7 days after checkout', () => {
  const { loans } = setup();
  assert.strictEqual(loans.checkOut('d1', 'm1').dueOn, '2027-03-08');
});

test('an item on loan cannot be checked out again', () => {
  const { loans } = setup();
  loans.checkOut('b1', 'm1');
  assert.throws(() => loans.checkOut('b1', 'm2'), { code: 'ITEM_ON_LOAN' });
});

test('a member cannot have more than 6 items out', () => {
  const { loans } = setup();
  for (const id of ['x1', 'x2', 'x3', 'x4', 'x5', 'x6']) loans.checkOut(id, 'm1');
  assert.throws(() => loans.checkOut('b1', 'm1'), { code: 'LIMIT_REACHED' });
});

test('a blocked member cannot check out', () => {
  const { loans } = setup();
  assert.throws(() => loans.checkOut('b1', 'm3'), { code: 'MEMBER_BLOCKED' });
});

test('renewing moves the due date on by the loan period, twice at most', () => {
  const { loans } = setup();
  loans.checkOut('d1', 'm1');
  assert.strictEqual(loans.renew('d1').dueOn, '2027-03-15');
  assert.strictEqual(loans.renew('d1').dueOn, '2027-03-22');
  assert.throws(() => loans.renew('d1'), { code: 'RENEWALS_USED' });
});

test('an overdue loan cannot be renewed', () => {
  const { loans, clock } = setup();
  loans.checkOut('d1', 'm1');
  clock.date = '2027-03-09';
  assert.throws(() => loans.renew('d1'), { code: 'OVERDUE' });
});

test('checking in ends the loan and frees the item', () => {
  const { loans, clock } = setup();
  loans.checkOut('b1', 'm1');
  clock.date = '2027-03-05';
  assert.strictEqual(loans.checkIn('b1').returnedOn, '2027-03-05');
  assert.deepStrictEqual(loans.loansFor('m1'), []);
  assert.strictEqual(loans.checkOut('b1', 'm2').memberId, 'm2');
});

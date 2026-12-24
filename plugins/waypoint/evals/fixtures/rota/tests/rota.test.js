'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createRota } = require('../src/rota');
const { createStore } = require('../src/store');

const SHIFTS = [
  { id: 'pack-sat-am', role: 'packing', startsAt: '2027-05-08T09:00:00Z', endsAt: '2027-05-08T12:00:00Z', places: 2 },
  { id: 'pack-sat-mid', role: 'packing', startsAt: '2027-05-08T11:00:00Z', endsAt: '2027-05-08T14:00:00Z', places: 4 },
  { id: 'drive-sat-pm', role: 'driver', startsAt: '2027-05-08T13:00:00Z', endsAt: '2027-05-08T16:00:00Z', places: 1 },
  { id: 'pack-sun-am', role: 'packing', startsAt: '2027-05-09T09:00:00Z', endsAt: '2027-05-09T12:00:00Z', places: 3 },
];
const VOLUNTEERS = [
  { id: 'v1', name: 'Ama', driver: true },
  { id: 'v2', name: 'Bilal', driver: false },
  { id: 'v3', name: 'Cerys', driver: false },
];

function setup(time = '2027-05-01T10:00:00Z') {
  const clock = { time };
  const rota = createRota({ store: createStore({ shifts: SHIFTS, volunteers: VOLUNTEERS }), now: () => clock.time });
  return { rota, clock };
}

test('volunteers appear on the roster in sign-up order', () => {
  const { rota } = setup();
  rota.signUp('pack-sun-am', 'v2');
  rota.signUp('pack-sun-am', 'v1');
  assert.deepStrictEqual(rota.rosterFor('pack-sun-am'), ['v2', 'v1']);
});

test('a full shift refuses further sign-ups', () => {
  const { rota } = setup();
  rota.signUp('pack-sat-am', 'v1');
  rota.signUp('pack-sat-am', 'v2');
  assert.throws(() => rota.signUp('pack-sat-am', 'v3'), { code: 'SHIFT_FULL' });
});

test('only drivers can sign up to a driver shift', () => {
  const { rota } = setup();
  assert.throws(() => rota.signUp('drive-sat-pm', 'v2'), { code: 'NOT_A_DRIVER' });
  assert.strictEqual(rota.signUp('drive-sat-pm', 'v1').volunteerId, 'v1');
});

test('a volunteer cannot sign up to overlapping shifts', () => {
  const { rota } = setup();
  rota.signUp('pack-sat-am', 'v1');
  assert.throws(() => rota.signUp('pack-sat-mid', 'v1'), { code: 'CLASH' });
});

test('nobody can sign up once a shift has started', () => {
  const { rota } = setup('2027-05-08T09:00:00Z');
  assert.throws(() => rota.signUp('pack-sat-am', 'v1'), { code: 'SHIFT_STARTED' });
});

test('a volunteer can withdraw up to 24 hours before the start', () => {
  const { rota, clock } = setup();
  rota.signUp('pack-sun-am', 'v3');
  clock.time = '2027-05-08T09:00:00Z';
  rota.withdraw('pack-sun-am', 'v3');
  assert.deepStrictEqual(rota.rosterFor('pack-sun-am'), []);
});

test('withdrawing less than 24 hours before the start is refused', () => {
  const { rota, clock } = setup();
  rota.signUp('pack-sun-am', 'v3');
  clock.time = '2027-05-08T09:00:01Z';
  assert.throws(() => rota.withdraw('pack-sun-am', 'v3'), { code: 'TOO_LATE' });
});

test('shiftsFor lists upcoming shifts soonest first', () => {
  const { rota, clock } = setup();
  rota.signUp('pack-sun-am', 'v1');
  rota.signUp('pack-sat-am', 'v1');
  assert.deepStrictEqual(rota.shiftsFor('v1').map((s) => s.id), ['pack-sat-am', 'pack-sun-am']);
  clock.time = '2027-05-08T10:00:00Z';
  assert.deepStrictEqual(rota.shiftsFor('v1').map((s) => s.id), ['pack-sun-am']);
});

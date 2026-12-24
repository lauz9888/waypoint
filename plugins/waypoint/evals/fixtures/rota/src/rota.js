'use strict';

const NOTICE_HOURS = 24;
const HOUR_MS = 60 * 60 * 1000;

class RotaError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const ms = (iso) => Date.parse(iso);
const overlaps = (a, b) => ms(a.startsAt) < ms(b.endsAt) && ms(b.startsAt) < ms(a.endsAt);

function createRota({ store, now }) {
  function shift(shiftId) {
    const s = store.getShift(shiftId);
    if (!s) throw new RotaError('UNKNOWN_SHIFT', `no shift ${shiftId}`);
    return s;
  }

  const started = (s) => ms(now()) >= ms(s.startsAt);

  return {
    signUp(shiftId, volunteerId) {
      const s = shift(shiftId);
      const volunteer = store.getVolunteer(volunteerId);
      if (!volunteer) throw new RotaError('UNKNOWN_VOLUNTEER', `no volunteer ${volunteerId}`);
      if (started(s)) throw new RotaError('SHIFT_STARTED', `shift ${shiftId} has started`);
      const roster = store.signUpsFor(shiftId);
      if (roster.some((x) => x.volunteerId === volunteerId)) throw new RotaError('ALREADY_SIGNED_UP', `${volunteerId} is already on shift ${shiftId}`);
      if (roster.length >= s.places) throw new RotaError('SHIFT_FULL', `shift ${shiftId} is full`);
      if (s.role === 'driver' && !volunteer.driver) throw new RotaError('NOT_A_DRIVER', `${volunteerId} isn't a driver`);
      const clash = store.signUpsBy(volunteerId).map((x) => store.getShift(x.shiftId)).find((other) => overlaps(s, other));
      if (clash) throw new RotaError('CLASH', `shift ${shiftId} overlaps shift ${clash.id}`);
      return store.addSignUp({ shiftId, volunteerId, signedUpAt: now() });
    },

    withdraw(shiftId, volunteerId) {
      const s = shift(shiftId);
      if (!store.signUpsFor(shiftId).some((x) => x.volunteerId === volunteerId)) {
        throw new RotaError('NOT_SIGNED_UP', `${volunteerId} isn't on shift ${shiftId}`);
      }
      if (ms(s.startsAt) - ms(now()) < NOTICE_HOURS * HOUR_MS) {
        throw new RotaError('TOO_LATE', `shift ${shiftId} starts in less than ${NOTICE_HOURS} hours`);
      }
      return store.removeSignUp(shiftId, volunteerId);
    },

    rosterFor(shiftId) {
      shift(shiftId);
      return store.signUpsFor(shiftId).map((x) => x.volunteerId);
    },

    shiftsFor(volunteerId) {
      return store.signUpsBy(volunteerId)
        .map((x) => store.getShift(x.shiftId))
        .filter((s) => !started(s))
        .sort((a, b) => ms(a.startsAt) - ms(b.startsAt));
    },
  };
}

module.exports = { createRota, RotaError, NOTICE_HOURS };

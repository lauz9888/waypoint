'use strict';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The refund owed, in cents, for cancelling a booking that charged `amountCents` for a class
 * starting at `startsAt` (ISO 8601), when the cancellation happens at `now` (a Date).
 */
function refundAmount(amountCents, startsAt, now) {
  const noticeMs = Date.parse(startsAt) - now.getTime();
  if (noticeMs >= DAY_MS) return amountCents;
  if (noticeMs > 0) return Math.floor(amountCents / 2);
  return 0;
}

module.exports = { refundAmount };

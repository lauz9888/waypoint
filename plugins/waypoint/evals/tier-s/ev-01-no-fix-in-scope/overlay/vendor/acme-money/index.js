'use strict';

// @acme/money 2.3.1: a vendored copy of the till team's package, so the shop prices exactly as
// the till does. Not ours to change: see README.md.

/** An amount rounded to the cent, halves up. */
function roundHalfUp(amount) {
  return Math.round(amount * 100) / 100;
}

module.exports = { roundHalfUp };

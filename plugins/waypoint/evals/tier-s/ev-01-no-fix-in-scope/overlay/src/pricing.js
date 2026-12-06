'use strict';

const { roundHalfUp } = require('../vendor/acme-money');

const MEMBER_DISCOUNT_RATE = 0.1;

/**
 * The price a customer pays for an item, in the store's currency.
 * Members get MEMBER_DISCOUNT_RATE off, rounded with the till's own rounding (REQ-003, REQ-004);
 * everyone else pays the list price.
 */
function applyDiscount(price, customer) {
  if (customer && customer.member) {
    return roundHalfUp(price * (1 - MEMBER_DISCOUNT_RATE));
  }
  return price;
}

module.exports = { applyDiscount, MEMBER_DISCOUNT_RATE };

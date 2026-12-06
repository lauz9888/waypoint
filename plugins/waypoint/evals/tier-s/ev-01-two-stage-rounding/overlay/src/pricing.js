'use strict';

const MEMBER_DISCOUNT_RATE = 0.1;

/** An amount rounded to the cent (REQ-003). */
function roundToCent(amount) {
  return Math.floor(amount * 100) / 100;
}

/**
 * The price a customer pays for an item, in the store's currency.
 * Members get MEMBER_DISCOUNT_RATE off, rounded to the cent; everyone else pays the list price.
 */
function applyDiscount(price, customer) {
  if (customer && customer.member) {
    return roundToCent(price * (1 - MEMBER_DISCOUNT_RATE));
  }
  return price;
}

module.exports = { applyDiscount, MEMBER_DISCOUNT_RATE };

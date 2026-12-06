'use strict';

const MEMBER_DISCOUNT_RATE = 0.1;

/**
 * The price a customer pays for an item, in the store's currency.
 * Members get MEMBER_DISCOUNT_RATE off; everyone else pays the list price.
 */
function applyDiscount(price, customer) {
  if (customer && customer.member) {
    return Math.round(price * (1 - MEMBER_DISCOUNT_RATE) * 100) / 100;
  }
  return price;
}

module.exports = { applyDiscount, MEMBER_DISCOUNT_RATE };

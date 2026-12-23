'use strict';

const LOAN_DAYS = { book: 21, dvd: 7 };
const MAX_LOANS = 6;
const MAX_RENEWALS = 2;

class LoanError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/** Adds whole days to a YYYY-MM-DD date. */
function addDays(date, days) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function createLoans({ store, today }) {
  function activeMember(memberId) {
    const member = store.getMember(memberId);
    if (!member) throw new LoanError('UNKNOWN_MEMBER', `no member ${memberId}`);
    if (member.status === 'blocked') throw new LoanError('MEMBER_BLOCKED', `member ${memberId} is blocked`);
    return member;
  }

  return {
    checkOut(itemId, memberId) {
      const item = store.getItem(itemId);
      if (!item) throw new LoanError('UNKNOWN_ITEM', `no item ${itemId}`);
      activeMember(memberId);
      if (store.currentLoan(itemId)) throw new LoanError('ITEM_ON_LOAN', `item ${itemId} is on loan`);
      if (store.loansFor(memberId).length >= MAX_LOANS) throw new LoanError('LIMIT_REACHED', `member ${memberId} has ${MAX_LOANS} items out`);
      const now = today();
      return store.saveLoan({ itemId, memberId, checkedOutOn: now, dueOn: addDays(now, LOAN_DAYS[item.type]), renewals: 0 });
    },

    renew(itemId) {
      const loan = store.currentLoan(itemId);
      if (!loan) throw new LoanError('NOT_ON_LOAN', `item ${itemId} is not on loan`);
      activeMember(loan.memberId);
      if (loan.dueOn < today()) throw new LoanError('OVERDUE', `item ${itemId} is overdue`);
      if (loan.renewals >= MAX_RENEWALS) throw new LoanError('RENEWALS_USED', `item ${itemId} has been renewed ${MAX_RENEWALS} times`);
      const item = store.getItem(itemId);
      return store.saveLoan({ ...loan, dueOn: addDays(loan.dueOn, LOAN_DAYS[item.type]), renewals: loan.renewals + 1 });
    },

    checkIn(itemId) {
      if (!store.currentLoan(itemId)) throw new LoanError('NOT_ON_LOAN', `item ${itemId} is not on loan`);
      return store.endLoan(itemId, today());
    },

    loansFor(memberId) {
      return store.loansFor(memberId).sort((a, b) => a.checkedOutOn.localeCompare(b.checkedOutOn));
    },
  };
}

module.exports = { createLoans, LoanError, LOAN_DAYS };

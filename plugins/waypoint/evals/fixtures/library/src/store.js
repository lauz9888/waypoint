'use strict';

/** In-memory store of items, members and loans. Production passes the same interface over the catalogue database. */
function createStore({ items = [], members = [] } = {}) {
  const itemMap = new Map(items.map((i) => [i.id, { ...i }]));
  const memberMap = new Map(members.map((m) => [m.id, { ...m }]));
  const loans = new Map(); // itemId -> current loan
  const history = [];

  return {
    getItem: (id) => (itemMap.has(id) ? { ...itemMap.get(id) } : null),
    getMember: (id) => (memberMap.has(id) ? { ...memberMap.get(id) } : null),
    currentLoan: (itemId) => (loans.has(itemId) ? { ...loans.get(itemId) } : null),
    loansFor: (memberId) => [...loans.values()].filter((l) => l.memberId === memberId).map((l) => ({ ...l })),
    saveLoan(loan) {
      loans.set(loan.itemId, { ...loan });
      return { ...loan };
    },
    endLoan(itemId, returnedOn) {
      const loan = loans.get(itemId);
      loans.delete(itemId);
      const ended = { ...loan, returnedOn };
      history.push(ended);
      return { ...ended };
    },
  };
}

module.exports = { createStore };

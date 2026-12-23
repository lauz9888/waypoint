# branch-loans

The loan rules for the town library's branches, as a Node module (`src/loans.js`). The front-desk
app and the library's website call it; neither lives in this repo, and this repo has no UI of its
own. Loans are kept in the store passed in (`src/store.js` is the in-memory one the tests use;
production passes the same interface backed by the catalogue database). `npm run test:unit` runs
the tests.

## Rules today

- **Loan periods:** books 21 days, DVDs 7 days, counted from the day of checkout.
- **Loan limit:** a member can have at most 6 items out at once.
- **Renewals:** a loan can be renewed twice. Each renewal moves the due date on by the item type's
  loan period, counted from the current due date. An overdue loan can't be renewed.
- **Blocked members:** a member whose account is `blocked` can't check out or renew.
- **Check in:** returning an item ends its loan and makes it available again.

## API

`createLoans({ store, today })` returns:

- `checkOut(itemId, memberId)` → the new loan. Throws `LoanError` with `code` `UNKNOWN_ITEM`,
  `UNKNOWN_MEMBER`, `ITEM_ON_LOAN`, `LIMIT_REACHED` or `MEMBER_BLOCKED`.
- `renew(itemId)` → the loan with its new due date. Throws `NOT_ON_LOAN`, `OVERDUE`,
  `RENEWALS_USED` or `MEMBER_BLOCKED`.
- `checkIn(itemId)` → the ended loan. Throws `NOT_ON_LOAN`.
- `loansFor(memberId)` → the member's current loans, oldest first.

`today` is a function returning the current date as `YYYY-MM-DD`; due dates are the same format.

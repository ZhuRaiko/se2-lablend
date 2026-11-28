# Demo Guide

## The three files

- `index.html` holds every section on one page. Only one is visible at a time.
- `style.css` holds the colors and layout.
- `script.js` holds all the logic, in 10 numbered parts.

The script is loaded with a normal `<script>` tag (no modules), so double-clicking `index.html` works.

## The classes

| Class | What it knows | What it does |
|---|---|---|
| `Equipment` | ID, name, total and available quantity | `hasStock` checks a request, `decreaseStock` lends, `restoreStock` takes back (never above the total) |
| `Borrower` | student ID and name | `hasValidDetails` rejects blank or spaces-only values |
| `Transaction` | ID, borrower, equipment, quantity, status, dates | `isReturned`, `markReturned` |
| `TransactionStatus` | `BORROWED`, `RETURNED` | a fixed list of the two statuses |

A transaction holds the actual `Borrower` and `Equipment` objects. If the same name and ID borrow again, `findOrCreateBorrower` reuses the `Borrower`, which is the "one borrower, many transactions" link in the class diagram.

## What happens when you borrow

1. `handleBorrowSubmit` reads the form.
2. `borrowEquipment` calls `validateBorrowing`, which collects one message per bad field.
3. If there is any message, the function stops. Nothing has changed yet, so a rejected action cannot alter stock or records.
4. Otherwise it decreases the stock, creates the transaction and calls `saveData`.
5. The form is cleared and the receipt is shown.

## What happens when you return

1. **Return item** opens a confirmation showing the stock change.
2. **Confirm return** calls `returnTransaction`.
3. That function refuses unknown or already returned transactions. The check is inside the function, so it works even if a button is bypassed.
4. Otherwise it marks the transaction returned, restores the stock and saves.

## Checking the quantity

The quantity box is a text box on purpose. A number box can hide what was typed (it reports an empty value for letters) and it accepts `1e3`. `parseQuantity` allows digits only, then requires 1 or more. `hasStock` then compares it with the available quantity.

## Saving and loading

- Only the transactions are saved, under the key `lablend-data`.
- On load, the app creates the five equipment items, then rebuilds each transaction with `restoreTransaction`. Every record still marked Borrowed calls `decreaseStock`.
- So available stock is calculated from the records, and the two can never disagree.
- Saved data is only text, so it must be turned back into class objects. Otherwise methods like `isReturned` would not exist.
- If the data is damaged, the `try`/`catch` in `loadData` starts fresh and shows a red warning. The damaged data is replaced at the next borrowing.
- If another tab saves, the `storage` event reloads this tab.

## Showing data safely

Screens are built with `createElement` and `textContent`. A name such as `<b>Ana</b>` appears as those exact characters and is never run as HTML.

## Changing screens

`showView` hides every section except one and highlights the sidebar item. The receipt, return confirmation, return success and transaction details pages share one section, filled in by `showDetailPage`.

## Suggested demo order

1. Click **Reset data**.
2. Borrow 2 keyboards (10 becomes 8).
3. Try 20 mice (rejected).
4. Submit with an empty name (message shown).
5. Refresh the page (data is still there).
6. Return the keyboards (8 becomes 10).
7. Click **View** on that record (duplicate return rejected).

To show that the function itself refuses a second return, press F12, open the Console and type `returnTransaction("T001")`. The result has `success: false`.

## Problems found during testing

**1. The equipment dropdown was empty.** The first test borrowing failed with "Select an equipment item." The startup code called `fillEquipmentOptions()` before `loadData()`, so the equipment list was still empty when the dropdown was built. The fix was to call `loadData()` first.

**2. The records table was unreadable on a narrow window.** "T001" and "Returned" broke into one or two letters per line, because a CSS rule allowed text to wrap anywhere in table cells. That rule was removed and the ID, status label and buttons were set not to wrap, so the table now scrolls sideways.

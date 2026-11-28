# LabLend Test Results

**Date:** November 28, 2026
**Method:** automated script that clicked and typed in the real `app/index.html`, opened as a local file in headless Microsoft Edge. TC-01 to TC-05 ran in that order, starting from fresh data. The final run had no failures, page errors or network requests.

## Required test cases

| Test case | Expected | Actual | Pass/Fail |
|---|---|---|---|
| TC-01 Borrow 2 keyboards | Keyboard stock goes from 10 to 8 | Stock went from 10 to 8. T001 saved as Borrowed. Receipt showed "The available Keyboard quantity changed from 10 to 8." Form was cleared. | Pass |
| TC-02 Borrow 20 mice | Rejected, insufficient stock | "Insufficient stock. Only 15 Mouse available." Summary showed "20 (not allowed)". Stock, records and saved data unchanged. | Pass |
| TC-03 Return the 2 keyboards | Keyboard stock goes from 8 to 10 | Stock went from 8 to 10. T001 changed to Returned with a return date. Success message shown. | Pass |
| TC-04 Submit with empty student name | Validation message displayed | "Student name is required." shown under the field. No stock or record change. | Pass |
| TC-05 Return an already returned item (T001) | Rejected, stock unchanged | Details page showed "Duplicate return rejected" with Return item disabled. Calling the return function directly was refused. Stock and saved data unchanged. | Pass |

## Invalid input

Each quantity was entered with valid student details and Keyboard selected.

| Test case | Expected | Actual | Pass/Fail |
|---|---|---|---|
| Quantity empty, or spaces only | Rejected | "Enter a quantity of 1 or more." No change. | Pass |
| Quantity `0`, `00`, `-1` | Rejected | Same message. No change. | Pass |
| Quantity `1.5`, `1.0`, `1,5` | Rejected | Same message. No change. | Pass |
| Quantity `abc`, `2abc`, `NaN`, `Infinity` | Rejected | Same message. No change. | Pass |
| Quantity `1e3`, `0x2`, `+2` | Rejected | Same message. No change. | Pass |
| Quantity `11` with 10 keyboards available | Rejected | No record created. | Pass |
| Quantity `99999999999999999999` | Rejected | "Insufficient stock. Only 10 Keyboard available." | Pass |
| Borrow from an item with 0 available | Rejected | "Insufficient stock. Only 0 Projector available." | Pass |
| Name and ID with spaces only | Treated as empty | Both "required" messages shown. | Pass |
| Completely empty form | Four messages | All four messages shown under their fields. | Pass |
| Return an unknown transaction ID (T999) | Refused | Function refused it. | Pass |
| HTML typed as name and ID | Shown as plain text | Displayed as text. No element was created and no code ran. | Pass |

## Refresh and saved data

| Test case | Expected | Actual | Pass/Fail |
|---|---|---|---|
| Refresh after borrowing and returning | Same stock and records | Identical equipment and transaction data after reload. | Pass |
| Class instances after refresh | Restored as classes | `Equipment`, `Borrower`, `Transaction` and date objects restored. | Pass |
| Duplicate return after refresh | Refused | Refused. | Pass |
| New borrowing after refresh | ID continues | Next record was T004. | Pass |
| No saved data | Fresh start, no warning | Initial stock, no records, no warning. | Pass |
| Damaged data: invalid text, `null`, empty, wrong structure, null record | Fresh start with a warning | App opened with initial stock and the warning. | Pass |
| Damaged data: unknown equipment, bad quantity, status, date, name or ID | Fresh start with a warning | App opened with initial stock and the warning. | Pass |
| Saved records borrowing more than the total | Fresh start with a warning | App opened with initial stock and the warning. | Pass |
| Borrow after damaged data | New data saves normally | Saved, and still there after reload. | Pass |

## Screens and navigation

| Test case | Expected | Actual | Pass/Fail |
|---|---|---|---|
| Records filters All / Borrowed / Returned | Matching rows only | Correct rows for each filter. | Pass |
| Dashboard totals and View unreturned | Match the records | 41 total, 37 available, 4 borrowed; only unreturned rows listed. | Pass |
| Borrow button on an equipment card | Item preselected | HDMI Cable preselected and Borrow highlighted. | Pass |
| Cancel on the borrow form | Nothing saved, form cleared | Form cleared and Dashboard shown. | Pass |
| Cancel on the return confirmation | No change | Stock unchanged, back on Records. | Pass |
| Reset data, then cancel | Nothing deleted | Record kept. | Pass |
| Reset data, then confirm | Fresh data | Initial stock, no records. | Pass |
| Item returned in a second tab | First tab updates | First tab reloaded the returned status and stock. | Pass |

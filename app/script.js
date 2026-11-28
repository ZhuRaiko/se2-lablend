"use strict";

/* ===== 1. Classes (same names as the class diagram) ===== */

const TransactionStatus = Object.freeze({
  BORROWED: "BORROWED",
  RETURNED: "RETURNED",
});

class Equipment {
  constructor(equipmentId, name, totalQuantity, availableQuantity = totalQuantity) {
    this.equipmentId = equipmentId;
    this.name = name;
    this.totalQuantity = totalQuantity;
    this.availableQuantity = availableQuantity;
  }

  // True only for a whole number from 1 up to the available quantity.
  hasStock(qty) {
    return Number.isInteger(qty) && qty >= 1 && qty <= this.availableQuantity;
  }

  decreaseStock(qty) {
    if (!this.hasStock(qty)) {
      throw new Error("Cannot decrease stock by " + qty);
    }
    this.availableQuantity -= qty;
  }

  // Never lets the available quantity go above the total.
  restoreStock(qty) {
    if (!Number.isInteger(qty) || qty < 1) {
      throw new Error("Cannot restore stock by " + qty);
    }
    this.availableQuantity = Math.min(this.totalQuantity, this.availableQuantity + qty);
  }
}

class Borrower {
  constructor(studentId, studentName) {
    this.studentId = studentId;
    this.studentName = studentName;
  }

  // Both fields need text; spaces only counts as empty.
  hasValidDetails() {
    return isFilled(this.studentId) && isFilled(this.studentName);
  }
}

class Transaction {
  constructor(transactionId, borrower, equipment, quantity,
              status = TransactionStatus.BORROWED, dateBorrowed = new Date(), dateReturned = null) {
    this.transactionId = transactionId;
    this.borrower = borrower;
    this.equipment = equipment;
    this.quantity = quantity;
    this.status = status;
    this.dateBorrowed = dateBorrowed;
    this.dateReturned = dateReturned;
  }

  isReturned() {
    return this.status === TransactionStatus.RETURNED;
  }

  markReturned() {
    if (this.isReturned()) {
      throw new Error(this.transactionId + " is already returned");
    }
    this.status = TransactionStatus.RETURNED;
    this.dateReturned = new Date();
  }
}

function isFilled(text) {
  return typeof text === "string" && text.trim() !== "";
}

/* ===== 2. Data and localStorage ===== */

const STORAGE_KEY = "lablend-data";

let equipmentList = [];
let transactions = [];

function createInitialEquipment() {
  return [
    new Equipment("EQ001", "Keyboard", 10),
    new Equipment("EQ002", "Mouse", 15),
    new Equipment("EQ003", "HDMI Cable", 5),
    new Equipment("EQ004", "Projector", 3),
    new Equipment("EQ005", "Headset", 8),
  ];
}

function findEquipment(equipmentId) {
  return equipmentList.find((item) => item.equipmentId === equipmentId);
}

function findTransaction(transactionId) {
  return transactions.find((t) => t.transactionId === transactionId);
}

// Reuses a Borrower who already has a record (one Borrower, many Transactions).
function findOrCreateBorrower(studentId, studentName) {
  const match = transactions.find((t) =>
    t.borrower.studentId === studentId && t.borrower.studentName === studentName);
  return match ? match.borrower : new Borrower(studentId, studentName);
}

function formatTransactionId(number) {
  return "T" + String(number).padStart(3, "0");
}

// Only transactions are saved. Available stock is recalculated from them when
// loading, so the saved stock and the saved records can never disagree.
function saveData() {
  const records = transactions.map((t) => ({
    transactionId: t.transactionId,
    studentId: t.borrower.studentId,
    studentName: t.borrower.studentName,
    equipmentId: t.equipment.equipmentId,
    quantity: t.quantity,
    status: t.status,
    dateBorrowed: t.dateBorrowed.toISOString(),
    dateReturned: t.dateReturned ? t.dateReturned.toISOString() : null,
  }));

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ transactions: records }));
    showStorageNotice("");
  } catch (error) {
    showStorageNotice("Data could not be saved. Changes will be lost when the page is closed.");
  }
}

function loadData() {
  equipmentList = createInitialEquipment();
  transactions = [];
  showStorageNotice("");

  try {
    const text = localStorage.getItem(STORAGE_KEY);
    if (text === null) return; // nothing saved yet

    JSON.parse(text).transactions.forEach(restoreTransaction);
  } catch (error) {
    // Unreadable or damaged data: start fresh instead of crashing.
    equipmentList = createInitialEquipment();
    transactions = [];
    showStorageNotice("Saved data could not be read, so the app started with fresh data.");
  }
}

// Turns one saved record back into class instances. Throws if it is not valid.
function restoreTransaction(record, index) {
  const equipment = findEquipment(record.equipmentId);
  const borrower = findOrCreateBorrower(record.studentId, record.studentName);
  const isReturned = record.status === TransactionStatus.RETURNED;

  const isValid =
    record.transactionId === formatTransactionId(index + 1) &&
    equipment !== undefined &&
    borrower.hasValidDetails() &&
    Number.isInteger(record.quantity) &&
    record.quantity >= 1 &&
    record.quantity <= equipment.totalQuantity &&
    Object.values(TransactionStatus).includes(record.status) &&
    isDateText(record.dateBorrowed) &&
    (isReturned ? isDateText(record.dateReturned) : record.dateReturned === null);

  if (!isValid) throw new Error("Invalid saved record");

  // decreaseStock throws if the saved records borrow more than the total.
  if (!isReturned) equipment.decreaseStock(record.quantity);

  transactions.push(new Transaction(
    record.transactionId, borrower, equipment, record.quantity, record.status,
    new Date(record.dateBorrowed), isReturned ? new Date(record.dateReturned) : null));
}

function isDateText(value) {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

/* ===== 3. Borrowing and returning rules ===== */

// Accepts digits only, so "", "-1", "1.5", "abc" and "1e3" are all rejected.
function parseQuantity(text) {
  const trimmed = text.trim();
  if (!/^[0-9]+$/.test(trimmed)) return null;
  const quantity = Number(trimmed);
  return quantity >= 1 ? quantity : null;
}

// Returns an object holding one message for each field that has a problem.
function validateBorrowing(input) {
  const errors = {};
  const equipment = findEquipment(input.equipmentId);
  const quantity = parseQuantity(input.quantity);

  if (!isFilled(input.studentName)) errors.studentName = "Student name is required.";
  if (!isFilled(input.studentId)) errors.studentId = "Student ID is required.";
  if (!equipment) errors.equipmentId = "Select an equipment item.";

  if (quantity === null) {
    errors.quantity = "Enter a quantity of 1 or more.";
  } else if (equipment && !equipment.hasStock(quantity)) {
    errors.quantity = "Insufficient stock. Only " + equipment.availableQuantity +
      " " + equipment.name + " available.";
  }
  return errors;
}

// Nothing is changed unless every field is valid.
function borrowEquipment(input) {
  const errors = validateBorrowing(input);
  if (Object.keys(errors).length > 0) return { success: false, errors };

  const equipment = findEquipment(input.equipmentId);
  const quantity = parseQuantity(input.quantity);
  const borrower = findOrCreateBorrower(input.studentId.trim(), input.studentName.trim());
  const transactionId = formatTransactionId(transactions.length + 1);
  const stockBefore = equipment.availableQuantity;

  equipment.decreaseStock(quantity);
  const transaction = new Transaction(transactionId, borrower, equipment, quantity);
  transactions.push(transaction);
  saveData();

  return { success: true, transaction, stockBefore };
}

// Refuses unknown and already returned transactions, whatever called it.
function returnTransaction(transactionId) {
  const transaction = findTransaction(transactionId);
  if (!transaction || transaction.isReturned()) return { success: false, transaction };

  const stockBefore = transaction.equipment.availableQuantity;
  transaction.markReturned();
  transaction.equipment.restoreStock(transaction.quantity);
  saveData();

  return { success: true, transaction, stockBefore };
}

/* ===== 4. Screen helpers ===== */

const byId = (id) => document.getElementById(id);

// textContent shows user input as plain text, never as HTML.
function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function createButton(label, className, onClick) {
  const button = createElement("button", className, label);
  button.type = "button";
  button.addEventListener("click", onClick);
  return button;
}

function createBadge(transaction) {
  const label = transaction.isReturned() ? "Returned" : "Borrowed";
  return createElement("span", "badge " + label.toLowerCase(), label);
}

function createStockBar(equipment) {
  const bar = createElement("div", "bar");
  const fill = createElement("div", "bar-fill");
  fill.style.width = (equipment.availableQuantity / equipment.totalQuantity) * 100 + "%";
  bar.append(fill);
  return bar;
}

// Fills a <dl> with [label, value] pairs. A value may be text or an element.
function fillList(list, rows) {
  list.replaceChildren();
  rows.forEach(([label, value]) => {
    const description = createElement("dd");
    description.append(value);
    list.append(createElement("dt", "", label), description);
  });
}

function formatDate(date) {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function showStorageNotice(message) {
  const notice = byId("storage-notice");
  notice.textContent = message;
  notice.hidden = message === "";
}

/* ===== 5. Navigation ===== */

// Shows one section and highlights its sidebar item.
function showView(viewName, navName = viewName) {
  document.querySelectorAll(".view").forEach((view) => {
    view.hidden = view.id !== "view-" + viewName;
  });
  document.querySelectorAll(".nav-item").forEach((item) => {
    item.classList.toggle("active", item.dataset.nav === navName);
  });
  window.scrollTo(0, 0);
}

function openSection(name) {
  const renderers = {
    dashboard: renderDashboard,
    equipment: renderEquipment,
    borrow: renderBorrowSummary,
    records: renderRecords,
  };
  renderers[name]();
  showView(name);
}

/* ===== 6. Dashboard and equipment ===== */

function renderDashboard() {
  const total = equipmentList.reduce((sum, item) => sum + item.totalQuantity, 0);
  const available = equipmentList.reduce((sum, item) => sum + item.availableQuantity, 0);

  byId("total-units").textContent = total;
  byId("available-units").textContent = available;
  byId("borrowed-units").textContent = total - available;

  renderUnreturnedList();
  renderStockLevels();
}

function renderUnreturnedList() {
  const list = byId("unreturned-list");
  const unreturned = transactions.filter((t) => !t.isReturned());
  list.replaceChildren();

  if (unreturned.length === 0) {
    list.append(createElement("p", "empty", "No unreturned equipment."));
    return;
  }

  unreturned.forEach((t) => {
    const row = createElement("div", "unreturned-item");
    const text = createElement("div");
    text.append(
      createElement("strong", "", t.borrower.studentName),
      createElement("small", "", t.equipment.name + " × " + t.quantity + " · " + t.transactionId));
    row.append(text, createBadge(t));
    list.append(row);
  });
}

function renderStockLevels() {
  const container = byId("stock-levels");
  container.replaceChildren();

  equipmentList.forEach((item) => {
    const row = createElement("div", "stock-row");
    const label = createElement("div", "stock-label");
    label.append(
      createElement("span", "", item.name),
      createElement("span", "", item.availableQuantity + " / " + item.totalQuantity));
    row.append(label, createStockBar(item));
    container.append(row);
  });
}

function renderEquipment() {
  const grid = byId("equipment-cards");
  grid.replaceChildren();

  equipmentList.forEach((item) => {
    const card = createElement("div", "card");
    card.append(
      createElement("span", "equipment-id", item.equipmentId),
      createElement("h2", "", item.name),
      createElement("p", "", item.availableQuantity + " of " + item.totalQuantity + " available"),
      createStockBar(item),
      createButton("Borrow", "button outline", () => openBorrowFor(item.equipmentId)));
    grid.append(card);
  });
}

/* ===== 7. Borrow form and receipt ===== */

// Maps each input value name to the id of its form field.
const FIELD_IDS = {
  studentName: "student-name",
  studentId: "student-id",
  equipmentId: "equipment-select",
  quantity: "quantity",
};

function readBorrowForm() {
  const input = {};
  for (const [key, id] of Object.entries(FIELD_IDS)) {
    input[key] = byId(id).value;
  }
  return input;
}

function fillEquipmentOptions() {
  const select = byId("equipment-select");
  const placeholder = createElement("option", "", "Select equipment");
  placeholder.value = "";
  select.replaceChildren(placeholder);

  equipmentList.forEach((item) => {
    const option = createElement("option", "", item.name + " (" + item.equipmentId + ")");
    option.value = item.equipmentId;
    select.append(option);
  });
}

function openBorrowFor(equipmentId) {
  byId("equipment-select").value = equipmentId;
  showFieldErrors({});
  openSection("borrow");
}

function renderBorrowSummary() {
  const input = readBorrowForm();
  const equipment = findEquipment(input.equipmentId);
  const quantity = parseQuantity(input.quantity);
  const rows = [["Selected item", equipment ? equipment.name : "None"]];

  if (equipment) rows.push(["Available now", equipment.availableQuantity]);

  if (equipment && quantity !== null && !equipment.hasStock(quantity)) {
    rows.push(["Requested", input.quantity.trim() + " (not allowed)"]);
  } else {
    const after = equipment && quantity !== null ? equipment.availableQuantity - quantity : "-";
    rows.push(["Stock after borrowing", after]);
  }
  fillList(byId("borrow-summary"), rows);
}

function showFieldErrors(errors) {
  for (const [key, id] of Object.entries(FIELD_IDS)) {
    byId(id).classList.toggle("invalid", key in errors);
    byId(id + "-error").textContent = errors[key] || "";
  }
}

function clearBorrowForm() {
  byId("borrow-form").reset();
  showFieldErrors({});
}

function handleBorrowSubmit(event) {
  event.preventDefault(); // stay on the page
  const result = borrowEquipment(readBorrowForm());

  if (!result.success) {
    showFieldErrors(result.errors);
    return;
  }
  clearBorrowForm();
  showReceipt(result.transaction, result.stockBefore);
}

function showReceipt(transaction, stockBefore) {
  showDetailPage({
    navName: "borrow",
    title: "Borrowing receipt",
    subtitle: "Transaction " + transaction.transactionId,
    banner: {
      type: "success",
      title: "Borrowing recorded",
      message: stockChangeMessage(transaction.equipment, stockBefore),
    },
    rows: [
      ...transactionRows(transaction),
      ["Date borrowed", formatDate(transaction.dateBorrowed)],
      ["Status", createBadge(transaction)],
    ],
    buttons: [
      createButton("Go to dashboard", "button outline", () => openSection("dashboard")),
      createButton("New borrowing", "button outline", () => openSection("borrow")),
      createButton("View records", "button", () => openRecords("ALL")),
    ],
  });
}

/* ===== 8. Records and returns ===== */

let currentFilter = "ALL";

function openRecords(filter) {
  currentFilter = filter;
  openSection("records");
}

function renderRecords() {
  const body = byId("records-body");
  const shown = transactions.filter((t) => currentFilter === "ALL" || t.status === currentFilter);

  body.replaceChildren(...shown.map(createRecordRow));
  byId("records-empty").hidden = shown.length > 0;

  document.querySelectorAll(".filter").forEach((button) => {
    button.classList.toggle("active", button.dataset.filter === currentFilter);
  });
}

function createRecordRow(t) {
  const row = createElement("tr");
  const values = [t.transactionId, t.borrower.studentName, t.borrower.studentId,
                  t.equipment.name, t.quantity];
  values.forEach((value) => row.append(createElement("td", "", value)));

  const action = t.isReturned()
    ? createButton("View", "button outline small", () => showTransactionDetails(t.transactionId))
    : createButton("Return item", "button small", () => showReturnConfirmation(t.transactionId));

  [createBadge(t), action].forEach((content) => {
    const cell = createElement("td");
    cell.append(content);
    row.append(cell);
  });
  return row;
}

function showReturnConfirmation(transactionId) {
  const transaction = findTransaction(transactionId);
  const equipment = transaction.equipment;
  const stockAfter = equipment.availableQuantity + transaction.quantity;

  showDetailPage({
    navName: "records",
    title: "Return item",
    subtitle: "Check the equipment before confirming the return",
    rows: [
      ...transactionRows(transaction),
      ["Current status", "Borrowed"],
      ["Available after return", equipment.availableQuantity + " → " + stockAfter],
    ],
    buttons: [
      createButton("Cancel", "button outline", () => openSection("records")),
      createButton("Confirm return", "button", () => confirmReturn(transactionId)),
    ],
  });
}

function confirmReturn(transactionId) {
  const result = returnTransaction(transactionId);

  if (!result.success) {
    showTransactionDetails(transactionId); // shows the rejection
    return;
  }
  showReturnSuccess(result.transaction, result.stockBefore);
}

function showReturnSuccess(transaction, stockBefore) {
  showDetailPage({
    navName: "records",
    title: "Return complete",
    subtitle: "Transaction " + transaction.transactionId,
    banner: {
      type: "success",
      title: "Return recorded",
      message: stockChangeMessage(transaction.equipment, stockBefore),
    },
    rows: [
      ...transactionRows(transaction),
      ["Date returned", formatDate(transaction.dateReturned)],
      ["Status", createBadge(transaction)],
    ],
    buttons: [
      createButton("Go to dashboard", "button outline", () => openSection("dashboard")),
      createButton("Back to records", "button", () => openSection("records")),
    ],
  });
}

// The "View" page of a returned transaction.
function showTransactionDetails(transactionId) {
  const transaction = findTransaction(transactionId);
  if (!transaction) {
    openSection("records");
    return;
  }

  const disabledReturn = createButton("Return item", "button", () => {});
  disabledReturn.disabled = true;

  showDetailPage({
    navName: "records",
    title: "Transaction details",
    subtitle: "Transaction " + transactionId,
    banner: {
      type: "error",
      title: "Duplicate return rejected",
      message: transactionId + " was already returned. Stock quantities were not changed.",
    },
    rows: [
      ...transactionRows(transaction),
      ["Date borrowed", formatDate(transaction.dateBorrowed)],
      ["Date returned", formatDate(transaction.dateReturned)],
      ["Current status", "Returned"],
    ],
    buttons: [
      createButton("Back to records", "button outline", () => openSection("records")),
      disabledReturn,
    ],
  });
}

/* ===== 9. Shared detail page ===== */

function transactionRows(t) {
  return [
    ["Transaction ID", t.transactionId],
    ["Student name", t.borrower.studentName],
    ["Student ID", t.borrower.studentId],
    ["Equipment", t.equipment.name + " (" + t.equipment.equipmentId + ")"],
    ["Quantity", t.quantity],
  ];
}

function stockChangeMessage(equipment, stockBefore) {
  return "The available " + equipment.name + " quantity changed from " +
    stockBefore + " to " + equipment.availableQuantity + ".";
}

function showDetailPage({ navName, title, subtitle, banner, rows, buttons }) {
  byId("detail-title").textContent = title;
  byId("detail-subtitle").textContent = subtitle;

  const bannerBox = byId("detail-banner");
  bannerBox.hidden = !banner;
  bannerBox.replaceChildren();
  if (banner) {
    bannerBox.className = "banner " + banner.type;
    bannerBox.append(createElement("strong", "", banner.title), banner.message);
  }

  fillList(byId("detail-list"), rows);
  byId("detail-actions").replaceChildren(...buttons);
  showView("detail", navName);
}

/* ===== 10. Start the app ===== */

function resetData() {
  if (!window.confirm("Delete all transactions and restore the starting stock?")) return;

  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    // loadData() below reports storage problems.
  }
  loadData();
  clearBorrowForm();
  currentFilter = "ALL";
  openSection("dashboard");
}

function setUpEvents() {
  document.querySelectorAll("[data-nav]").forEach((button) => {
    button.addEventListener("click", () => openSection(button.dataset.nav));
  });
  document.querySelectorAll(".filter").forEach((button) => {
    button.addEventListener("click", () => openRecords(button.dataset.filter));
  });
  byId("view-unreturned-button").addEventListener("click", () => openRecords("BORROWED"));

  byId("borrow-form").addEventListener("submit", handleBorrowSubmit);
  byId("borrow-form").addEventListener("input", (event) => {
    // Clear the message of the field being edited and refresh the summary.
    event.target.classList.remove("invalid");
    byId(event.target.id + "-error").textContent = "";
    renderBorrowSummary();
  });
  byId("cancel-borrow-button").addEventListener("click", () => {
    clearBorrowForm();
    openSection("dashboard");
  });
  byId("reset-button").addEventListener("click", resetData);

  // If the app is open in another tab and it saves, reload so this tab is not outdated.
  window.addEventListener("storage", () => {
    loadData();
    openSection("dashboard");
  });
}

loadData(); // first, because the dropdown is built from the equipment list
fillEquipmentOptions();
setUpEvents();
openSection("dashboard");

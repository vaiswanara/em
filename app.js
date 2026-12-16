const STORAGE_ENTRIES_KEY = "esamsara_mobile_entries_v1";
const STORAGE_MASTERS_KEY = "esamsara_mobile_masters_v1";
const STORAGE_PREFS_KEY = "esamsara_mobile_prefs_v1";
const STORAGE_LOGS_KEY = "esamsara_mobile_logs_v1";
const MAX_MOBILE_LOGS = 300;

const DEFAULT_MASTERS = {
  ledgers: [
    { id: 1, name: "Cash", group_name: "Cash-in-hand", nature: "Assets" },
    { id: 2, name: "BHIM-UPI", group_name: "Bank Accounts", nature: "Assets" },
    { id: 3, name: "SBI-BNG", group_name: "Bank Accounts", nature: "Assets" },
    { id: 4, name: "POSB", group_name: "Bank Accounts", nature: "Assets" },
    { id: 5, name: "Groceries", group_name: "Indirect Expenses", nature: "Expenses" },
    { id: 6, name: "TRAVEL(BUS/AUTO/TRAIN)", group_name: "Indirect Expenses", nature: "Expenses" },
    { id: 7, name: "MISC_EXP", group_name: "Indirect Expenses", nature: "Expenses" }
  ],
  accounts: [
    { id: 1, name: "Cash", group_name: "Cash-in-hand", nature: "Assets" },
    { id: 2, name: "BHIM-UPI", group_name: "Bank Accounts", nature: "Assets" },
    { id: 3, name: "SBI-BNG", group_name: "Bank Accounts", nature: "Assets" },
    { id: 4, name: "POSB", group_name: "Bank Accounts", nature: "Assets" }
  ],
  synced_at: null
};

let masters = loadMasters();
let entries = loadEntries();
let prefs = loadPrefs();
let mobileLogs = loadMobileLogs();
let currentType = "Payment";
let currentFilter = "pending";

function loadMobileLogs() {
  try {
    const raw = localStorage.getItem(STORAGE_LOGS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function addMobileLog(action, details) {
  mobileLogs.unshift({
    timestamp: new Date().toLocaleString("en-IN", {
      year: "numeric", month: "short", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true
    }),
    action,
    details
  });
  if (mobileLogs.length > MAX_MOBILE_LOGS) {
    mobileLogs = mobileLogs.slice(0, MAX_MOBILE_LOGS);
  }
  localStorage.setItem(STORAGE_LOGS_KEY, JSON.stringify(mobileLogs));
}

function formatMobileTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
}

function isCashOrBank(l) {
  const g = (l && l.group_name ? l.group_name : "").trim().toLowerCase();
  return g === "bank accounts" || g === "cash-in-hand";
}

function loadPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        theme: parsed.theme === "dark" ? "dark" : "light",
        lastAccount: parsed.lastAccount || "",
        showTimestamps: parsed.showTimestamps !== false
      };
    }
  } catch (e) {}
  return { theme: "light", lastAccount: "", showTimestamps: true };
}

function savePrefs() {
  localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(prefs));
}

function applyTheme() {
  const isDark = prefs.theme === "dark";
  document.body.classList.toggle("dark", isDark);
  const btn = document.getElementById("btn-toggle-theme");
  if (btn) btn.textContent = isDark ? "☀️" : "🌙";
}

function loadMasters() {
  try {
    const raw = localStorage.getItem(STORAGE_MASTERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.ledgers) && parsed.ledgers.length > 0) {
        const cashBank = parsed.ledgers.filter(isCashOrBank);
        return {
          ledgers: parsed.ledgers,
          accounts: cashBank.length > 0 ? cashBank : (parsed.accounts || []).filter(isCashOrBank),
          synced_at: parsed.synced_at || null
        };
      }
    }
  } catch (e) {}
  return structuredClone(DEFAULT_MASTERS);
}

function saveMasters() {
  localStorage.setItem(STORAGE_MASTERS_KEY, JSON.stringify(masters));
}

function loadEntries() {
  try {
    const raw = localStorage.getItem(STORAGE_ENTRIES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function saveEntries() {
  localStorage.setItem(STORAGE_ENTRIES_KEY, JSON.stringify(entries));
}

function htmlEsc(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function csvEsc(val) {
  const s = val === null || val === undefined ? "" : String(val);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function todayISO() {
  const d = new Date();
  const off = d.getTimezoneOffset();
  const local = new Date(d.getTime() - off * 60000);
  return local.toISOString().split("T")[0];
}

function switchMainTab(tab) {
  const isEntry = tab === "entry";
  document.getElementById("tab-btn-entry").classList.toggle("active", isEntry);
  document.getElementById("tab-btn-saved").classList.toggle("active", !isEntry);
  document.getElementById("tab-entry").classList.toggle("active", isEntry);
  document.getElementById("tab-saved").classList.toggle("active", !isEntry);
}

function renderMastersUI() {
  const cashBankAccounts = (masters.ledgers || []).filter(isCashOrBank);
  masters.accounts = cashBankAccounts.length > 0 ? cashBankAccounts : (masters.accounts || []).filter(isCashOrBank);

  const status = document.getElementById("masters-status");
  if (masters.synced_at) {
    status.textContent = `${masters.ledgers.length} Ledgers • ${masters.accounts.length} Cash/Bank`;
  } else {
    status.textContent = `Default (${masters.ledgers.length} Ledgers) — Tap Sync`;
  }

  const acctSelect = document.getElementById("entry-account");
  const prevVal = acctSelect.value || prefs.lastAccount;
  acctSelect.innerHTML = "";
  masters.accounts.forEach(a => {
    const opt = document.createElement("option");
    opt.value = a.name;
    opt.textContent = a.name;
    acctSelect.appendChild(opt);
  });

  if (prevVal && masters.accounts.some(a => a.name === prevVal)) {
    acctSelect.value = prevVal;
  } else if (prefs.lastAccount && masters.accounts.some(a => a.name === prefs.lastAccount)) {
    acctSelect.value = prefs.lastAccount;
  } else if (masters.accounts.length > 0) {
    const cashOpt = masters.accounts.find(a => a.name.toLowerCase() === "cash");
    acctSelect.value = cashOpt ? cashOpt.name : masters.accounts[0].name;
  }

  if (acctSelect.value) {
    prefs.lastAccount = acctSelect.value;
    savePrefs();
  }
}

function setEntryType(type) {
  currentType = type;
  document.querySelectorAll(".type-tab").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.type === type);
  });
  const lbl = document.getElementById("ledger-label");
  if (type === "Payment") lbl.textContent = "Particulars (Expense / Creditor / Party)";
  else if (type === "Receipt") lbl.textContent = "Particulars (Income / Debtor / Party)";
  else lbl.textContent = "Transfer To (Destination Cash / Bank)";
}

function ledgerPriorityScore(l, type) {
  const nat = (l.nature || "").toLowerCase();
  const grp = (l.group_name || "").toLowerCase();
  if (type === "Payment") {
    if (nat === "expenses") return 0;
    if (grp.includes("creditor") || grp.includes("liabilit") || grp.includes("loan")) return 1;
    if (grp.includes("debtor") || nat === "assets") return 2;
    return 3;
  }
  if (type === "Receipt") {
    if (nat === "income") return 0;
    if (grp.includes("debtor") || nat === "assets") return 1;
    if (grp.includes("creditor") || grp.includes("liabilit") || grp.includes("loan")) return 2;
    return 3;
  }
  return 0;
}

function getFilteredLedgers(type, selectedAccount, query) {
  const q = (query || "").trim().toLowerCase();
  let pool;

  if (type === "Contra") {
    pool = (masters.accounts || []).filter(a => a.name !== selectedAccount);
  } else {
    pool = (masters.ledgers || []).filter(l => !isCashOrBank(l));
    pool = [...pool].sort((a, b) => {
      const pa = ledgerPriorityScore(a, type);
      const pb = ledgerPriorityScore(b, type);
      if (pa !== pb) return pa - pb;
      return a.name.localeCompare(b.name);
    });
  }

  if (q) {
    pool = pool.filter(l =>
      l.name.toLowerCase().includes(q) ||
      (l.group_name || "").toLowerCase().includes(q) ||
      (l.nature || "").toLowerCase().includes(q)
    );
  }
  return pool;
}

function showLedgerDropdown(query) {
  const dd = document.getElementById("ledger-dropdown");
  const selectedAccount = document.getElementById("entry-account").value;
  const pool = getFilteredLedgers(currentType, selectedAccount, query);
  const top = pool.slice(0, 35);
  if (top.length === 0) {
    dd.style.display = "none";
    return;
  }
  dd.innerHTML = top.map(l => `
    <div class="autocomplete-item" data-name="${htmlEsc(l.name)}">
      <span>${htmlEsc(l.name)}</span>
      <span class="ac-group">${htmlEsc(l.group_name || "")}</span>
    </div>
  `).join("");
  dd.style.display = "block";
  dd.querySelectorAll(".autocomplete-item").forEach(item => {
    item.addEventListener("mousedown", (e) => {
      e.preventDefault();
      document.getElementById("entry-ledger").value = item.dataset.name;
      dd.style.display = "none";
    });
  });
}

function renderEntries() {
  const listEl = document.getElementById("entries-list");
  const filtered = currentFilter === "pending" ? entries.filter(e => !e.exported) : entries;
  const sorted = [...filtered].sort((a, b) => (b.date || "").localeCompare(a.date || "") || b.id - a.id);

  let paidTotal = 0;
  let rcvdTotal = 0;
  let pendingCount = 0;
  entries.forEach(e => {
    if (!e.exported) {
      pendingCount++;
      if (e.type === "Receipt") rcvdTotal += Number(e.amount || 0);
      else paidTotal += Number(e.amount || 0);
    }
  });

  document.getElementById("sum-paid").textContent = `₹ ${paidTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
  document.getElementById("sum-rcvd").textContent = `₹ ${rcvdTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
  document.getElementById("sum-pending").textContent = String(pendingCount);
  document.getElementById("tab-pending-badge").textContent = String(pendingCount);
  document.getElementById("btn-export-csv").textContent = `⬇ Download CSV (${pendingCount})`;

  if (sorted.length === 0) {
    listEl.innerHTML = `<div class="empty-state">${currentFilter === "pending" ? "No pending entries. Add an entry in the Entry tab!" : "No entries saved yet."}</div>`;
    return;
  }

  listEl.innerHTML = sorted.map(e => {
    const timeStr = prefs.showTimestamps ? formatMobileTime(e.createdAt || e.updatedAt) : "";
    return `
    <div class="entry-card ${e.exported ? "exported" : ""}">
      <div class="entry-left">
        <div class="entry-top">
          <span class="badge ${htmlEsc(e.type)}">${htmlEsc(e.type)}</span>
          <span class="entry-date">${htmlEsc(e.date)}${timeStr ? ` • 🕒 ${htmlEsc(timeStr)}` : ""}</span>
          ${e.exported ? '<span class="badge exp">Exported</span>' : ""}
        </div>
        <div class="entry-ledger">${htmlEsc(e.ledger)}</div>
        <div class="entry-meta">Mode: <strong>${htmlEsc(e.account)}</strong>${e.narration ? " • " + htmlEsc(e.narration) : ""}</div>
      </div>
      <div class="entry-right">
        <div class="entry-amt ${htmlEsc(e.type)}">₹ ${Number(e.amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</div>
        <div class="entry-btns">
          <button type="button" class="icon-btn" data-edit="${e.id}" title="Edit">✏</button>
          <button type="button" class="icon-btn" data-del="${e.id}" title="Delete">🗑</button>
        </div>
      </div>
    </div>
  `;
  }).join("");

  listEl.querySelectorAll("[data-edit]").forEach(btn => {
    btn.onclick = () => startEditEntry(Number(btn.dataset.edit));
  });
  listEl.querySelectorAll("[data-del]").forEach(btn => {
    btn.onclick = () => deleteEntry(Number(btn.dataset.del));
  });
}

function startEditEntry(id) {
  const item = entries.find(e => e.id === id);
  if (!item) return;
  document.getElementById("editing-id").value = String(item.id);
  setEntryType(item.type);
  document.getElementById("entry-date").value = item.date;
  document.getElementById("entry-account").value = item.account;
  document.getElementById("entry-ledger").value = item.ledger;
  document.getElementById("entry-amount").value = item.amount;
  document.getElementById("entry-narration").value = item.narration || "";
  document.getElementById("btn-save-entry").textContent = "✓ Update Entry";
  document.getElementById("btn-cancel-edit").style.display = "inline-block";
  switchMainTab("entry");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function resetForm() {
  document.getElementById("editing-id").value = "";
  document.getElementById("entry-ledger").value = "";
  document.getElementById("entry-amount").value = "";
  document.getElementById("entry-narration").value = "";
  document.getElementById("btn-save-entry").textContent = "➕ Save Entry";
  document.getElementById("btn-cancel-edit").style.display = "none";
  if (prefs.lastAccount && masters.accounts.some(a => a.name === prefs.lastAccount)) {
    document.getElementById("entry-account").value = prefs.lastAccount;
  }
}

function deleteEntry(id) {
  const target = entries.find(e => e.id === id);
  if (!confirm("Delete this entry?")) return;
  entries = entries.filter(e => e.id !== id);
  saveEntries();
  if (target) addMobileLog("ENTRY_DELETED", `${target.type}: ${target.ledger} ₹${target.amount} (${target.account})`);
  renderEntries();
}

function buildCSVContent(items) {
  const rows = [["Date", "Type", "Ledger", "Debit", "Credit", "Account", "Narration"]];
  const sorted = [...items].sort((a, b) => (a.date || "").localeCompare(b.date || "") || a.id - b.id);
  sorted.forEach(e => {
    const amt = Number(e.amount || 0).toFixed(2);
    const dr = e.type === "Receipt" ? "" : amt;
    const cr = e.type === "Receipt" ? amt : "";
    rows.push([e.date, e.type, e.ledger, dr, cr, e.account, e.narration || ""]);
  });
  return "\uFEFF" + rows.map(r => r.map(csvEsc).join(",")).join("\r\n");
}

function exportPendingCSV() {
  const pending = entries.filter(e => !e.exported);
  if (pending.length === 0) {
    alert("No pending entries to export!");
    return;
  }
  const csv = buildCSVContent(pending);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const filename = `eSamsara_Mobile_${todayISO()}.csv`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  addMobileLog("CSV_EXPORTED", `Downloaded ${pending.length} entries to ${filename}`);

  setTimeout(() => {
    if (confirm(`Downloaded ${pending.length} entries to ${filename}.\n\nMark these ${pending.length} entries as Exported so they won't be exported again?`)) {
      const exportedIds = new Set(pending.map(p => p.id));
      entries = entries.map(e => exportedIds.has(e.id) ? { ...e, exported: true } : e);
      saveEntries();
      renderEntries();
    }
  }, 400);
}

function init() {
  applyTheme();
  document.getElementById("entry-date").value = todayISO();
  renderMastersUI();
  renderEntries();

  const mobileTsCb = document.getElementById("mobile-show-ts");
  if (mobileTsCb) {
    mobileTsCb.checked = prefs.showTimestamps !== false;
    mobileTsCb.onchange = () => {
      prefs.showTimestamps = mobileTsCb.checked;
      savePrefs();
      renderEntries();
    };
  }

  document.getElementById("btn-toggle-theme").onclick = () => {
    prefs.theme = prefs.theme === "dark" ? "light" : "dark";
    savePrefs();
    applyTheme();
  };

  document.querySelectorAll(".main-tab").forEach(btn => {
    btn.onclick = () => switchMainTab(btn.dataset.tab);
  });

  document.querySelectorAll(".type-tab").forEach(btn => {
    btn.onclick = () => setEntryType(btn.dataset.type);
  });

  document.getElementById("entry-account").addEventListener("change", (e) => {
    prefs.lastAccount = e.target.value;
    savePrefs();
  });

  const ledgerInput = document.getElementById("entry-ledger");
  ledgerInput.addEventListener("focus", () => showLedgerDropdown(ledgerInput.value));
  ledgerInput.addEventListener("input", () => showLedgerDropdown(ledgerInput.value));
  ledgerInput.addEventListener("blur", () => {
    setTimeout(() => { document.getElementById("ledger-dropdown").style.display = "none"; }, 150);
  });

  document.getElementById("entry-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const editId = Number(document.getElementById("editing-id").value || 0);
    const date = document.getElementById("entry-date").value;
    const account = document.getElementById("entry-account").value;
    const ledger = document.getElementById("entry-ledger").value.trim();
    const amount = parseFloat(document.getElementById("entry-amount").value);
    const narration = document.getElementById("entry-narration").value.trim();

    if (!date || !account || !ledger || !(amount > 0)) {
      alert("Please fill Date, Account, Ledger, and valid Amount.");
      return;
    }

    prefs.lastAccount = account;
    savePrefs();

    if (editId) {
      entries = entries.map(item => item.id === editId
        ? { ...item, date, type: currentType, account, ledger, amount, narration, exported: false, updatedAt: new Date().toISOString() }
        : item
      );
      addMobileLog("ENTRY_UPDATED", `${currentType}: ${ledger} ₹${amount.toFixed(2)} (${account})`);
    } else {
      entries.push({
        id: Date.now(),
        date,
        type: currentType,
        account,
        ledger,
        amount,
        narration,
        exported: false,
        createdAt: new Date().toISOString()
      });
      addMobileLog("ENTRY_SAVED", `${currentType}: ${ledger} ₹${amount.toFixed(2)} (${account})`);
    }
    saveEntries();
    resetForm();
    renderEntries();

    const saveBtn = document.getElementById("btn-save-entry");
    saveBtn.textContent = "✓ Saved!";
    setTimeout(() => {
      if (!document.getElementById("editing-id").value) {
        saveBtn.textContent = "➕ Save Entry";
      }
    }, 900);
  });

  document.getElementById("btn-cancel-edit").onclick = resetForm;
  document.getElementById("btn-export-csv").onclick = exportPendingCSV;

  document.getElementById("btn-clear-exported").onclick = () => {
    const expCount = entries.filter(e => e.exported).length;
    if (expCount === 0) {
      alert("No exported entries to clear.");
      return;
    }
    if (confirm(`Remove ${expCount} already-exported entries from this phone?`)) {
      entries = entries.filter(e => !e.exported);
      saveEntries();
      addMobileLog("EXPORTED_CLEARED", `Cleared ${expCount} exported entries`);
      renderEntries();
    }
  };

  document.querySelectorAll(".pill").forEach(pill => {
    pill.onclick = () => {
      currentFilter = pill.dataset.filter;
      document.querySelectorAll(".pill").forEach(p => p.classList.toggle("active", p === pill));
      renderEntries();
    };
  });

  const syncModal = document.getElementById("sync-modal");
  const mastersFileInput = document.getElementById("masters-file-input");

  document.getElementById("btn-open-sync").onclick = () => { syncModal.style.display = "flex"; };
  document.getElementById("btn-close-sync").onclick = () => { syncModal.style.display = "none"; };
  document.getElementById("btn-choose-masters").onclick = () => mastersFileInput.click();

  mastersFileInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        if (!Array.isArray(parsed.ledgers) || parsed.ledgers.length === 0) {
          throw new Error("Invalid esamsara_masters.json file");
        }
        const cashBank = parsed.ledgers.filter(isCashOrBank);
        masters = {
          ledgers: parsed.ledgers,
          accounts: cashBank.length > 0 ? cashBank : (parsed.accounts || []).filter(isCashOrBank),
          synced_at: new Date().toISOString()
        };
        saveMasters();
        renderMastersUI();
        syncModal.style.display = "none";
        addMobileLog("MASTERS_SYNCED", `Synced ${masters.ledgers.length} ledgers & ${masters.accounts.length} Cash/Bank accounts`);
        alert(`✓ Synced ${masters.ledgers.length} Ledgers and ${masters.accounts.length} Cash/Bank Accounts!`);
      } catch (err) {
        alert(`Sync failed: ${err.message}`);
      }
      mastersFileInput.value = "";
    };
    reader.readAsText(file, "UTF-8");
  });

  document.getElementById("btn-add-quick-ledger").onclick = () => {
    const name = document.getElementById("quick-ledger-name").value.trim();
    const group = document.getElementById("quick-ledger-group").value;
    if (!name) return;
    if (!masters.ledgers.some(l => l.name.toLowerCase() === name.toLowerCase())) {
      const nature = group.includes("Income") ? "Income" : group.includes("Expense") ? "Expenses" : group.includes("Creditor") ? "Liabilities" : "Assets";
      const item = { id: Date.now(), name, group_name: group, nature };
      masters.ledgers.push(item);
      if (isCashOrBank(item)) {
        masters.accounts.push(item);
      }
      saveMasters();
      renderMastersUI();
    }
    document.getElementById("quick-ledger-name").value = "";
    alert(`Added "${name}"!`);
  };

  const logsModal = document.getElementById("logs-modal");
  function renderMobileLogs() {
    const box = document.getElementById("mobile-logs-list");
    if (!box) return;
    if (mobileLogs.length === 0) {
      box.innerHTML = `<div style="text-align: center; padding: 18px; color: var(--muted);">No logs yet.</div>`;
      return;
    }
    box.innerHTML = mobileLogs.map(l => `
      <div style="padding: 8px 4px; border-bottom: 1px solid var(--border);">
        <div style="display: flex; justify-content: space-between; gap: 6px;">
          <strong style="color: var(--primary); font-size: 12px;">${htmlEsc(l.action)}</strong>
          <span style="color: var(--muted); font-size: 11px;">${htmlEsc(l.timestamp)}</span>
        </div>
        <div style="margin-top: 2px;">${htmlEsc(l.details)}</div>
      </div>
    `).join("");
  }

  document.getElementById("btn-open-logs").onclick = () => {
    renderMobileLogs();
    logsModal.style.display = "flex";
  };
  document.getElementById("btn-close-logs").onclick = () => { logsModal.style.display = "none"; };
  document.getElementById("btn-mobile-logs-export").onclick = () => {
    const json = JSON.stringify(mobileLogs, null, 2);
    const blob = new Blob([json], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `esamsara_mobile_logs_${todayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  document.getElementById("btn-mobile-logs-clear").onclick = () => {
    if (!confirm("Clear mobile activity logs?")) return;
    mobileLogs = [];
    localStorage.setItem(STORAGE_LOGS_KEY, JSON.stringify(mobileLogs));
    renderMobileLogs();
  };

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}

document.addEventListener("DOMContentLoaded", init);

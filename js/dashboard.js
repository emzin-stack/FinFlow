/**
 * FinFlow Interactive Dashboard Logic (Full Fintech Feature Set)
 * - Strict auth/plan gating via localStorage (NO quick-switch buttons)
 * - Time-range filter, Gridlined Bar Chart, SVG Donut Chart, Basic Analytics
 * - Full CRUD Transactions (Add/Edit/Delete/Duplicate recurring) + Advanced filters
 * - Wallets Transfer + Income Stability sparklines (Partner)
 * - Budgets & Goals CRUD + Custom deposit + Completion forecast (Partner)
 * - Cash Flow Forecast (30/60/90 days) + Editable Safety Floor + What-if (Partner)
 * - Freelancer Studio: Clients, Projects, Invoices + Preview/Print Modal (Partner)
 */
(function () {
  'use strict';

  const Auth = window.FinFlowAuth;
  if (!Auth) return;

  let currentUser = Auth.getCurrentUser();
  if (!currentUser) {
    window.location.href = 'login.html';
    return;
  }

  let userData = Auth.getUserData(currentUser.email);
  const urlParams = new URLSearchParams(window.location.search);
  const validTabs = ['overview', 'transactions', 'wallets', 'budgets', 'forecast', 'freelancer', 'profile'];
  const requestedTab = urlParams.get('tab');
  let activeTab = validTabs.includes(requestedTab) ? requestedTab : 'overview';
  let overviewYear = 2026;
  let overviewMode = 'month'; // 'month' | 'year'
  let overviewMonth = 12; // 1..12
  let barChartHalf = 'h2'; // 'h1' (T1–T6) | 'h2' (T7–T12), synced with top filter
  let forecastDays = 30; // 30 | 60 | 90

  // Transactions view filters
  let txFilter = 'all';
  let txCategoryFilter = 'all';
  let txWalletFilter = 'all';
  let txMonthFilter = 'all';
  let txSort = 'date_desc';
  let txSearch = '';

  // What-if simulator interactive state
  const whatIfState = {
    incomeDeltaPct: -20,
    expenseCutPct: 10,
    shockCost: 0
  };

  const BASE_EXPENSE_CATEGORIES = [
    'Ăn uống',
    'Nhà ở & Hóa đơn',
    'Di chuyển',
    'Công cụ & Phần mềm',
    'Giải trí & Du lịch',
    'Mua sắm'
  ];

  const BASE_WALLET_TYPES = ['Ngân hàng', 'Ví điện tử', 'Tiền mặt'];

  const DONUT_COLORS = ['#8B5CF6', '#F59E0B', '#0EA5E9', '#F43F5E', '#10B981', '#F97316', '#06B6D4', '#EAB308', '#EC4899'];

  const DASH_ICONS = {
    wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5.5" width="19" height="13" rx="2.5"/><path d="M16 12h5.5"/><circle cx="16.5" cy="12" r="1" fill="currentColor"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7M9 7h8v8"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7l10 10M17 9v8H9"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6-5.6-1.9 5.6-1.9L12 3z"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19h16M7 16v-5M12 16V7M17 16v-8"/></svg>',
    pie: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12A9 9 0 1 1 12 3v9h9z"/><path d="M21 12a9 9 0 0 0-9-9v9h9z"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7.5 3.2v5.4c0 4.6-3.1 7.9-7.5 9.4-4.4-1.5-7.5-4.8-7.5-9.4V6.2L12 3z"/><path d="M9 12l2 2 4-4"/></svg>',
    swap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10l5-5 5 5M17 14l-5 5-5-5"/></svg>',
    pulse: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l2.5-6 4 12 2.5-6H21"/></svg>',
    budget: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7 10h10M7 14h6"/></svg>',
    target: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>',
    trend: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg>',
    sliders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="#0B112B"/><circle cx="15" cy="12" r="2" fill="#0B112B"/><circle cx="11" cy="17" r="2" fill="#0B112B"/></svg>',
    invoice: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>',
    briefcase: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 19a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 19a5 5 0 0 1 5-4.5"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/></svg>'
  };

  function secTitle(title, sub, accent = 'blue', iconKey = 'chart') {
    const mod = accent === 'blue' ? '' : ` dash-title-group--${accent}`;
    const subHTML = sub ? `<p class="dash-panel-sub">${sub}</p>` : '';
    return `
      <div class="dash-title-group${mod}">
        <span class="dash-sec-icon dash-sec-icon--${accent}" aria-hidden="true">${DASH_ICONS[iconKey] || DASH_ICONS.chart}</span>
        <div>
          <h2 class="dash-panel-title">${title}</h2>
          ${subHTML}
        </div>
      </div>
    `;
  }

  function emptyStateHTML({ iconKey = 'spark', title, desc, actionsHTML = '', compact = false }) {
    return `
      <div class="dash-empty-state${compact ? ' dash-empty-state--compact' : ''}">
        <span class="dash-empty-icon" aria-hidden="true">${DASH_ICONS[iconKey] || DASH_ICONS.spark}</span>
        <div class="dash-empty-title">${title}</div>
        ${desc ? `<p class="dash-empty-desc">${desc}</p>` : ''}
        ${actionsHTML ? `<div class="dash-empty-actions">${actionsHTML}</div>` : ''}
      </div>
    `;
  }

  function getWalletBadgeClass(type) {
    const t = String(type || '').toLowerCase();
    if (t.includes('ví điện tử') || t.includes('momo') || t.includes('zalo')) return 'badge--ewallet';
    if (t.includes('tiền mặt')) return 'badge--cash';
    return 'badge--stable';
  }

  const FREE_LIMITS = {
    wallets: 2,
    incomeSources: 2,
    budgets: 2
  };

  // DOM References
  const viewContainer = document.getElementById('dashViewContainer');
  const dashSidebar = document.getElementById('dashSidebar');
  const dashBackdrop = document.getElementById('dashBackdrop');
  const toastEl = document.getElementById('dashToast');
  const txModal = document.getElementById('txModal');
  const txForm = document.getElementById('txForm');
  const txEditIdInput = document.getElementById('txEditId');
  const txModalTitle = document.getElementById('txModalTitle');
  const txTypeSelect = document.getElementById('txType');
  const txCategorySelect = document.getElementById('txCategory');
  const txCustomCategoryWrap = document.getElementById('txCustomCategoryWrap');
  const txCustomCategoryInput = document.getElementById('txCustomCategoryInput');
  const txCustomCategoryError = document.getElementById('txCustomCategoryError');
  const txCustomCategoryChipsWrap = document.getElementById('txCustomCategoryChipsWrap');
  const txCustomCategoryChips = document.getElementById('txCustomCategoryChips');
  const txWalletSelect = document.getElementById('txWallet');
  const invoiceModal = document.getElementById('invoiceModal');
  const invoicePreviewBody = document.getElementById('invoicePreviewBody');
  const crudModal = document.getElementById('crudModal');
  const crudModalTitle = document.getElementById('crudModalTitle');
  const crudModalBody = document.getElementById('crudModalBody');

  function openCrudModal({ title, fields, submitLabel = 'Lưu thay đổi', onSubmit }) {
    if (!crudModal || !crudModalTitle || !crudModalBody) return;
    crudModalTitle.textContent = title;
    const fieldsHTML = fields
      .map((f) => {
        const reqAttr = f.required !== false ? 'required' : '';
        if (f.type === 'select') {
          return `
            <div class="form-group">
              <label class="form-label" for="crudField_${f.name}">${esc(f.label)}</label>
              <select id="crudField_${f.name}" name="${f.name}" class="form-input-dark" ${reqAttr}>
                ${(f.options || [])
                  .map((opt) => {
                    const val = typeof opt === 'object' ? opt.value : opt;
                    const lbl = typeof opt === 'object' ? opt.label : opt;
                    return `<option value="${esc(val)}" ${String(val) === String(f.value) ? 'selected' : ''}>${esc(lbl)}</option>`;
                  })
                  .join('')}
              </select>
            </div>
          `;
        }
        if (f.type === 'money') {
          const phAttr = f.placeholder ? `placeholder="${esc(f.placeholder)}"` : 'placeholder="0"';
          return `
            <div class="form-group">
              <label class="form-label" for="crudField_${f.name}">${esc(f.label)}</label>
              <input type="text" id="crudField_${f.name}" name="${f.name}" class="form-input-dark"
                inputmode="numeric" data-money-input autocomplete="off"
                value="${esc(Auth.formatMoneyInputValue(f.value ?? ''))}" ${phAttr} ${reqAttr} />
            </div>
          `;
        }
        const minAttr = f.min !== undefined ? `min="${f.min}"` : '';
        const stepAttr = f.step !== undefined ? `step="${f.step}"` : '';
        const phAttr = f.placeholder ? `placeholder="${esc(f.placeholder)}"` : '';
        return `
          <div class="form-group">
            <label class="form-label" for="crudField_${f.name}">${esc(f.label)}</label>
            <input type="${f.type || 'text'}" id="crudField_${f.name}" name="${f.name}" class="form-input-dark"
              value="${esc(f.value ?? '')}" ${minAttr} ${stepAttr} ${phAttr} ${reqAttr} />
          </div>
        `;
      })
      .join('');

    crudModalBody.innerHTML = `
      <form id="crudModalForm">
        ${fieldsHTML}
        <div style="display:flex; gap:0.75rem; justify-content:flex-end; margin-top:1.25rem;">
          <button type="button" class="btn btn-outline btn-sm" id="crudCancelBtn">Hủy</button>
          <button type="submit" class="btn btn-primary btn-sm">${esc(submitLabel)}</button>
        </div>
      </form>
    `;
    Auth.bindAllMoneyInputs(crudModalBody);
    crudModal.classList.add('is-open');
    document.getElementById('crudCancelBtn').addEventListener('click', () => closeModal('crudModal'));
    document.getElementById('crudModalForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const values = {};
      for (const f of fields) {
        const el = document.getElementById(`crudField_${f.name}`);
        if (f.type === 'money') {
          const parsed = Auth.parseMoneyInput(el.value);
          if (f.min !== undefined && parsed < f.min) {
            showToast(`${f.label} cần tối thiểu ${formatVND(f.min)}.`);
            el.focus();
            return;
          }
          values[f.name] = parsed;
        } else {
          values[f.name] = f.type === 'number' ? Number(el.value) : el.value.trim();
        }
      }
      if (onSubmit(values) !== false) {
        closeModal('crudModal');
      }
    });
  }

  function openConfirmModal({ title = 'Xác nhận xóa', message, confirmLabel = 'Xóa ngay', onConfirm }) {
    if (!crudModal || !crudModalTitle || !crudModalBody) return;
    crudModalTitle.textContent = title;
    crudModalBody.innerHTML = `
      <p style="font-size:0.9rem; color:var(--ink-body); line-height:1.6; margin-bottom:1.35rem;">${message}</p>
      <div style="display:flex; gap:0.75rem; justify-content:flex-end;">
        <button type="button" class="btn btn-outline btn-sm" id="confirmCancelBtn">Hủy</button>
        <button type="button" class="btn btn-sm" id="confirmOkBtn" style="background:linear-gradient(135deg,#E11D48,#F43F5E); color:#FFFFFF; border:none;">${esc(confirmLabel)}</button>
      </div>
    `;
    crudModal.classList.add('is-open');
    document.getElementById('confirmCancelBtn').addEventListener('click', () => closeModal('crudModal'));
    document.getElementById('confirmOkBtn').addEventListener('click', () => {
      closeModal('crudModal');
      onConfirm();
    });
  }

  function uniqueCaseInsensitive(list) {
    const seen = new Set();
    const out = [];
    list.forEach((item) => {
      const clean = String(item || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(clean);
      }
    });
    return out;
  }

  function getCustomCats() {
    return Auth.getCustomCategories(currentUser.email);
  }

  function getExpenseCategories() {
    const custom = getCustomCats().expense;
    return [...uniqueCaseInsensitive([...BASE_EXPENSE_CATEGORIES, ...custom]), 'Khác'];
  }

  function getIncomeCategories() {
    const base = userData.incomeSources.map((s) => s.name);
    const custom = getCustomCats().income;
    return [...uniqueCaseInsensitive([...base, ...custom]), 'Thu nhập khác'];
  }

  function getWalletTypes() {
    const custom = getCustomCats().walletTypes;
    return [...uniqueCaseInsensitive([...BASE_WALLET_TYPES, ...custom]), 'Khác'];
  }

  function getCategoryColor(catName, fallbackIdx) {
    const knownIdx = BASE_EXPENSE_CATEGORIES.findIndex(
      (c) => c.toLowerCase() === String(catName || '').toLowerCase()
    );
    if (knownIdx !== -1) return DONUT_COLORS[knownIdx % DONUT_COLORS.length];
    let hash = 0;
    const str = String(catName || '');
    for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    return DONUT_COLORS[(hash + (fallbackIdx || 0)) % DONUT_COLORS.length];
  }

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 3600);
  }

  function isPremium() {
    return currentUser.plan === 'premium';
  }

  function persist() {
    Auth.saveUserData(currentUser.email, userData);
  }

  function formatVND(val) {
    return Auth.formatVND(val);
  }

  function formatShortTr(val) {
    const abs = Math.abs(val);
    if (abs >= 1000000) return (val / 1000000).toFixed(abs >= 10000000 ? 0 : 1).replace(/\.0$/, '') + 'tr';
    if (abs >= 1000) return Math.round(val / 1000) + 'k';
    return String(Math.round(val));
  }

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getMonthFromTx(tx) {
    return (tx.date || '').slice(0, 7); // YYYY-MM
  }

  function fmtPct(v) {
    const num = Number(v) || 0;
    return Number.isInteger(num) ? String(num) : num.toFixed(1);
  }

  function getAvailableYears() {
    const years = new Set();
    const byYear = userData.monthlyHistoryByYear || {};
    Object.keys(byYear).forEach((y) => {
      const yr = parseInt(y, 10);
      const arr = byYear[y];
      if (yr && Array.isArray(arr) && arr.some((h) => Number(h.income) > 0 || Number(h.expense) > 0)) {
        years.add(yr);
      }
    });
    userData.transactions.forEach((t) => {
      const yr = parseInt((t.date || '').slice(0, 4), 10);
      if (yr) years.add(yr);
    });
    if (years.size === 0) years.add(2026);
    return Array.from(years).sort((a, b) => b - a);
  }

  function getYearHistory(year) {
    const byYear = userData.monthlyHistoryByYear || {};
    const base =
      Array.isArray(byYear[year]) && byYear[year].length === 12
        ? byYear[year]
        : year === 2026 && Array.isArray(userData.monthlyHistory) && userData.monthlyHistory.length === 12
        ? userData.monthlyHistory
        : Array.from({ length: 12 }, (_, idx) => ({ month: `T${idx + 1}`, income: 0, expense: 0 }));

    return base.map((item, idx) => {
      const ym = `${year}-${String(idx + 1).padStart(2, '0')}`;
      const mTx = userData.transactions.filter((t) => getMonthFromTx(t) === ym);
      if (mTx.length > 0) {
        const income = mTx.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0);
        const expense = mTx.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0);
        return { ...item, income, expense };
      }
      return { ...item };
    });
  }

  function getPeriodLabel() {
    return overviewMode === 'year' ? `Cả năm ${overviewYear}` : `Tháng ${overviewMonth}/${overviewYear}`;
  }

  function computeDecTotals() {
    const decTx = userData.transactions.filter((t) => getMonthFromTx(t) === '2026-12');
    const income = decTx.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0);
    const expense = decTx.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0);
    return { income, expense, tx: decTx };
  }

  function distributeByTemplate(totalAmount, templateMap, seed) {
    const entries = Object.entries(templateMap).filter(([, v]) => v > 0);
    if (totalAmount <= 0 || entries.length === 0) return {};
    const weighted = entries.map(([k, v], i) => {
      const jitter = 0.88 + (((seed * 7 + i * 13) % 25) / 100);
      return [k, v * jitter];
    });
    const sumW = weighted.reduce((s, [, w]) => s + w, 0) || 1;
    const result = {};
    let allocated = 0;
    weighted.forEach(([k, w], idx) => {
      const val =
        idx === weighted.length - 1
          ? Math.max(0, totalAmount - allocated)
          : Math.round((totalAmount * (w / sumW)) / 10000) * 10000;
      allocated += val;
      if (val > 0) result[k] = val;
    });
    return result;
  }

  function computeMetrics() {
    const availYears = getAvailableYears();
    if (!availYears.includes(overviewYear)) overviewYear = availYears[0];

    const totalBalance = userData.wallets.reduce((sum, w) => sum + Number(w.balance || 0), 0);
    const history = getYearHistory(overviewYear);
    const dec = computeDecTotals();
    const h2026 = getYearHistory(2026);
    const prevMonth = h2026[10] || { income: dec.income, expense: dec.expense };

    const periodSlice =
      overviewMode === 'year'
        ? history
        : [history[Math.max(0, Math.min(11, overviewMonth - 1))] || { month: `T${overviewMonth}`, income: 0, expense: 0 }];

    const periodIncome = periodSlice.reduce((s, h) => s + Number(h.income || 0), 0);
    const periodExpense = periodSlice.reduce((s, h) => s + Number(h.expense || 0), 0);
    const netFlow = periodIncome - periodExpense;
    const savingsRate = periodIncome > 0 ? Math.max(0, Math.round((netFlow / periodIncome) * 100)) : 0;

    // Baseline templates from actual recorded transactions / income sources
    const baseExpTemplate = {};
    userData.transactions
      .filter((t) => t.type === 'expense')
      .forEach((t) => {
        baseExpTemplate[t.category] = (baseExpTemplate[t.category] || 0) + Number(t.amount || 0);
      });
    const baseIncTemplate = {};
    userData.incomeSources.forEach((src) => {
      baseIncTemplate[src.name] = Number(src.monthlyAvg || 0);
    });
    if (Object.keys(baseIncTemplate).length === 0) {
      userData.transactions
        .filter((t) => t.type === 'income')
        .forEach((t) => {
          baseIncTemplate[t.category] = (baseIncTemplate[t.category] || 0) + Number(t.amount || 0);
        });
    }

    // Expense & income breakdown matching selected year / month
    let txPool = [];
    if (overviewMode === 'month') {
      const ymKey = `${overviewYear}-${String(overviewMonth).padStart(2, '0')}`;
      txPool = userData.transactions.filter((t) => getMonthFromTx(t) === ymKey);
    } else {
      txPool = userData.transactions.filter((t) => (t.date || '').startsWith(`${overviewYear}-`));
    }

    let expenseByCat = {};
    let incByCat = {};
    if (overviewMode === 'month' && txPool.length > 0) {
      txPool.forEach((t) => {
        if (t.type === 'expense') expenseByCat[t.category] = (expenseByCat[t.category] || 0) + Number(t.amount || 0);
        else incByCat[t.category] = (incByCat[t.category] || 0) + Number(t.amount || 0);
      });
    } else {
      const seed = overviewYear * 13 + (overviewMode === 'year' ? 99 : overviewMonth);
      expenseByCat = distributeByTemplate(periodExpense, baseExpTemplate, seed);
      if (overviewMode === 'month' && overviewYear === 2026 && overviewMonth >= 7 && overviewMonth <= 12) {
        const sIdx = overviewMonth - 7;
        userData.incomeSources.forEach((src) => {
          const amt = Number((src.monthlyBreakdown && src.monthlyBreakdown[sIdx]) || 0);
          if (amt > 0) incByCat[src.name] = amt;
        });
      }
      if (Object.keys(incByCat).length === 0) {
        incByCat = distributeByTemplate(periodIncome, baseIncTemplate, seed + 5);
      }
    }

    // December category spending specifically for Budgets tab
    const decExpenseByCat = {};
    dec.tx
      .filter((t) => t.type === 'expense')
      .forEach((t) => {
        decExpenseByCat[t.category] = (decExpenseByCat[t.category] || 0) + Number(t.amount || 0);
      });

    // Dynamic comparison against previous period (month-over-month or year-over-year)
    let compareLabel = '';
    let prevPeriodIncome = null;
    let prevPeriodExpense = null;
    if (overviewMode === 'month') {
      if (overviewMonth > 1) {
        const prevItem = history[overviewMonth - 2];
        prevPeriodIncome = Number(prevItem?.income || 0);
        prevPeriodExpense = Number(prevItem?.expense || 0);
        compareLabel = `Tháng ${overviewMonth - 1}/${overviewYear}`;
      } else if (availYears.includes(overviewYear - 1)) {
        const prevYrHist = getYearHistory(overviewYear - 1);
        const prevItem = prevYrHist[11];
        prevPeriodIncome = Number(prevItem?.income || 0);
        prevPeriodExpense = Number(prevItem?.expense || 0);
        compareLabel = `Tháng 12/${overviewYear - 1}`;
      }
    } else if (availYears.includes(overviewYear - 1)) {
      const prevYrHist = getYearHistory(overviewYear - 1);
      prevPeriodIncome = prevYrHist.reduce((s, h) => s + Number(h.income || 0), 0);
      prevPeriodExpense = prevYrHist.reduce((s, h) => s + Number(h.expense || 0), 0);
      compareLabel = `năm ${overviewYear - 1}`;
    }

    const incDeltaPct =
      prevPeriodIncome && prevPeriodIncome > 0
        ? Math.round(((periodIncome - prevPeriodIncome) / prevPeriodIncome) * 100)
        : null;
    const expDeltaPct =
      prevPeriodExpense && prevPeriodExpense > 0
        ? Math.round(((periodExpense - prevPeriodExpense) / prevPeriodExpense) * 100)
        : null;

    // Income stability metrics (from live declared income sources)
    const hasFinancialActivity =
      userData.wallets.length > 0 ||
      userData.transactions.length > 0 ||
      userData.incomeSources.length > 0;
    const totalAvgIncome = userData.incomeSources.reduce((s, i) => s + Number(i.monthlyAvg || 0), 0);
    const stableAvg = userData.incomeSources
      .filter((i) => i.type === 'stable')
      .reduce((s, i) => s + Number(i.monthlyAvg || 0), 0);
    const stableSharePct = totalAvgIncome > 0 ? Math.round((stableAvg / totalAvgIncome) * 100) : 0;
    const variableSharePct = totalAvgIncome > 0 ? 100 - stableSharePct : 0;

    // Financial Health Score (0–100) dynamically synced with selected period + live portfolio
    const savingsPoints = Math.min(35, Math.round(savingsRate * 0.78));
    const stabilityPoints = Math.round(stableSharePct * 0.25);
    const monthlyPeriodExpense = overviewMode === 'year' ? periodExpense / 12 : periodExpense;
    const bufferMonths = monthlyPeriodExpense > 0 ? totalBalance / monthlyPeriodExpense : totalBalance > 0 ? 3 : 0;
    const bufferPoints = Math.min(25, Math.round(bufferMonths * 7.5));
    const budgetScale = overviewMode === 'year' ? 12 : 1;
    const overBudgets = userData.budgets
      .map((b) => ({
        category: b.category,
        spent: expenseByCat[b.category] || 0,
        limit: b.limit * budgetScale
      }))
      .filter((b) => b.spent > b.limit)
      .sort((a, b) => (b.spent - b.limit) - (a.spent - a.limit));
    const budgetOk = userData.budgets.length - overBudgets.length;
    const budgetPoints =
      userData.budgets.length > 0
        ? Math.round((budgetOk / userData.budgets.length) * 15)
        : hasFinancialActivity
        ? 12
        : 0;
    const healthScore = hasFinancialActivity
      ? Math.max(0, Math.min(100, savingsPoints + stabilityPoints + bufferPoints + budgetPoints))
      : 0;

    return {
      hasFinancialActivity,
      totalBalance,
      decIncome: dec.income,
      decExpense: dec.expense,
      periodIncome,
      periodExpense,
      netFlow,
      savingsRate,
      incDeltaPct,
      expDeltaPct,
      compareLabel,
      overBudgets,
      expenseByCat,
      decExpenseByCat,
      incByCat,
      history,
      availYears,
      totalAvgIncome,
      stableSharePct,
      variableSharePct,
      healthScore,
      savingsPoints,
      stabilityPoints,
      bufferPoints,
      budgetPoints,
      bufferMonths
    };
  }

  function renderHeaderAndSidebar() {
    const prem = isPremium();
    document.getElementById('dashGreeting').textContent = `Xin chào, ${currentUser.name}`;
    document.getElementById('dashSubtitle').textContent = currentUser.roleLabel;

    const badge = document.getElementById('topPlanBadge');
    badge.className = `plan-chip ${prem ? 'plan-chip--premium' : 'plan-chip--free'}`;
    badge.textContent = prem ? '★ FINFLOW PARTNER' : 'GÓI FREE (GIỚI HẠN)';

    const topUpgradeBtn = document.getElementById('topUpgradeBtn');
    if (prem) {
      topUpgradeBtn.style.display = 'none';
    } else {
      topUpgradeBtn.style.display = '';
      topUpgradeBtn.textContent = 'Nâng cấp Partner ★';
    }

    ['tagForecast', 'tagFreelancer'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (prem) {
        el.style.display = 'none';
      } else {
        el.style.display = '';
        el.className = 'dash-nav-tag';
        el.textContent = '🔒 Partner';
      }
    });

    const planBox = document.getElementById('sidebarPlanBox');
    const dismissedFreeBox = sessionStorage.getItem('finflow_hide_free_plan_box') === '1';
    if (prem || dismissedFreeBox) {
      planBox.style.display = 'none';
      planBox.innerHTML = '';
    } else {
      planBox.style.display = '';
      planBox.className = 'dash-plan-box';
      planBox.innerHTML = `
        <button type="button" class="dash-plan-dismiss" id="dismissPlanBoxBtn" aria-label="Ẩn thông báo gói Partner" title="Ẩn tạm thời">✕</button>
        <div style="display:flex; align-items:center; gap:0.45rem; margin-bottom:0.35rem; padding-right:1.5rem;">
          <strong style="font-size:0.86rem; color:var(--ink-cyan);">★ FinFlow Partner</strong>
        </div>
        <p style="font-size:0.76rem; color:var(--text-muted); line-height:1.45; margin-bottom:0.65rem;">
          Nâng cấp 49.000đ/tháng để mở dự báo dòng tiền, What-if &amp; Freelancer Studio.
        </p>
        <a href="upgrade.html" class="btn btn-primary btn-sm btn-block" style="padding:0.5rem 0.75rem; font-size:0.78rem;">Nâng cấp ngay ↗</a>
      `;
      const dismissBtn = document.getElementById('dismissPlanBoxBtn');
      if (dismissBtn) {
        dismissBtn.addEventListener('click', () => {
          sessionStorage.setItem('finflow_hide_free_plan_box', '1');
          planBox.style.display = 'none';
        });
      }
    }
  }

  function lockedOverlayHTML(title, desc) {
    return `
      <div class="locked-overlay">
        <div class="locked-card">
          <div class="locked-icon" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="4" y="11" width="16" height="10" rx="2"/>
              <path d="M8 11V7a4 4 0 0 1 8 0v4"/>
            </svg>
          </div>
          <h3>${title}</h3>
          <p>${desc}</p>
          <a href="upgrade.html" class="btn btn-primary btn-sm">Nâng cấp FinFlow Partner — 49.000đ/tháng ↗</a>
        </div>
      </div>
    `;
  }

  function buildDonutSVG(catEntries, totalExpense) {
    const r = 58;
    const circ = 2 * Math.PI * r;
    if (catEntries.length === 0 || totalExpense <= 0) {
      return `
        <div class="donut-wrap">
          <svg viewBox="0 0 160 160" width="160" height="160">
            <circle cx="80" cy="80" r="${r}" fill="none" stroke="rgba(148,163,184,0.18)" stroke-width="18"/>
          </svg>
          <div class="donut-center"><span>Tổng chi</span><strong>0đ</strong></div>
        </div>
      `;
    }
    let offset = 0;
    const segs = catEntries
      .map(([cat, amt], idx) => {
        const frac = amt / totalExpense;
        const len = frac * circ;
        const color = DONUT_COLORS[idx % DONUT_COLORS.length];
        const svg = `<circle cx="80" cy="80" r="${r}" fill="none" stroke="${color}" stroke-width="18"
          stroke-dasharray="${len.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}"
          transform="rotate(-90 80 80)"/>`;
        offset += len;
        return svg;
      })
      .join('');

    return `
      <div class="donut-wrap">
        <svg viewBox="0 0 160 160" width="160" height="160">
          <circle cx="80" cy="80" r="${r}" fill="none" stroke="rgba(148,163,184,0.12)" stroke-width="18"/>
          ${segs}
        </svg>
        <div class="donut-center">
          <span>Tổng chi</span>
          <strong>${formatShortTr(totalExpense)}</strong>
        </div>
      </div>
    `;
  }

  /* ========================================================================
     VIEW 1: OVERVIEW (Time-Range Filter, Gridlined Bar, Donut, Basic & Health Score)
     ======================================================================== */
  function buildBarChartPanelInnerHTML(m) {
    const activeHalf = overviewMode === 'month' ? (overviewMonth <= 6 ? 'h1' : 'h2') : barChartHalf;
    barChartHalf = activeHalf;
    const chartSlice = activeHalf === 'h1' ? m.history.slice(0, 6) : m.history.slice(6, 12);
    const hasAnyBarData = chartSlice.some((h) => Number(h.income) > 0 || Number(h.expense) > 0);
    const maxBarVal = Math.max(...chartSlice.flatMap((h) => [h.income, h.expense]), 1000000);
    const niceMax = Math.ceil(maxBarVal / 5000000) * 5000000;
    const halfLabel = activeHalf === 'h1' ? `T1 – T6/${overviewYear}` : `T7 – T12/${overviewYear}`;

    const barsHTML = chartSlice
      .map((h, idx) => {
        const incH = h.income > 0 ? Math.max(4, Math.round((h.income / niceMax) * 100)) : 0;
        const expH = h.expense > 0 ? Math.max(4, Math.round((h.expense / niceMax) * 100)) : 0;
        const monthNum = parseInt(String(h.month).replace(/\D/g, ''), 10) || (activeHalf === 'h1' ? idx + 1 : idx + 7);
        return `
          <div class="bar-group" data-bar-idx="${idx}" data-bar-month="${monthNum}" tabindex="0" role="button" aria-label="Xem chi tiết Thu Chi Tháng ${monthNum}/${overviewYear}">
            <div class="bar-pair">
              <div class="bar-col bar-col--income" style="height:${incH}%${incH === 0 ? '; min-height:0; opacity:0;' : ''}"></div>
              <div class="bar-col bar-col--expense" style="height:${expH}%${expH === 0 ? '; min-height:0; opacity:0;' : ''}"></div>
            </div>
            <span class="bar-label">${monthNum}/${overviewYear}</span>
          </div>
        `;
      })
      .join('');

    const halfControlHTML =
      overviewMode === 'year'
        ? `<button type="button" class="chart-half-pill chart-half-pill--toggle" id="toggleBarHalfBtn" title="Bấm để chuyển sang ${activeHalf === 'h1' ? `T7 – T12/${overviewYear}` : `T1 – T6/${overviewYear}`}">${halfLabel} <span class="chart-half-pill-icon" aria-hidden="true">⇄</span></button>`
        : `<span class="chart-half-pill" title="Tự động đồng bộ theo tháng đang chọn">${halfLabel}</span>`;

    return `
      <div class="dash-panel-head bar-panel-head">
        ${secTitle('Xu hướng Thu nhập &amp; Chi tiêu', hasAnyBarData ? 'Di chuột để xem nhanh · bấm vào từng tháng để xem chi tiết' : 'Biểu đồ tự động cập nhật khi bạn ghi nhận giao dịch', 'emerald', 'chart')}
        ${halfControlHTML}
      </div>
      ${
        hasAnyBarData
          ? `
      <div class="bar-chart-legend-row">
        <div class="chart-legend">
          <span><i class="legend-dot" style="background:#34D399;"></i>Thu nhập</span>
          <span><i class="legend-dot" style="background:#FB7185;"></i>Chi tiêu</span>
        </div>
      </div>
      <div class="bar-chart-wrap">
        <div class="bar-yaxis">
          <span>${formatShortTr(niceMax)}</span>
          <span>${formatShortTr(niceMax * 0.66)}</span>
          <span>${formatShortTr(niceMax * 0.33)}</span>
          <span>0</span>
        </div>
        <div class="bar-chart-area">
          <div class="bar-gridlines"><span></span><span></span><span></span><span></span></div>
          <div class="bar-chart" id="overviewBarChart">${barsHTML}</div>
        </div>
      </div>`
          : emptyStateHTML({
              iconKey: 'chart',
              title: `Chưa có dữ liệu thu chi (${halfLabel})`,
              desc: 'Hãy thêm giao dịch thu nhập hoặc chi tiêu đầu tiên để theo dõi xu hướng dòng tiền theo từng tháng.',
              actionsHTML: '<button type="button" class="btn btn-primary btn-sm" data-open-tx-modal>+ Thêm giao dịch đầu tiên</button>',
              compact: true
            })
      }
    `;
  }

  function renderOverview() {
    const m = computeMetrics();
    const prem = isPremium();
    const periodLabel = getPeriodLabel();

    const catEntries = Object.entries(m.expenseByCat).sort((a, b) => b[1] - a[1]);
    const catTotal = catEntries.reduce((s, [, a]) => s + a, 0);

    const donutLegendHTML = catEntries.length
      ? catEntries
          .map(([cat, amt], idx) => {
            const pct = catTotal > 0 ? Math.round((amt / catTotal) * 100) : 0;
            const color = DONUT_COLORS[idx % DONUT_COLORS.length];
            return `
              <div class="progress-row-head donut-legend-row">
                <span class="donut-legend-name"><i class="donut-dot" style="background:${color};"></i>${esc(cat)}</span>
                <span class="donut-legend-val"><strong>${formatShortTr(amt)}</strong> <span class="text-muted">(${pct}%)</span></span>
              </div>
            `;
          })
          .join('')
      : `<div style="display:flex; flex-direction:column; gap:0.65rem; align-items:flex-start;">
          <p class="text-muted" style="font-size:0.85rem; line-height:1.5;">Chưa có khoản chi tiêu nào trong kỳ đã chọn.</p>
          <button type="button" class="btn btn-outline btn-sm" data-open-tx-modal>+ Thêm giao dịch đầu tiên</button>
        </div>`;

    const recentTx = userData.transactions.slice(0, 5);
    const recentTxHTML = recentTx
      .map(
        (t) => `
          <tr>
            <td><strong>${esc(t.title)}</strong>${t.recurring ? ' <span class="badge badge--recurring">Định kỳ</span>' : ''}</td>
            <td>${esc(t.category)}</td>
            <td>${esc(t.wallet)}</td>
            <td class="dash-cell-date">${t.date}</td>
            <td class="dash-cell-amount" style="color:${t.type === 'income' ? 'var(--ink-green)' : 'var(--ink-rose)'};">
              ${t.type === 'income' ? '+' : '-'}${formatVND(t.amount)}
            </td>
          </tr>
        `
      )
      .join('');

    // Gauge SVG
    const radius = 62;
    const circumference = 2 * Math.PI * radius;
    const dashOffset = circumference - (m.healthScore / 100) * circumference;
    const scoreGrade = !m.hasFinancialActivity
      ? 'Chưa có dữ liệu'
      : m.healthScore >= 80
      ? 'Rất tốt'
      : m.healthScore >= 65
      ? 'Khá ổn định'
      : 'Cần chú ý';

    const welcomeBannerHTML = !m.hasFinancialActivity
      ? `
      <section class="dash-welcome-banner">
        <div class="dash-welcome-banner-copy">
          <h2>Bắt đầu thiết lập tài chính của bạn</h2>
          <p>Tài khoản mới của bạn đang hoàn toàn trắng. Hãy thêm ví đầu tiên và ghi nhận giao dịch thực tế để toàn bộ KPI, biểu đồ và báo cáo tự động hoạt động.</p>
        </div>
        <div class="dash-welcome-banner-actions">
          <button type="button" class="btn btn-primary btn-sm" data-goto-tab="wallets" data-goto-action="add-wallet">+ Thêm ví đầu tiên</button>
          <button type="button" class="btn btn-outline btn-sm" data-open-tx-modal>+ Thêm giao dịch đầu tiên</button>
        </div>
      </section>`
      : '';

    const overdueTotal = (userData.invoices || [])
      .filter((inv) => inv.status === 'overdue')
      .reduce((s, inv) => s + inv.amount, 0);

    return `
      <!-- Period Filter Bar (3 clean controls: Year + Month + Full Year) -->
      <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:0.75rem; margin-bottom:1.25rem;">
        <div class="overview-filter-bar" role="group" aria-label="Bộ lọc thời gian">
          <select id="overviewYearSelect" class="overview-filter-select" aria-label="Chọn năm">
            ${m.availYears
              .map((yr) => `<option value="${yr}" ${overviewYear === yr ? 'selected' : ''}>Năm ${yr}</option>`)
              .join('')}
          </select>

          <select id="overviewMonthSelect" class="overview-filter-select ${overviewMode === 'month' ? 'is-active' : 'is-muted'}" aria-label="Chọn tháng">
            ${overviewMode === 'year' ? '<option value="" selected disabled hidden>Chọn tháng...</option>' : ''}
            ${Array.from({ length: 12 }, (_, i) => i + 1)
              .map(
                (mo) =>
                  `<option value="${mo}" ${overviewMode === 'month' && overviewMonth === mo ? 'selected' : ''}>Tháng ${mo}</option>`
              )
              .join('')}
          </select>

          <button type="button" class="period-tab ${overviewMode === 'year' ? 'is-active' : ''}" id="overviewAllYearBtn" aria-pressed="${overviewMode === 'year'}">Cả năm</button>
        </div>
        ${
          prem
            ? `<button type="button" class="btn btn-outline btn-sm" id="printReportBtn">🖨 In / Xuất PDF báo cáo</button>`
            : `<span class="text-muted" style="font-size:0.8rem;">Đang xem báo cáo cơ bản · <a href="upgrade.html" style="color:var(--accent-cyan);">Mở khóa PDF &amp; Dự báo</a></span>`
        }
      </div>

      <!-- 4 Primary Hero KPI Cards (Enlarged, Clean, 4 Distinct Financial Themes) -->
      ${welcomeBannerHTML}
      <section class="dash-kpi-grid">
        <article class="kpi-card kpi-card--cyan kpi-card--compact">
          <div class="kpi-head">
            <div class="kpi-label">Tổng số dư hiện tại (${userData.wallets.length} ví)</div>
            <span class="kpi-icon kpi-icon--cyan" aria-hidden="true">${DASH_ICONS.wallet}</span>
          </div>
          <div class="kpi-value">${formatVND(m.totalBalance)}</div>
        </article>

        <article class="kpi-card kpi-card--income kpi-card--compact">
          <div class="kpi-head">
            <div class="kpi-label">Tổng thu nhập (${periodLabel})</div>
            <span class="kpi-icon kpi-icon--emerald" aria-hidden="true">${DASH_ICONS.up}</span>
          </div>
          <div class="kpi-value">${formatVND(m.periodIncome)}</div>
        </article>

        <article class="kpi-card kpi-card--expense kpi-card--compact">
          <div class="kpi-head">
            <div class="kpi-label">Tổng chi tiêu (${periodLabel})</div>
            <span class="kpi-icon kpi-icon--rose" aria-hidden="true">${DASH_ICONS.down}</span>
          </div>
          <div class="kpi-value">${formatVND(m.periodExpense)}</div>
        </article>

        <article class="kpi-card kpi-card--balance kpi-card--compact ${m.netFlow < 0 ? 'is-negative' : ''}">
          <div class="kpi-head">
            <div class="kpi-label">Dòng tiền ròng (${periodLabel})</div>
            <span class="kpi-icon kpi-icon--blue" aria-hidden="true">${DASH_ICONS.spark}</span>
          </div>
          <div class="kpi-value">
            ${m.netFlow >= 0 ? '+' : ''}${formatVND(m.netFlow)}
          </div>
        </article>
      </section>

      <!-- Row 2: Gridlined Bar Chart + SVG Donut Chart -->
      <section class="dash-two-col">
        <article class="dash-panel" id="barChartPanel">
          ${buildBarChartPanelInnerHTML(m)}
        </article>

        <article class="dash-panel">
          <div class="dash-panel-head">
            ${secTitle('Cơ cấu chi tiêu theo danh mục', periodLabel, 'rose', 'pie')}
          </div>
          <div class="donut-layout">
            ${buildDonutSVG(catEntries, catTotal)}
            <div class="donut-legend">${donutLegendHTML}</div>
          </div>
          <div class="donut-savings-foot">
            <div class="donut-savings-label">
              <span class="donut-savings-icon" aria-hidden="true">${DASH_ICONS.spark}</span>
              <span>Tỷ lệ tiết kiệm (${periodLabel})</span>
            </div>
            <span class="kpi-pill ${m.savingsRate >= 20 ? 'kpi-sub--pos' : m.savingsRate >= 10 ? 'kpi-sub--warn' : 'kpi-sub--neg'}">
              ${m.savingsRate}% thu nhập
            </span>
          </div>
        </article>
      </section>

      <!-- Row 3: Financial Health Score & Breakdown (PREMIUM GATED) -->
      <section class="dash-panel locked-wrapper dash-section-gap" id="healthScorePanel">
        <div class="${prem ? '' : 'locked-blur'}">
          <div class="dash-panel-head bar-panel-head">
            ${secTitle('Financial Health Score &amp; Insight thông minh', `Đánh giá theo kỳ ${periodLabel} kết hợp số dư &amp; cơ cấu nguồn thu hiện tại`, 'violet', 'shield')}
            <span class="chart-half-pill" title="Phạm vi thời gian đang đánh giá">${periodLabel}</span>
          </div>

          <div class="health-row">
            <div class="health-gauge">
              <svg viewBox="0 0 152 152" width="152" height="152" aria-label="Điểm sức khỏe tài chính ${m.healthScore} — ${scoreGrade}">
                <circle cx="76" cy="76" r="${radius}" fill="none" stroke="rgba(148,163,184,0.16)" stroke-width="11"/>
                <circle cx="76" cy="76" r="${radius}" fill="none" stroke="url(#healthGrad)" stroke-width="11"
                  stroke-linecap="round" stroke-dasharray="${circumference}" stroke-dashoffset="${dashOffset}"
                  transform="rotate(-90 76 76)"/>
                <defs>
                  <linearGradient id="healthGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stop-color="#6366F1"/>
                    <stop offset="100%" stop-color="#38BDF8"/>
                  </linearGradient>
                </defs>
              </svg>
              <div class="health-gauge-val">
                <strong class="gradient-text-soft">${m.healthScore}</strong>
                <span class="health-gauge-grade">${scoreGrade}</span>
              </div>
            </div>

            <div>
              <div class="insight-list">
                ${
                  m.incDeltaPct !== null && m.expDeltaPct !== null
                    ? `<div class="insight-item ${m.incDeltaPct < -10 || m.expDeltaPct > 15 ? 'insight-item--warn' : ''}">
                        <strong>Biến động ${periodLabel}:</strong> Thu nhập ${m.incDeltaPct >= 0 ? 'tăng' : 'giảm'} <strong>${Math.abs(m.incDeltaPct)}%</strong>, chi tiêu ${m.expDeltaPct >= 0 ? 'tăng' : 'giảm'} <strong>${Math.abs(m.expDeltaPct)}%</strong> so với ${m.compareLabel}.
                      </div>`
                    : `<div class="insight-item">
                        <strong>Tổng kết ${periodLabel}:</strong> Tỷ lệ tiết kiệm đạt <strong>${m.savingsRate}%</strong> thu nhập, dòng tiền ròng ${m.netFlow >= 0 ? 'dương' : 'âm'} <strong>${m.netFlow >= 0 ? '+' : ''}${formatVND(m.netFlow)}</strong>${overviewMode === 'year' ? ` (TB ${formatVND(Math.round(m.netFlow / 12))}/tháng)` : ''}.
                      </div>`
                }
                <div class="insight-item ${m.variableSharePct > 50 || m.bufferMonths < 2 ? 'insight-item--warn' : ''}">
                  <strong>Độ ổn định &amp; Quỹ đệm:</strong> ${m.variableSharePct}% nguồn thu biến động · Quỹ đệm hiện tại đủ cho <strong>~${m.bufferMonths.toFixed(1)} tháng</strong> chi tiêu. ${m.variableSharePct > 50 ? 'Khuyến nghị duy trì quỹ dự phòng tối thiểu ' + formatVND(userData.safetyFloor) + ' để phòng tháng thấp điểm.' : 'Cơ cấu thu nhập ổn định, thuận lợi để tích lũy dài hạn.'}
                </div>
                ${
                  m.overBudgets.length > 0
                    ? `<div class="insight-item insight-item--danger"><strong>Cảnh báo vượt ngân sách (${periodLabel}):</strong> Danh mục <strong>${esc(m.overBudgets[0].category)}</strong> đã chi ${formatVND(m.overBudgets[0].spent)} / hạn mức ${formatVND(m.overBudgets[0].limit)} (vượt <strong>${formatVND(m.overBudgets[0].spent - m.overBudgets[0].limit)}</strong>).</div>`
                    : overdueTotal > 0
                    ? `<div class="insight-item insight-item--danger"><strong>Cảnh báo công nợ Freelancer:</strong> Đang có <strong>${formatVND(overdueTotal)}</strong> hóa đơn quá hạn chưa thu. Vào mục <em>Freelancer Studio</em> để theo dõi và xử lý ngay.</div>`
                    : `<div class="insight-item"><strong>Gợi ý tối ưu:</strong> Thiết lập ngưỡng cảnh báo dòng tiền trong mục <em>Dự báo &amp; What-if</em> để kiểm tra sức chịu đựng khi thu nhập biến động.</div>`
                }
              </div>

              <div class="score-breakdown">
                <div class="score-bar-row">
                  <div class="progress-row-head"><span>Tỷ lệ tiết kiệm (${periodLabel})</span><strong>${m.savingsPoints}/35</strong></div>
                  <div class="progress-track"><div class="progress-fill" style="width:${Math.round((m.savingsPoints / 35) * 100)}%"></div></div>
                </div>
                <div class="score-bar-row">
                  <div class="progress-row-head"><span>Độ ổn định nguồn thu</span><strong>${m.stabilityPoints}/25</strong></div>
                  <div class="progress-track"><div class="progress-fill progress-fill--warn" style="width:${Math.round((m.stabilityPoints / 25) * 100)}%"></div></div>
                </div>
                <div class="score-bar-row">
                  <div class="progress-row-head"><span>Quỹ đệm dự phòng (~${m.bufferMonths.toFixed(1)} tháng)</span><strong>${m.bufferPoints}/25</strong></div>
                  <div class="progress-track"><div class="progress-fill progress-fill--green" style="width:${Math.round((m.bufferPoints / 25) * 100)}%"></div></div>
                </div>
                <div class="score-bar-row">
                  <div class="progress-row-head"><span>Kỷ luật ngân sách (${periodLabel})</span><strong>${m.budgetPoints}/15</strong></div>
                  <div class="progress-track"><div class="progress-fill" style="width:${Math.round((m.budgetPoints / 15) * 100)}%"></div></div>
                </div>
              </div>
            </div>
          </div>
        </div>
        ${
          prem
            ? ''
            : lockedOverlayHTML(
                'Mở khóa Financial Health Score & Insight thông minh',
                'Nâng cấp FinFlow Partner để chấm điểm sức khỏe tài chính (0–100), xem phân rã 4 tiêu chí, nhận cảnh báo bất thường và xuất báo cáo PDF.'
              )
        }
      </section>

      <!-- Row 4: Recent Transactions -->
      <section class="dash-panel dash-section-gap">
        <div class="dash-panel-head">
          ${secTitle('Giao dịch gần đây', recentTx.length ? '5 giao dịch mới nhất của bạn' : 'Chưa có giao dịch nào được ghi nhận', 'blue', 'swap')}
          ${
            recentTx.length
              ? '<button type="button" class="btn btn-outline btn-sm" data-goto-tab="transactions">Xem tất cả →</button>'
              : '<button type="button" class="btn btn-primary btn-sm" data-open-tx-modal>+ Thêm giao dịch đầu tiên</button>'
          }
        </div>
        ${
          recentTx.length
            ? `
        <p class="table-scroll-hint" aria-hidden="true">← Vuốt ngang để xem đầy đủ bảng →</p>
        <div class="dash-table-wrap">
          <table class="dash-table">
            <thead>
              <tr>
                <th>Mô tả</th>
                <th>Danh mục</th>
                <th>Ví</th>
                <th>Ngày</th>
                <th class="dash-cell-amount">Số tiền</th>
              </tr>
            </thead>
            <tbody>${recentTxHTML}</tbody>
          </table>
        </div>`
            : emptyStateHTML({
                iconKey: 'swap',
                title: 'Chưa có giao dịch gần đây',
                desc: 'Khi bạn ghi nhận thu nhập hoặc chi tiêu, các giao dịch mới nhất sẽ xuất hiện tại đây.',
                actionsHTML: `
                  <button type="button" class="btn btn-primary btn-sm" data-open-tx-modal>+ Thêm giao dịch đầu tiên</button>
                  <button type="button" class="btn btn-outline btn-sm" data-goto-tab="wallets" data-goto-action="add-wallet">+ Thêm ví đầu tiên</button>
                `
              })
        }
      </section>
    `;
  }

  /* ========================================================================
     VIEW 2: TRANSACTIONS (Full CRUD, Duplicate Recurring, Multi-filter, CSV/PDF)
     ======================================================================== */
  function renderTransactions() {
    const prem = isPremium();
    const custom = getCustomCats();
    const allCats = uniqueCaseInsensitive([
      ...userData.transactions.map((t) => t.category),
      ...custom.expense,
      ...custom.income
    ]);
    const allMonths = [...new Set(userData.transactions.map(getMonthFromTx))].sort().reverse();

    let filtered = userData.transactions.filter((t) => {
      if (txFilter === 'income' && t.type !== 'income') return false;
      if (txFilter === 'expense' && t.type !== 'expense') return false;
      if (txFilter === 'recurring' && !t.recurring) return false;
      if (txCategoryFilter !== 'all' && t.category !== txCategoryFilter) return false;
      if (txWalletFilter !== 'all' && t.wallet !== txWalletFilter) return false;
      if (txMonthFilter !== 'all' && getMonthFromTx(t) !== txMonthFilter) return false;
      if (txSearch && !`${t.title} ${t.category} ${t.wallet}`.toLowerCase().includes(txSearch.toLowerCase())) {
        return false;
      }
      return true;
    });

    if (txSort === 'amount_desc') filtered = [...filtered].sort((a, b) => b.amount - a.amount);
    else if (txSort === 'amount_asc') filtered = [...filtered].sort((a, b) => a.amount - b.amount);
    else filtered = [...filtered].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    const filteredIncome = filtered.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0);
    const filteredExpense = filtered.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0);

    const rowsHTML = filtered.length
      ? filtered
          .map(
            (t) => `
            <tr>
              <td>
                <strong>${esc(t.title)}</strong>
                ${t.recurring ? '<span class="badge badge--recurring" style="margin-left:0.35rem;">Định kỳ</span>' : ''}
              </td>
              <td><span class="badge ${t.type === 'income' ? 'badge--income' : 'badge--expense'}">${esc(t.category)}</span></td>
              <td>${esc(t.wallet)}</td>
              <td class="dash-cell-date">${t.date}</td>
              <td class="dash-cell-amount" style="color:${t.type === 'income' ? 'var(--ink-green)' : 'var(--ink-rose)'};">
                ${t.type === 'income' ? '+' : '-'}${formatVND(t.amount)}
              </td>
              <td style="text-align:right; white-space:nowrap;">
                <div class="table-actions">
                  <button type="button" class="btn btn-outline btn-xs" data-edit-tx="${t.id}">Sửa</button>
                  <button type="button" class="btn btn-outline btn-xs btn-danger-outline" data-del-tx="${t.id}">Xóa</button>
                </div>
              </td>
            </tr>
          `
          )
          .join('')
      : `<tr><td colspan="6" class="text-center text-muted" style="padding:2rem;">Không tìm thấy giao dịch phù hợp bộ lọc.</td></tr>`;

    return `
      <section class="dash-panel">
        <div class="dash-panel-head">
          ${secTitle(
            'Quản lý giao dịch thu/chi &amp; định kỳ',
            `Đang hiển thị <strong>${filtered.length}</strong>/${userData.transactions.length} giao dịch (Thu: <span style="color:var(--ink-green);">+${formatVND(filteredIncome)}</span> · Chi: <span style="color:var(--ink-rose);">-${formatVND(filteredExpense)}</span>)`,
            'blue',
            'swap'
          )}
          <div style="display:flex; gap:0.55rem; flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" id="exportCsvBtn">
              ${prem ? '⬇ Xuất CSV' : '🔒 Xuất CSV'}
            </button>
            <button type="button" class="btn btn-outline btn-sm" id="printTxBtn">
              ${prem ? '🖨 In / PDF' : '🔒 Xuất PDF'}
            </button>
            <button type="button" class="btn btn-primary btn-sm" data-open-tx-modal>+ Thêm giao dịch</button>
          </div>
        </div>

        <div style="display:flex; flex-wrap:wrap; gap:0.65rem; align-items:center; justify-content:space-between; margin-bottom:0.85rem;">
          <div style="display:flex; gap:0.45rem; flex-wrap:wrap;">
            ${[
              ['all', 'Tất cả'],
              ['income', 'Thu nhập'],
              ['expense', 'Chi tiêu'],
              ['recurring', 'Định kỳ']
            ]
              .map(
                ([val, label]) => `
                <button type="button" class="tx-filter-pill ${txFilter === val ? 'is-active' : ''}" data-tx-filter="${val}">
                  ${label}
                </button>
              `
              )
              .join('')}
          </div>
          <input type="search" id="txSearchInput" class="form-input-dark tx-search-input" value="${esc(txSearch)}" placeholder="Tìm theo tên, danh mục, ví…" aria-label="Tìm kiếm giao dịch" />
        </div>

        <div class="tx-select-bar">
          <select id="txMonthSel" class="dash-select-sm" aria-label="Lọc theo tháng">
            <option value="all">Mọi tháng</option>
            ${allMonths.map((mo) => `<option value="${mo}" ${txMonthFilter === mo ? 'selected' : ''}>Tháng ${mo.slice(5)}/${mo.slice(0, 4)}</option>`).join('')}
          </select>
          <select id="txCatSel" class="dash-select-sm" aria-label="Lọc theo danh mục">
            <option value="all">Mọi danh mục</option>
            ${allCats.map((c) => `<option value="${esc(c)}" ${txCategoryFilter === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
          </select>
          <select id="txWalletSel" class="dash-select-sm" aria-label="Lọc theo ví">
            <option value="all">Mọi ví</option>
            ${userData.wallets.map((w) => `<option value="${esc(w.name)}" ${txWalletFilter === w.name ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}
          </select>
          <select id="txSortSel" class="dash-select-sm" aria-label="Sắp xếp giao dịch">
            <option value="date_desc" ${txSort === 'date_desc' ? 'selected' : ''}>Xếp: Mới nhất</option>
            <option value="amount_desc" ${txSort === 'amount_desc' ? 'selected' : ''}>Xếp: Tiền giảm dần</option>
            <option value="amount_asc" ${txSort === 'amount_asc' ? 'selected' : ''}>Xếp: Tiền tăng dần</option>
          </select>
        </div>

        ${
          userData.transactions.length === 0
            ? emptyStateHTML({
                iconKey: 'swap',
                title: 'Bạn chưa có giao dịch nào',
                desc: 'Hãy bắt đầu ghi nhận khoản thu hoặc khoản chi đầu tiên để theo dõi dòng tiền cá nhân.',
                actionsHTML: '<button type="button" class="btn btn-primary btn-sm" data-open-tx-modal>+ Thêm giao dịch đầu tiên</button>'
              })
            : `
        <p class="table-scroll-hint" aria-hidden="true">← Vuốt ngang để xem đầy đủ bảng →</p>
        <div class="dash-table-wrap">
          <table class="dash-table">
            <thead>
              <tr>
                <th>Mô tả</th>
                <th>Danh mục</th>
                <th>Ví / Tài khoản</th>
                <th>Ngày</th>
                <th class="dash-cell-amount">Số tiền</th>
                <th style="text-align:right;">Thao tác</th>
              </tr>
            </thead>
            <tbody>${rowsHTML}</tbody>
          </table>
        </div>`
        }
      </section>
    `;
  }

  /* ========================================================================
     VIEW 3: WALLETS (TRANSFER + CRUD) & INCOME SOURCES + STABILITY SPARKLINES
     ======================================================================== */
  function renderWallets() {
    const prem = isPremium();
    const m = computeMetrics();
    const walletLimitReached = !prem && userData.wallets.length >= FREE_LIMITS.wallets;
    const incomeLimitReached = !prem && userData.incomeSources.length >= FREE_LIMITS.incomeSources;

    const walletsHTML = userData.wallets
      .map(
        (w) => `
        <article class="mini-card">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; margin-bottom:0.6rem;">
            <span class="badge ${getWalletBadgeClass(w.type)}">${esc(w.type)}</span>
            <div class="card-action-btns">
              <button type="button" class="btn btn-outline btn-xs" data-edit-wallet="${w.id}" title="Sửa ví">Sửa</button>
              ${
                userData.wallets.length > 1
                  ? `<button type="button" class="btn btn-outline btn-xs btn-danger-outline" data-del-wallet="${w.id}" title="Xóa ví">Xóa</button>`
                  : ''
              }
            </div>
          </div>
          <h3 style="font-size:1rem; font-weight:700; margin-bottom:0.35rem;">${esc(w.name)}</h3>
          <div style="font-size:1.25rem; font-weight:700; color:var(--ink-cyan); font-variant-numeric:tabular-nums;">${formatVND(w.balance)}</div>
        </article>
      `
      )
      .join('');

    const incomeRowsHTML = userData.incomeSources
      .map((inc) => {
        const share = m.totalAvgIncome > 0 ? Math.round((inc.monthlyAvg / m.totalAvgIncome) * 100) : 0;
        return `
          <tr>
            <td><strong>${esc(inc.name)}</strong><div style="font-size:0.76rem; color:var(--text-muted);">${esc(inc.note || '')}</div></td>
            <td>
              <button type="button" data-toggle-inc="${inc.id}" class="badge ${inc.type === 'stable' ? 'badge--stable' : 'badge--variable'}" title="Nhấn để đổi nhãn Ổn định / Biến động">
                ${inc.type === 'stable' ? 'Ổn định ⇄' : 'Biến động ⇄'}
              </button>
            </td>
            <td class="dash-cell-amount" style="font-weight:600;">${formatVND(inc.monthlyAvg)}/tháng</td>
            <td class="dash-cell-amount" style="font-weight:600;">${share}%</td>
            <td>${prem ? `±${inc.volatility}% (${inc.trend})` : '<span class="text-muted">🔒 Partner</span>'}</td>
            <td style="text-align:right; white-space:nowrap;">
              <button type="button" class="btn btn-outline btn-xs" data-edit-inc="${inc.id}" style="margin-right:0.25rem;">Sửa</button>
              <button type="button" class="btn btn-outline btn-xs btn-danger-outline" data-del-inc="${inc.id}">Xóa</button>
            </td>
          </tr>
        `;
      })
      .join('');

    const mostVolatile = [...userData.incomeSources].sort((a, b) => b.volatility - a.volatility)[0];

    const sparkCardsHTML = userData.incomeSources
      .map((inc) => {
        const series = inc.monthlyBreakdown || [1, 1, 1, 1, 1, 1];
        const maxS = Math.max(...series, 1);
        const bars = series
          .map((v, i) => `<span style="height:${Math.max(10, Math.round((v / maxS) * 100))}%" title="T${i + 7}: ${formatVND(v)}"></span>`)
          .join('');
        return `
          <div class="mini-card">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
              <strong style="font-size:0.9rem;">${esc(inc.name)}</strong>
              <span class="badge ${inc.type === 'stable' ? 'badge--stable' : 'badge--variable'}">±${inc.volatility}%</span>
            </div>
            <div class="sparkline-bars ${inc.type === 'variable' ? 'sparkline-bars--var' : ''}">${bars}</div>
            <div style="display:flex; justify-content:space-between; font-size:0.72rem; color:var(--text-muted);">
              <span>T7 → T12</span>
              <span>Xu hướng: <strong style="color:${String(inc.trend).startsWith('-') ? 'var(--ink-rose)' : 'var(--ink-green)'};">${inc.trend}</strong></span>
            </div>
          </div>
        `;
      })
      .join('');

    return `
      <!-- Wallets Section -->
      <section class="dash-panel">
        <div class="dash-panel-head">
          ${secTitle(
            'Tài khoản &amp; Ví tiền',
            prem ? `Đang quản lý ${userData.wallets.length} ví &amp; tài khoản` : `Đang dùng ${userData.wallets.length}/${FREE_LIMITS.wallets} ví (Giới hạn gói Free)`,
            'blue',
            'wallet'
          )}
          <div style="display:flex; gap:0.55rem; flex-wrap:wrap;">
            ${
              userData.wallets.length >= 2
                ? `<button type="button" class="btn btn-outline btn-sm" id="toggleTransferBtn">⇄ Chuyển tiền giữa ví</button>`
                : ''
            }
            ${
              walletLimitReached
                ? `<a href="upgrade.html" class="btn btn-primary btn-sm">🔒 Giới hạn 2 ví — Nâng cấp</a>`
                : `<button type="button" class="btn btn-primary btn-sm" id="toggleAddWalletBtn">+ Thêm ví mới</button>`
            }
          </div>
        </div>

        <form id="transferForm" class="inline-form-box">
          <div class="inline-form-grid">
            <div>
              <label class="form-label" for="trFrom">Từ ví</label>
              <select id="trFrom" class="form-input-dark">
                ${userData.wallets.map((w) => `<option value="${w.id}">${esc(w.name)} (${formatVND(w.balance)})</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="form-label" for="trTo">Sang ví</label>
              <select id="trTo" class="form-input-dark">
                ${userData.wallets.map((w, idx) => `<option value="${w.id}" ${idx === 1 ? 'selected' : ''}>${esc(w.name)} (${formatVND(w.balance)})</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="form-label" for="trAmount">Số tiền (VNĐ)</label>
              <input type="text" id="trAmount" class="form-input-dark" inputmode="numeric" data-money-input value="1.000.000" placeholder="1.000.000" required />
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Thực hiện chuyển</button>
          </div>
        </form>

        <form id="addWalletForm" class="inline-form-box">
          <div class="inline-form-grid">
            <div>
              <label class="form-label" for="newWalletName">Tên ví / ngân hàng</label>
              <input type="text" id="newWalletName" class="form-input-dark" placeholder="VD: MB Bank, ShopeePay" required />
            </div>
            <div>
              <label class="form-label" for="newWalletType">Loại</label>
              <select id="newWalletType" class="form-input-dark">
                ${getWalletTypes().map((wt) => `<option value="${esc(wt)}">${esc(wt)}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="form-label" for="newWalletBal">Số dư ban đầu (VNĐ)</label>
              <input type="text" id="newWalletBal" class="form-input-dark" inputmode="numeric" data-money-input value="2.000.000" placeholder="2.000.000" required />
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Lưu ví</button>
          </div>
          <div class="custom-cat-box" id="walletCustomTypeWrap" style="margin-top:0.85rem; margin-bottom:0;">
            <label class="form-label" for="walletCustomTypeInput" style="font-size:0.82rem; color:var(--ink-cyan);">Nhập loại ví tùy chỉnh</label>
            <input type="text" id="walletCustomTypeInput" class="form-input-dark" placeholder="VD: Thẻ tín dụng, Tài khoản tiết kiệm..." maxlength="40" />
            <p class="custom-cat-error" id="walletCustomTypeError"></p>
          </div>
        </form>

        ${
          userData.wallets.length
            ? `<div class="mini-card-grid">${walletsHTML}</div>`
            : emptyStateHTML({
                iconKey: 'wallet',
                title: 'Bạn chưa có ví hoặc tài khoản nào',
                desc: 'Thêm tài khoản ngân hàng, ví điện tử hoặc tiền mặt để FinFlow tính tổng số dư tự động.',
                actionsHTML: '<button type="button" class="btn btn-primary btn-sm" data-open-form="addWalletForm" data-focus-input="newWalletName">+ Thêm ví đầu tiên</button>'
              })
        }
      </section>

      <!-- Income Sources -->
      <section class="dash-panel dash-section-gap">
        <div class="dash-panel-head">
          ${secTitle(
            'Quản lý nguồn thu nhập',
            `${prem ? `${userData.incomeSources.length} nguồn thu đang theo dõi` : `Đang dùng ${userData.incomeSources.length}/${FREE_LIMITS.incomeSources} nguồn thu (Giới hạn gói Free)`} · Nhấn vào nhãn Ổn định/Biến động để đổi phân loại`,
            'emerald',
            'up'
          )}
          ${
            incomeLimitReached
              ? `<a href="upgrade.html" class="btn btn-primary btn-sm">🔒 Giới hạn 2 nguồn — Nâng cấp</a>`
              : `<button type="button" class="btn btn-primary btn-sm" id="toggleAddIncomeBtn">+ Thêm nguồn thu</button>`
          }
        </div>

        <form id="addIncomeForm" class="inline-form-box">
          <div class="inline-form-grid">
            <div>
              <label class="form-label" for="newIncName">Tên nguồn thu</label>
              <input type="text" id="newIncName" class="form-input-dark" placeholder="VD: Dạy kèm, Affiliate" required />
            </div>
            <div>
              <label class="form-label" for="newIncType">Tính chất</label>
              <select id="newIncType" class="form-input-dark">
                <option value="stable">Ổn định</option>
                <option value="variable">Biến động</option>
              </select>
            </div>
            <div>
              <label class="form-label" for="newIncAvg">Trung bình/tháng (VNĐ)</label>
              <input type="text" id="newIncAvg" class="form-input-dark" inputmode="numeric" data-money-input value="4.000.000" placeholder="4.000.000" required />
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Lưu nguồn thu</button>
          </div>
        </form>

        ${
          userData.incomeSources.length
            ? `
        <p class="table-scroll-hint" aria-hidden="true">← Vuốt ngang để xem đầy đủ bảng →</p>
        <div class="dash-table-wrap">
          <table class="dash-table">
            <thead>
              <tr>
                <th>Nguồn thu nhập</th>
                <th>Phân loại</th>
                <th class="dash-cell-amount">Trung bình tháng</th>
                <th class="dash-cell-amount">Tỷ trọng</th>
                <th>Biến động 6 tháng</th>
                <th style="text-align:right;">Thao tác</th>
              </tr>
            </thead>
            <tbody>${incomeRowsHTML}</tbody>
          </table>
        </div>`
            : emptyStateHTML({
                iconKey: 'up',
                title: 'Chưa có nguồn thu nhập nào',
                desc: 'Khai báo lương, thu nhập freelance hoặc kinh doanh để đánh giá độ ổn định dòng tiền.',
                actionsHTML: '<button type="button" class="btn btn-primary btn-sm" data-open-form="addIncomeForm" data-focus-input="newIncName">+ Thêm nguồn thu đầu tiên</button>'
              })
        }
      </section>

      <!-- Income Stability Deep Analysis (PREMIUM GATED) -->
      <section class="dash-panel locked-wrapper dash-section-gap">
        <div class="${prem ? '' : 'locked-blur'}">
          <div class="dash-panel-head">
            ${secTitle('Phân tích độ ổn định nguồn thu (Income Stability)', 'Đo lường biến động 6 tháng của từng nguồn tiền &amp; mức độ phụ thuộc rủi ro', 'amber', 'pulse')}
            <span class="plan-chip plan-chip--premium">★ FinFlow Partner</span>
          </div>

          ${
            userData.incomeSources.length
              ? `
          <div style="margin-bottom:1.1rem;">
            <div class="progress-row-head">
              <span>Nguồn thu ổn định: <strong style="color:var(--ink-cyan);">${m.stableSharePct}%</strong></span>
              <span>Nguồn thu biến động: <strong style="color:var(--ink-amber);">${m.variableSharePct}%</strong></span>
            </div>
            <div class="progress-track progress-track--stability">
              <div class="progress-fill" style="width:${m.stableSharePct}%"></div>
            </div>
          </div>

          <div class="insight-list">
            <div class="insight-item insight-item--warn">
              <strong>Nguồn thu biến động mạnh nhất:</strong> <em>"${mostVolatile ? esc(mostVolatile.name) : 'Freelance'}"</em> dao động <strong>±${mostVolatile ? mostVolatile.volatility : 35}%</strong> trong 6 tháng gần đây (${mostVolatile ? mostVolatile.trend : '-10%'}).
            </div>
            <div class="insight-item">
              <strong>Khuyến nghị phân bổ an toàn:</strong> Cố định chi tiêu thiết yếu trong phạm vi nguồn thu ổn định (${formatVND(m.totalAvgIncome * (m.stableSharePct / 100))}/tháng) và trích tối thiểu 35% nguồn thu biến động vào quỹ dự phòng.
            </div>
          </div>

          <div class="sparkline-grid">${sparkCardsHTML}</div>`
              : emptyStateHTML({
                  iconKey: 'pulse',
                  title: 'Chưa có dữ liệu nguồn thu để phân tích',
                  desc: 'Thêm ít nhất một nguồn thu nhập ở mục trên để xem tỷ lệ ổn định và biến động 6 tháng.',
                  compact: true
                })
          }
        </div>
        ${
          prem
            ? ''
            : lockedOverlayHTML(
                'Phân tích độ ổn định nguồn thu (Income Stability)',
                'Mở khóa biểu đồ biến động 6 tháng cho từng nguồn thu, nhận diện nguồn thu rủi ro và tỷ lệ phụ thuộc tài chính.'
              )
        }
      </section>
    `;
  }

  /* ========================================================================
     VIEW 4: BUDGETS & GOALS (FULL CRUD + CUSTOM DEPOSIT + COMPLETION DATE)
     ======================================================================== */
  function renderBudgets() {
    const prem = isPremium();
    const m = computeMetrics();
    const budgetLimitReached = !prem && userData.budgets.length >= FREE_LIMITS.budgets;

    const budgetsHTML = userData.budgets
      .map((b) => {
        const spent = m.decExpenseByCat[b.category] || 0;
        const pct = Math.min(100, Math.round((spent / b.limit) * 100));
        const fillClass = pct >= 100 ? 'progress-fill--danger' : pct >= 80 ? 'progress-fill--warn' : '';
        const statusText =
          pct >= 100
            ? `<span style="color:var(--ink-rose);">⚠ Vượt ${formatVND(spent - b.limit)}</span>`
            : pct >= 80
            ? `<span style="color:var(--ink-amber);">⚡ Sắp chạm hạn mức (${pct}%)</span>`
            : `<span style="color:var(--ink-green);">An toàn (${pct}%)</span>`;

        return `
          <div class="mini-card">
            <div class="progress-row-head">
              <strong>${esc(b.category)}</strong>
              <span style="font-size:0.8rem;">${statusText}</span>
            </div>
            <div class="progress-track" style="margin:0.5rem 0;">
              <div class="progress-fill ${fillClass}" style="width:${pct}%"></div>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.8rem; color:var(--text-muted); margin-bottom:0.55rem;">
              <span>Đã chi T12: <strong style="color:var(--ink-strong);">${formatVND(spent)}</strong></span>
              <span>Hạn mức: ${formatVND(b.limit)}</span>
            </div>
            <div style="display:flex; gap:0.45rem; justify-content:flex-end;">
              <button type="button" class="btn btn-outline btn-sm" data-edit-budget="${b.id}" style="padding:0.25rem 0.55rem; font-size:0.74rem;">Sửa mức</button>
              <button type="button" class="btn btn-outline btn-sm" data-del-budget="${b.id}" style="padding:0.25rem 0.55rem; font-size:0.74rem; border-color:rgba(244,63,94,0.38); color:var(--ink-rose);">Xóa</button>
            </div>
          </div>
        `;
      })
      .join('');

    const goalsHTML = userData.goals
      .map((g) => {
        const pct = Math.min(100, Math.round((g.saved / g.target) * 100));
        const remaining = Math.max(0, g.target - g.saved);
        const monthsLeft = g.monthlyContribution > 0 ? Math.ceil(remaining / g.monthlyContribution) : 0;
        const etaDate = new Date(2026, 11 + monthsLeft, 1);
        const etaStr = remaining === 0 ? 'Đã hoàn thành!' : `Tháng ${etaDate.getMonth() + 1}/${etaDate.getFullYear()} (~${monthsLeft} tháng)`;
        const fasterMonths = Math.max(1, Math.round(monthsLeft * 0.2));

        return `
          <article class="mini-card" style="display:flex; flex-direction:column; justify-content:space-between; gap:0.85rem;">
            <div>
              <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; margin-bottom:0.45rem; flex-wrap:wrap;">
                <h3 style="font-size:1rem; font-weight:700;">${esc(g.name)}</h3>
                <div class="card-action-btns">
                  <span class="badge badge--stable">${pct}%</span>
                  <button type="button" class="btn btn-outline btn-xs" data-edit-goal="${g.id}" title="Sửa mục tiêu">Sửa</button>
                  <button type="button" class="btn btn-outline btn-xs btn-danger-outline" data-del-goal="${g.id}" title="Xóa mục tiêu">Xóa</button>
                </div>
              </div>
              <div class="progress-track" style="margin-bottom:0.55rem;">
                <div class="progress-fill progress-fill--green" style="width:${pct}%"></div>
              </div>
              <div style="font-size:0.82rem; color:var(--text-muted);">
                Đã tiết kiệm <strong style="color:var(--ink-strong);">${formatVND(g.saved)}</strong> / ${formatVND(g.target)}
              </div>
              <div style="font-size:0.79rem; color:var(--text-muted); margin-top:0.2rem;">
                Còn thiếu: ${formatVND(remaining)} · Góp ${formatVND(g.monthlyContribution)}/tháng
              </div>

              ${
                prem
                  ? `<div class="goal-forecast-box" style="margin-top:0.75rem; padding:0.65rem 0.75rem; border-radius:10px; background:rgba(56,189,248,0.1); border:1px solid rgba(56,189,248,0.28); font-size:0.79rem; color:var(--ink-body); line-height:1.5;">
                      <strong style="color:var(--ink-cyan);">★ Dự báo Partner:</strong> Dự kiến đạt: <strong>${etaStr}</strong>.${remaining > 0 ? ` Giảm chi tiêu giải trí 20% giúp đạt sớm hơn ~<strong>${fasterMonths} tháng</strong>.` : ''}
                    </div>`
                  : `<div style="margin-top:0.75rem; font-size:0.76rem; color:var(--text-muted);">
                      🔒 Nâng cấp Partner để dự báo tháng/năm hoàn thành &amp; gợi ý rút ngắn thời gian.
                    </div>`
              }
            </div>

            <div class="goal-deposit-row">
              <button type="button" class="btn btn-outline btn-sm" data-boost-goal="${g.id}" data-amt="500000">+500k</button>
              <button type="button" class="btn btn-outline btn-sm" data-boost-goal="${g.id}" data-amt="1000000">+1tr</button>
              <button type="button" class="btn btn-outline btn-sm" data-boost-goal="${g.id}" data-amt="2000000">+2tr</button>
              <button type="button" class="btn btn-primary btn-sm" data-custom-goal="${g.id}">Khác</button>
            </div>
          </article>
        `;
      })
      .join('');

    return `
      <section class="dash-panel">
        <div class="dash-panel-head">
          ${secTitle(
            'Ngân sách theo danh mục (Tháng 12/2026)',
            prem ? `${userData.budgets.length} ngân sách đang theo dõi` : `Đang dùng ${userData.budgets.length}/${FREE_LIMITS.budgets} ngân sách (Giới hạn gói Free)`,
            'amber',
            'budget'
          )}
          ${
            budgetLimitReached
              ? `<a href="upgrade.html" class="btn btn-primary btn-sm">🔒 Giới hạn 2 ngân sách — Nâng cấp</a>`
              : `<button type="button" class="btn btn-primary btn-sm" id="toggleAddBudgetBtn">+ Tạo ngân sách</button>`
          }
        </div>

        <form id="addBudgetForm" class="inline-form-box">
          <div class="inline-form-grid">
            <div>
              <label class="form-label" for="newBudgetCat">Danh mục</label>
              <select id="newBudgetCat" class="form-input-dark">
                ${getExpenseCategories().map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="form-label" for="newBudgetLimit">Hạn mức tháng (VNĐ)</label>
              <input type="text" id="newBudgetLimit" class="form-input-dark" inputmode="numeric" data-money-input value="2.500.000" placeholder="2.500.000" required />
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Lưu ngân sách</button>
          </div>
          <div class="custom-cat-box" id="budgetCustomCatWrap" style="margin-top:0.85rem; margin-bottom:0;">
            <label class="form-label" for="budgetCustomCatInput" style="font-size:0.82rem; color:var(--ink-cyan);">Nhập tên danh mục chi tiêu mới</label>
            <input type="text" id="budgetCustomCatInput" class="form-input-dark" placeholder="VD: Thú cưng, Học phí, Sức khỏe..." maxlength="40" />
            <p class="custom-cat-error" id="budgetCustomCatError"></p>
          </div>
        </form>

        ${
          userData.budgets.length
            ? `<div class="dash-two-col dash-two-col--equal" style="margin-bottom:0;">${budgetsHTML}</div>`
            : emptyStateHTML({
                iconKey: 'budget',
                title: 'Chưa có ngân sách nào',
                desc: 'Thiết lập hạn mức chi tiêu theo từng danh mục để nhận cảnh báo sớm khi sắp vượt mức.',
                actionsHTML: '<button type="button" class="btn btn-primary btn-sm" data-open-form="addBudgetForm" data-focus-input="newBudgetLimit">+ Tạo ngân sách đầu tiên</button>'
              })
        }
      </section>

      <section class="dash-panel dash-section-gap">
        <div class="dash-panel-head">
          ${secTitle('Mục tiêu tài chính (Savings Goals)', '', 'emerald', 'target')}
          <button type="button" class="btn btn-primary btn-sm" id="toggleAddGoalBtn">+ Thêm mục tiêu</button>
        </div>

        <form id="addGoalForm" class="inline-form-box">
          <div class="inline-form-grid">
            <div>
              <label class="form-label" for="newGoalName">Tên mục tiêu</label>
              <input type="text" id="newGoalName" class="form-input-dark" placeholder="VD: Học tiếng Anh, Mua nhà" required />
            </div>
            <div>
              <label class="form-label" for="newGoalTarget">Số tiền mục tiêu (VNĐ)</label>
              <input type="text" id="newGoalTarget" class="form-input-dark" inputmode="numeric" data-money-input value="20.000.000" placeholder="20.000.000" required />
            </div>
            <div>
              <label class="form-label" for="newGoalSaved">Đã tiết kiệm (VNĐ)</label>
              <input type="text" id="newGoalSaved" class="form-input-dark" inputmode="numeric" data-money-input value="2.000.000" placeholder="2.000.000" required />
            </div>
            <div>
              <label class="form-label" for="newGoalMonthly">Góp dự kiến/tháng</label>
              <input type="text" id="newGoalMonthly" class="form-input-dark" inputmode="numeric" data-money-input value="2.000.000" placeholder="2.000.000" required />
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Lưu mục tiêu</button>
          </div>
        </form>

        ${
          userData.goals.length
            ? `<div class="goals-grid">${goalsHTML}</div>`
            : emptyStateHTML({
                iconKey: 'target',
                title: 'Chưa có mục tiêu tài chính nào',
                desc: 'Tạo mục tiêu tiết kiệm (quỹ dự phòng, mua sắm lớn, du lịch…) để theo dõi tiến độ mỗi tháng.',
                actionsHTML: '<button type="button" class="btn btn-primary btn-sm" data-open-form="addGoalForm" data-focus-input="newGoalName">+ Thêm mục tiêu đầu tiên</button>'
              })
        }
      </section>
    `;
  }

  /* ========================================================================
     VIEW 5: FORECAST (30/60/90 DAYS) + SAFETY FLOOR + WHAT-IF (PREMIUM)
     ======================================================================== */
  function buildForecastDynamicParts() {
    const m = computeMetrics();
    const safetyFloor = Number.isFinite(Number(userData.safetyFloor)) ? Math.max(0, Number(userData.safetyFloor)) : 0;
    const monthsFactor = forecastDays / 30;

    const monthlyProjIncome = Math.round(m.decIncome * (1 + whatIfState.incomeDeltaPct / 100));
    const monthlyProjExpense = Math.round(m.decExpense * (1 - whatIfState.expenseCutPct / 100));
    const totalProjIncome = monthlyProjIncome * monthsFactor;
    const totalProjExpense = monthlyProjExpense * monthsFactor + whatIfState.shockCost;
    const projectedEndBalance = m.totalBalance + totalProjIncome - totalProjExpense;
    const isRisk = projectedEndBalance < safetyFloor;
    const isWarning = !isRisk && projectedEndBalance < safetyFloor * 1.25;

    const startBal = m.totalBalance;
    const dayPoints = Array.from({ length: 6 }, (_, i) => {
      const frac = i / 5;
      const dayNum = Math.max(1, Math.round(frac * forecastDays));
      const incProgress = Math.min(1, frac * 0.88 + (i === 5 ? 0.12 : 0));
      const expProgress = frac;
      const shockHit = i >= 2 ? whatIfState.shockCost : 0;
      const val = startBal + totalProjIncome * incProgress - monthlyProjExpense * monthsFactor * expProgress - shockHit;
      return { day: `Ngày ${dayNum}`, val: Math.round(val) };
    });

    const lowestPoint = dayPoints.reduce((min, p) => (p.val < min.val ? p : min), dayPoints[0]);
    const rawMax = Math.max(...dayPoints.map((p) => p.val), safetyFloor * 1.18, 1000000);
    const rawMin = Math.min(...dayPoints.map((p) => p.val), safetyFloor * 0.65, 0);
    const rawSpan = Math.max(1000000, rawMax - rawMin);
    const roughStep = rawSpan / 4;
    const mag = Math.pow(10, Math.floor(Math.log10(roughStep)));
    const norm = roughStep / mag;
    const niceMult = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
    const yStep = niceMult * mag;
    const minVal = Math.floor(rawMin / yStep) * yStep;
    const maxVal = Math.ceil(rawMax / yStep) * yStep;
    const span = Math.max(yStep, maxVal - minVal);
    const yTickCount = Math.min(5, Math.max(3, Math.round(span / yStep)));
    const yTicks = Array.from({ length: yTickCount + 1 }, (_, i) => minVal + (span * i) / yTickCount);

    const chartW = 580;
    const chartH = 224;
    const padLeft = 52;
    const padRight = 34;
    const padTop = 22;
    const padBottom = 28;
    const plotW = chartW - padLeft - padRight;
    const plotH = chartH - padTop - padBottom;

    const coords = dayPoints.map((p, idx) => {
      const x = padLeft + (idx * plotW) / (dayPoints.length - 1);
      const y = padTop + plotH - ((p.val - minVal) / span) * plotH;
      return { ...p, x, y };
    });

    const safetyYRaw = padTop + plotH - ((safetyFloor - minVal) / span) * plotH;
    const safetyY = Math.max(padTop, Math.min(padTop + plotH, safetyYRaw));
    const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    const areaPoints = `${coords[0].x.toFixed(1)},${(padTop + plotH).toFixed(1)} ${polylinePoints} ${coords[coords.length - 1].x.toFixed(1)},${(padTop + plotH).toFixed(1)}`;

    const yAxisSVG = yTicks
      .map((tickVal) => {
        const ty = padTop + plotH - ((tickVal - minVal) / span) * plotH;
        return `
          <line x1="${padLeft}" y1="${ty.toFixed(1)}" x2="${chartW - padRight}" y2="${ty.toFixed(1)}" class="forecast-svg-grid" stroke-width="1" stroke-dasharray="4 4"/>
          <text x="${padLeft - 8}" y="${(ty + 4).toFixed(1)}" text-anchor="end" class="forecast-svg-axis">${formatShortTr(tickVal)}</text>
        `;
      })
      .join('');

    const primaryGoal = userData.goals[0];
    let goalImpactHTML = '';
    if (primaryGoal) {
      const monthlyNetDelta = monthlyProjIncome - monthlyProjExpense - (m.decIncome - m.decExpense);
      const newContrib = Math.max(0, primaryGoal.monthlyContribution + Math.round(monthlyNetDelta * 0.4));
      const remaining = Math.max(0, primaryGoal.target - primaryGoal.saved);
      const oldMonths = primaryGoal.monthlyContribution > 0 ? Math.ceil(remaining / primaryGoal.monthlyContribution) : 0;
      const newMonths = newContrib > 0 ? Math.ceil(remaining / newContrib) : 99;
      const diff = newMonths - oldMonths;
      goalImpactHTML = `
        <div style="margin-top:1rem; padding:0.75rem; border-radius:10px; background:var(--surface-inset); border:1px solid rgba(56,189,248,0.24); font-size:0.81rem;">
          <strong>Tác động lên mục tiêu "${esc(primaryGoal.name)}":</strong>
          ${
            diff === 0
              ? `Không đổi (~${oldMonths} tháng).`
              : diff > 0
              ? `<span style="color:var(--ink-rose);">Chậm hơn ~${diff} tháng</span> (từ ${oldMonths} → ${newMonths} tháng).`
              : `<span style="color:var(--ink-green);">Nhanh hơn ~${Math.abs(diff)} tháng</span> (từ ${oldMonths} → ${newMonths} tháng).`
          }
        </div>
      `;
    }

    const incPctStr = `${whatIfState.incomeDeltaPct >= 0 ? '+' : ''}${fmtPct(whatIfState.incomeDeltaPct)}%`;
    const expPctStr = `${fmtPct(whatIfState.expenseCutPct)}%`;

    const kpisHTML = `
      <article class="kpi-card kpi-card--income kpi-card--compact">
        <div class="kpi-head">
          <div class="kpi-label">Thu dự kiến (${forecastDays} ngày)</div>
          <span class="kpi-icon kpi-icon--emerald" aria-hidden="true">${DASH_ICONS.up}</span>
        </div>
        <div class="kpi-value">${formatVND(totalProjIncome)}</div>
      </article>
      <article class="kpi-card kpi-card--expense kpi-card--compact">
        <div class="kpi-head">
          <div class="kpi-label">Chi dự kiến (${forecastDays} ngày)</div>
          <span class="kpi-icon kpi-icon--rose" aria-hidden="true">${DASH_ICONS.down}</span>
        </div>
        <div class="kpi-value">${formatVND(totalProjExpense)}</div>
      </article>
      <article class="kpi-card kpi-card--cyan kpi-card--compact">
        <div class="kpi-head">
          <div class="kpi-label">Số dư cuối kỳ dự kiến</div>
          <span class="kpi-icon kpi-icon--cyan" aria-hidden="true">${DASH_ICONS.spark}</span>
        </div>
        <div class="kpi-value">${formatVND(projectedEndBalance)}</div>
      </article>
      <article class="kpi-card ${lowestPoint.val < safetyFloor ? 'kpi-card--warn' : 'kpi-card--balance'} kpi-card--compact">
        <div class="kpi-head">
          <div class="kpi-label">Điểm trũng dòng tiền</div>
          <span class="kpi-icon ${lowestPoint.val < safetyFloor ? 'kpi-icon--amber' : 'kpi-icon--blue'}" aria-hidden="true">${DASH_ICONS.trend}</span>
        </div>
        <div class="kpi-value">${formatVND(lowestPoint.val)}</div>
      </article>
    `;

    const chartHTML = !m.hasFinancialActivity
      ? `
      <div class="dash-panel-head">
        ${secTitle(`Dự báo dòng tiền ${forecastDays} ngày (Cash Flow Forecast)`, 'Biểu đồ dự báo tự động kích hoạt khi bạn có số dư hoặc giao dịch', 'blue', 'trend')}
      </div>
      ${emptyStateHTML({
        iconKey: 'trend',
        title: 'Chưa đủ dữ liệu để dự báo dòng tiền',
        desc: 'Hãy thêm ít nhất một ví và vài giao dịch thu/chi để FinFlow dự phóng số dư 30–90 ngày tới.',
        actionsHTML: `
          <button type="button" class="btn btn-primary btn-sm" data-goto-tab="wallets" data-goto-action="add-wallet">+ Thêm ví đầu tiên</button>
          <button type="button" class="btn btn-outline btn-sm" data-open-tx-modal>+ Thêm giao dịch đầu tiên</button>
        `,
        compact: true
      })}
      `
      : `
      <div class="dash-panel-head">
        ${secTitle(`Dự báo dòng tiền ${forecastDays} ngày (Cash Flow Forecast)`, `Đường nét đứt màu vàng biểu thị mức số dư an toàn (${formatVND(safetyFloor)})`, 'blue', 'trend')}
        <span class="badge ${isRisk ? 'badge--overdue' : isWarning ? 'badge--pending' : 'badge--paid'}">
          ${isRisk ? '⚠ Nguy cơ thiếu hụt' : isWarning ? '⚡ Sát ngưỡng an toàn' : '✓ Dòng tiền an toàn'}
        </span>
      </div>

      <div style="width:100%;">
        <svg viewBox="0 0 ${chartW} ${chartH}" style="width:100%; height:auto; display:block;">
          <defs>
            <linearGradient id="forecastArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.35"/>
              <stop offset="100%" stop-color="#38BDF8" stop-opacity="0"/>
            </linearGradient>
          </defs>

          ${yAxisSVG}
          <line x1="${padLeft}" y1="${padTop}" x2="${padLeft}" y2="${padTop + plotH}" class="forecast-svg-grid" stroke-width="1.2"/>

          <line x1="${padLeft}" y1="${safetyY.toFixed(1)}" x2="${chartW - padRight}" y2="${safetyY.toFixed(1)}"
                stroke="#F59E0B" stroke-width="1.6" stroke-dasharray="6 5" opacity="0.9"/>
          <text x="${chartW - padRight}" y="${Math.max(14, safetyY - 6).toFixed(1)}" text-anchor="end" class="forecast-svg-safety-label">
            Mức an toàn: ${formatVND(safetyFloor)}
          </text>

          <polygon points="${areaPoints}" fill="url(#forecastArea)"/>
          <polyline points="${polylinePoints}" fill="none" stroke="#38BDF8" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>

          ${coords
            .map(
              (c) => `
              <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="5" fill="${c.val < safetyFloor ? '#EF4444' : '#38BDF8'}" stroke="#070B1A" stroke-width="2"/>
              <text x="${c.x.toFixed(1)}" y="${chartH - 6}" text-anchor="middle" class="forecast-svg-axis">${c.day}</text>
            `
            )
            .join('')}
        </svg>
      </div>

      <div class="insight-item ${lowestPoint.val < safetyFloor ? 'insight-item--danger' : ''}" style="margin-top:0.9rem;">
        ${
          lowestPoint.val < safetyFloor
            ? `<strong>Cảnh báo rủi ro dòng tiền:</strong> Số dư dự kiến chạm đáy <strong>${formatVND(lowestPoint.val)}</strong> vào <strong>${lowestPoint.day}</strong> (thiếu <strong>${formatVND(safetyFloor - lowestPoint.val)}</strong> so với mức an toàn). Hãy cân nhắc giảm chi tiêu linh hoạt hoặc đôn đốc công nợ.`
            : `<strong>Tình trạng an toàn:</strong> Dòng tiền dự kiến duy trì trên ngưỡng an toàn trong suốt ${forecastDays} ngày tới. Điểm thấp nhất rơi vào <strong>${lowestPoint.day}</strong> (${formatVND(lowestPoint.val)}).`
        }
      </div>
    `;

    return { safetyFloor, monthsFactor, kpisHTML, chartHTML, goalImpactHTML, incPctStr, expPctStr };
  }

  function updateForecastLive() {
    const parts = buildForecastDynamicParts();
    const kpiEl = document.getElementById('forecastKpisGrid');
    const chartEl = document.getElementById('forecastChartPanel');
    const goalEl = document.getElementById('forecastGoalImpact');
    const incValEl = document.getElementById('whatIfIncomeVal');
    const expValEl = document.getElementById('whatIfExpenseVal');
    const shockValEl = document.getElementById('whatIfShockVal');

    if (kpiEl) kpiEl.innerHTML = parts.kpisHTML;
    if (chartEl && computeMetrics().hasFinancialActivity) chartEl.innerHTML = parts.chartHTML;
    if (goalEl) goalEl.innerHTML = parts.goalImpactHTML;
    if (incValEl) {
      incValEl.textContent = parts.incPctStr;
      incValEl.style.color = whatIfState.incomeDeltaPct < 0 ? 'var(--ink-rose)' : 'var(--ink-green)';
    }
    if (expValEl) expValEl.textContent = `-${parts.expPctStr}`;
    if (shockValEl) shockValEl.textContent = formatVND(whatIfState.shockCost);
  }

  function renderForecast() {
    const prem = isPremium();
    const parts = buildForecastDynamicParts();

    const contentHTML = `
      <!-- Horizon & Safety Floor Controls -->
      <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:0.9rem; margin-bottom:1.25rem;">
        <div class="period-tabs" role="group" aria-label="Chọn kỳ dự báo">
          ${[30, 60, 90]
            .map(
              (d) => `<button type="button" class="period-tab ${forecastDays === d ? 'is-active' : ''}" data-forecast-days="${d}">${d} ngày</button>`
            )
            .join('')}
        </div>

        <form id="safetyFloorForm" style="display:flex; align-items:center; gap:0.55rem; flex-wrap:wrap;">
          <label for="safetyFloorInput" style="font-size:0.82rem; color:var(--text-muted);">Mức số dư an toàn:</label>
          <input type="text" id="safetyFloorInput" class="form-input-dark" inputmode="numeric" data-money-input value="${Auth.formatMoneyInputValue(parts.safetyFloor)}" placeholder="10.000.000" style="width:160px; padding:0.45rem 0.75rem; font-size:0.84rem;" />
          <button type="submit" class="btn btn-outline btn-sm" style="padding:0.45rem 0.85rem;">Lưu ngưỡng</button>
        </form>
      </div>

      <!-- Top Forecast KPIs -->
      <section class="dash-kpi-grid" id="forecastKpisGrid">
        ${parts.kpisHTML}
      </section>

      <div class="dash-two-col" style="margin-bottom:0;">
        <!-- SVG Cash Flow Forecast Chart -->
        <article class="dash-panel" id="forecastChartPanel">
          ${parts.chartHTML}
        </article>

        <!-- Interactive What-if Simulator -->
        <article class="dash-panel">
          <div class="dash-panel-head">
            ${secTitle('Mô phỏng kịch bản (What-if Scenario)', 'Kéo thanh trượt để kiểm tra tác động tức thì', 'violet', 'sliders')}
          </div>

          <div class="slider-group">
            <div class="slider-head">
              <span>Biến động thu nhập tháng tới</span>
              <strong id="whatIfIncomeVal" style="color:${whatIfState.incomeDeltaPct < 0 ? 'var(--ink-rose)' : 'var(--ink-green)'};">${parts.incPctStr}</strong>
            </div>
            <input type="range" class="range-input" id="whatIfIncome" min="-50" max="50" step="0.5" value="${whatIfState.incomeDeltaPct}" />
          </div>

          <div class="slider-group">
            <div class="slider-head">
              <span>Cắt giảm chi tiêu không thiết yếu</span>
              <strong id="whatIfExpenseVal" style="color:var(--ink-cyan);">-${parts.expPctStr}</strong>
            </div>
            <input type="range" class="range-input" id="whatIfExpense" min="0" max="40" step="0.5" value="${whatIfState.expenseCutPct}" />
          </div>

          <div class="slider-group">
            <div class="slider-head">
              <span>Khoản chi phát sinh đột xuất</span>
              <strong id="whatIfShockVal" style="color:var(--ink-amber);">${formatVND(whatIfState.shockCost)}</strong>
            </div>
            <input type="range" class="range-input" id="whatIfShock" min="0" max="15000000" step="100000" value="${whatIfState.shockCost}" />
          </div>

          <div style="display:flex; gap:0.55rem; flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" data-preset="reset" style="font-size:0.8rem; padding:0.46rem 0.85rem;">Mặc định</button>
            <button type="button" class="btn btn-outline btn-sm" data-preset="optimize" style="font-size:0.8rem; padding:0.46rem 0.85rem;">Tối ưu tiết kiệm</button>
          </div>

          <div id="forecastGoalImpact">${parts.goalImpactHTML}</div>
        </article>
      </div>
    `;

    if (!prem) {
      return `
        <div class="locked-wrapper" style="border-radius:20px;">
          <div class="locked-blur">${contentHTML}</div>
          ${lockedOverlayHTML(
            'Dự báo dòng tiền (30/60/90 ngày) & Mô phỏng What-if',
            'Tính năng độc quyền của FinFlow Partner: tùy chỉnh ngưỡng số dư an toàn, dự báo rủi ro thiếu hụt theo mốc ngày và thử nghiệm kịch bản biến động thu nhập.'
          )}
        </div>
      `;
    }

    return contentHTML;
  }

  /* ========================================================================
     VIEW 6: FREELANCER STUDIO (CLIENTS + PROJECTS + INVOICES + PREVIEW/PRINT)
     ======================================================================== */
  function renderFreelancer() {
    const prem = isPremium();
    const clients = userData.clients || [];
    const projects = userData.projects || [];
    const invoices = userData.invoices || [];

    const totalContract = projects.reduce((s, p) => s + p.contractValue, 0);
    const totalProfit = projects.reduce((s, p) => s + (p.contractValue - p.cost), 0);
    const unpaidAmount = invoices.filter((i) => i.status !== 'paid').reduce((s, i) => s + i.amount, 0);
    const overdueCount = invoices.filter((i) => i.status === 'overdue').length;

    const clientRows = clients
      .map(
        (c) => `
        <tr>
          <td><strong>${esc(c.name)}</strong></td>
          <td>${esc(c.contact)}</td>
          <td>${c.projectsCount || 0}</td>
          <td><span class="badge badge--stable">${esc(c.status)}</span></td>
          <td style="text-align:right; white-space:nowrap;">
            <button type="button" class="btn btn-outline btn-xs" data-edit-client="${c.id}" style="margin-right:0.25rem;">Sửa</button>
            <button type="button" class="btn btn-outline btn-xs btn-danger-outline" data-del-client="${c.id}">Xóa</button>
          </td>
        </tr>
      `
      )
      .join('');

    const projectRows = projects
      .map((p) => {
        const profit = p.contractValue - p.cost;
        const margin = p.contractValue > 0 ? Math.round((profit / p.contractValue) * 100) : 0;
        const normalizedStatus = p.status === 'Đang thực hiện' ? 'Đang thực hiện' : 'Hoàn tất';
        return `
          <tr>
            <td><strong>${esc(p.name)}</strong></td>
            <td>${esc(p.client)}</td>
            <td class="dash-cell-amount" style="font-weight:600;">${formatVND(p.contractValue)}</td>
            <td class="dash-cell-amount" style="color:var(--ink-rose); font-weight:600;">${formatVND(p.cost)}</td>
            <td class="dash-cell-amount" style="color:var(--ink-green);">${formatVND(profit)} (${margin}%)</td>
            <td>
              <select class="dash-select-sm" data-proj-status="${p.id}" aria-label="Trạng thái dự án ${esc(p.name)}">
                ${['Đang thực hiện', 'Hoàn tất']
                  .map((st) => `<option value="${st}" ${normalizedStatus === st ? 'selected' : ''}>${st}</option>`)
                  .join('')}
              </select>
            </td>
            <td style="text-align:right; white-space:nowrap;">
              <button type="button" class="btn btn-outline btn-xs" data-edit-proj="${p.id}" style="margin-right:0.25rem;">Sửa</button>
              <button type="button" class="btn btn-outline btn-xs btn-danger-outline" data-del-proj="${p.id}">Xóa</button>
            </td>
          </tr>
        `;
      })
      .join('');

    const invoiceRows = invoices
      .map((inv) => {
        const badgeCls = inv.status === 'paid' ? 'badge--paid' : inv.status === 'overdue' ? 'badge--overdue' : 'badge--pending';
        const statusText = inv.status === 'paid' ? 'Đã thanh toán' : inv.status === 'overdue' ? 'Quá hạn' : 'Chờ thanh toán';

        return `
          <tr>
            <td><code style="white-space:nowrap;">${esc(inv.id)}</code></td>
            <td>
              <strong>${esc(inv.client)}</strong>
              <div style="font-size:0.76rem; color:var(--text-muted);">${esc(inv.title)}</div>
            </td>
            <td class="dash-cell-date">${inv.dueDate}</td>
            <td class="dash-cell-amount">${formatVND(inv.amount)}</td>
            <td><span class="badge ${badgeCls}">${statusText}</span></td>
            <td style="text-align:right; white-space:nowrap;">
              <button type="button" class="btn btn-outline btn-xs" data-view-inv="${inv.id}" style="margin-right:0.25rem;">Xem / In</button>
              <button type="button" class="btn btn-outline btn-xs" data-edit-inv="${inv.id}" style="margin-right:0.25rem;">Sửa</button>
              ${
                inv.status !== 'paid'
                  ? `<button type="button" class="btn btn-primary btn-xs" data-pay-inv="${inv.id}" style="margin-right:0.25rem;">Đã thu</button>`
                  : ''
              }
              <button type="button" class="btn btn-outline btn-xs btn-danger-outline" data-del-inv="${inv.id}">Xóa</button>
            </td>
          </tr>
        `;
      })
      .join('');

    const contentHTML = `
      <section class="dash-kpi-grid dash-kpi-grid--3">
        <article class="kpi-card kpi-card--balance">
          <div class="kpi-head">
            <div class="kpi-label">Tổng giá trị dự án (${projects.length} dự án)</div>
            <span class="kpi-icon kpi-icon--blue" aria-hidden="true">${DASH_ICONS.briefcase}</span>
          </div>
          <div class="kpi-value">${formatVND(totalContract)}</div>
          <div class="kpi-sub kpi-pill kpi-sub--info">${clients.length} khách hàng đang quản lý</div>
        </article>
        <article class="kpi-card kpi-card--income">
          <div class="kpi-head">
            <div class="kpi-label">Tổng lợi nhuận ròng dự án</div>
            <span class="kpi-icon kpi-icon--emerald" aria-hidden="true">${DASH_ICONS.spark}</span>
          </div>
          <div class="kpi-value">${formatVND(totalProfit)}</div>
          <div class="kpi-sub kpi-pill kpi-sub--pos">Biên lợi nhuận TB: ${totalContract > 0 ? Math.round((totalProfit / totalContract) * 100) : 0}%</div>
        </article>
        <article class="kpi-card ${overdueCount > 0 ? 'kpi-card--expense' : 'kpi-card--warn'}">
          <div class="kpi-head">
            <div class="kpi-label">Công nợ chưa thu (Receivables)</div>
            <span class="kpi-icon ${overdueCount > 0 ? 'kpi-icon--rose' : 'kpi-icon--amber'}" aria-hidden="true">${DASH_ICONS.invoice}</span>
          </div>
          <div class="kpi-value">${formatVND(unpaidAmount)}</div>
          <div class="kpi-sub kpi-pill ${overdueCount > 0 ? 'kpi-sub--neg' : 'kpi-sub--warn'}">${overdueCount} hóa đơn quá hạn</div>
        </article>
      </section>

      <!-- Invoices & Receivables -->
      <section class="dash-panel dash-section-gap">
        <div class="dash-panel-head">
          ${secTitle('Invoice &amp; Công nợ khách hàng', '', 'rose', 'invoice')}
          <button type="button" class="btn btn-primary btn-sm" id="toggleAddInvBtn">+ Tạo Invoice</button>
        </div>

        <form id="addInvForm" class="inline-form-box">
          <div class="inline-form-grid">
            <div>
              <label class="form-label" for="newInvClient">Khách hàng</label>
              ${
                clients.length
                  ? `<select id="newInvClient" class="form-input-dark">
                      ${clients.map((c) => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join('')}
                    </select>`
                  : `<input type="text" id="newInvClient" class="form-input-dark" placeholder="VD: Công ty ABC" required />`
              }
            </div>
            <div>
              <label class="form-label" for="newInvTitle">Nội dung hóa đơn</label>
              <input type="text" id="newInvTitle" class="form-input-dark" placeholder="VD: Thiết kế Landing Page" required />
            </div>
            <div>
              <label class="form-label" for="newInvAmount">Số tiền (VNĐ)</label>
              <input type="text" id="newInvAmount" class="form-input-dark" inputmode="numeric" data-money-input value="8.000.000" placeholder="8.000.000" required />
            </div>
            <div>
              <label class="form-label" for="newInvDue">Hạn thanh toán</label>
              <input type="date" id="newInvDue" class="form-input-dark" value="2027-01-10" required />
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Xuất Invoice</button>
          </div>
        </form>

        ${
          invoices.length
            ? `
        <p class="table-scroll-hint" aria-hidden="true">← Vuốt ngang để xem đầy đủ bảng →</p>
        <div class="dash-table-wrap">
          <table class="dash-table">
            <thead>
              <tr>
                <th>Mã HĐ</th>
                <th>Khách hàng &amp; Hạng mục</th>
                <th>Hạn thanh toán</th>
                <th class="dash-cell-amount">Số tiền</th>
                <th>Trạng thái</th>
                <th style="text-align:right;">Hành động</th>
              </tr>
            </thead>
            <tbody>${invoiceRows}</tbody>
          </table>
        </div>`
            : emptyStateHTML({
                iconKey: 'invoice',
                title: 'Chưa có hóa đơn (Invoice) nào',
                desc: 'Tạo hóa đơn đầu tiên để theo dõi hạn thanh toán và công nợ khách hàng.',
                actionsHTML: '<button type="button" class="btn btn-primary btn-sm" data-open-form="addInvForm" data-focus-input="newInvTitle">+ Tạo Invoice đầu tiên</button>'
              })
        }
      </section>

      <!-- Projects & Profitability -->
      <section class="dash-panel dash-section-gap">
        <div class="dash-panel-head">
          ${secTitle('Quản lý dự án &amp; Lợi nhuận', '', 'emerald', 'briefcase')}
          <button type="button" class="btn btn-primary btn-sm" id="toggleAddProjBtn">+ Thêm dự án</button>
        </div>

        <form id="addProjForm" class="inline-form-box">
          <div class="inline-form-grid">
            <div>
              <label class="form-label" for="newProjName">Tên dự án</label>
              <input type="text" id="newProjName" class="form-input-dark" placeholder="VD: Redesign Web App" required />
            </div>
            <div>
              <label class="form-label" for="newProjClient">Khách hàng</label>
              ${
                clients.length
                  ? `<select id="newProjClient" class="form-input-dark">
                      ${clients.map((c) => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join('')}
                    </select>`
                  : `<input type="text" id="newProjClient" class="form-input-dark" placeholder="VD: Công ty ABC" required />`
              }
            </div>
            <div>
              <label class="form-label" for="newProjVal">Giá trị hợp đồng (VNĐ)</label>
              <input type="text" id="newProjVal" class="form-input-dark" inputmode="numeric" data-money-input value="15.000.000" placeholder="15.000.000" required />
            </div>
            <div>
              <label class="form-label" for="newProjCost">Chi phí phát sinh (VNĐ)</label>
              <input type="text" id="newProjCost" class="form-input-dark" inputmode="numeric" data-money-input value="1.500.000" placeholder="1.500.000" required />
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Lưu dự án</button>
          </div>
        </form>

        ${
          projects.length
            ? `
        <p class="table-scroll-hint" aria-hidden="true">← Vuốt ngang để xem đầy đủ bảng →</p>
        <div class="dash-table-wrap">
          <table class="dash-table">
            <thead>
              <tr>
                <th>Tên dự án</th>
                <th>Khách hàng</th>
                <th class="dash-cell-amount">Giá trị HĐ</th>
                <th class="dash-cell-amount">Chi phí</th>
                <th class="dash-cell-amount">Lợi nhuận ròng</th>
                <th>Trạng thái</th>
                <th style="text-align:right;">Thao tác</th>
              </tr>
            </thead>
            <tbody>${projectRows}</tbody>
          </table>
        </div>`
            : emptyStateHTML({
                iconKey: 'briefcase',
                title: 'Chưa có dự án nào',
                desc: 'Thêm dự án freelance đầu tiên để theo dõi giá trị hợp đồng, chi phí và biên lợi nhuận ròng.',
                actionsHTML: '<button type="button" class="btn btn-primary btn-sm" data-open-form="addProjForm" data-focus-input="newProjName">+ Thêm dự án đầu tiên</button>'
              })
        }
      </section>

      <!-- Clients Directory -->
      <section class="dash-panel dash-section-gap">
        <div class="dash-panel-head">
          ${secTitle('Danh sách khách hàng (Clients)', '', 'violet', 'users')}
          <button type="button" class="btn btn-primary btn-sm" id="toggleAddClientBtn">+ Thêm khách hàng</button>
        </div>

        <form id="addClientForm" class="inline-form-box">
          <div class="inline-form-grid">
            <div>
              <label class="form-label" for="newClientName">Tên khách hàng / công ty</label>
              <input type="text" id="newClientName" class="form-input-dark" placeholder="VD: Alpha Studio" required />
            </div>
            <div>
              <label class="form-label" for="newClientContact">Email liên hệ</label>
              <input type="email" id="newClientContact" class="form-input-dark" placeholder="contact@company.vn" required />
            </div>
            <div>
              <label class="form-label" for="newClientStatus">Trạng thái</label>
              <select id="newClientStatus" class="form-input-dark">
                <option value="Đang hợp tác">Đang hợp tác</option>
                <option value="Đang triển khai">Đang triển khai</option>
                <option value="Tiềm năng">Tiềm năng</option>
              </select>
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Lưu khách hàng</button>
          </div>
        </form>

        ${
          clients.length
            ? `
        <p class="table-scroll-hint" aria-hidden="true">← Vuốt ngang để xem đầy đủ bảng →</p>
        <div class="dash-table-wrap">
          <table class="dash-table">
            <thead>
              <tr>
                <th>Khách hàng</th>
                <th>Liên hệ</th>
                <th>Số dự án</th>
                <th>Trạng thái</th>
                <th style="text-align:right;">Thao tác</th>
              </tr>
            </thead>
            <tbody>${clientRows}</tbody>
          </table>
        </div>`
            : emptyStateHTML({
                iconKey: 'users',
                title: 'Chưa có khách hàng nào',
                desc: 'Lưu danh bạ khách hàng để gắn nhanh vào dự án và hóa đơn Invoice.',
                actionsHTML: '<button type="button" class="btn btn-primary btn-sm" data-open-form="addClientForm" data-focus-input="newClientName">+ Thêm khách hàng đầu tiên</button>'
              })
        }
      </section>
    `;

    if (!prem) {
      return `
        <div class="locked-wrapper" style="border-radius:20px;">
          <div class="locked-blur">${contentHTML}</div>
          ${lockedOverlayHTML(
            'Freelancer Studio — Khách hàng, Dự án & Invoice',
            'Bộ công cụ chuyên biệt trong gói FinFlow Partner giúp Freelancer quản lý khách hàng, tính lợi nhuận từng dự án, xuất hóa đơn Invoice và theo dõi công nợ quá hạn.'
          )}
        </div>
      `;
    }

    return contentHTML;
  }

  /* ========================================================================
     VIEW 7: PERSONAL PROFILE (Available for both Free & FinFlow Partner)
     ======================================================================== */
  function renderProfile() {
    const u = currentUser;

    return `
      <section class="dash-panel profile-panel">
        <div class="dash-panel-head">
          ${secTitle('Thông tin cá nhân', 'Cập nhật hồ sơ cá nhân và đồng bộ hiển thị trên toàn hệ thống FinFlow', 'blue', 'user')}
        </div>

        <form id="profileForm" novalidate>
          <div class="profile-form-grid">
            <div class="form-group">
              <label class="form-label" for="profName">Họ tên</label>
              <input type="text" id="profName" name="name" class="form-input-dark" value="${esc(u.name)}" placeholder="Nhập họ và tên…" autocomplete="name" required />
            </div>

            <div class="form-group">
              <label class="form-label" for="profAge">Độ tuổi</label>
              <input type="text" id="profAge" name="age" class="form-input-dark" inputmode="numeric" value="${esc(u.age ?? '')}" placeholder="VD: 25" autocomplete="off" required />
            </div>

            <div class="form-group">
              <label class="form-label" for="profGender">Giới tính</label>
              <select id="profGender" name="gender" class="form-input-dark">
                <option value="Nam" ${u.gender === 'Nam' ? 'selected' : ''}>Nam</option>
                <option value="Nữ" ${u.gender === 'Nữ' ? 'selected' : ''}>Nữ</option>
                <option value="Khác" ${!['Nam', 'Nữ'].includes(u.gender) ? 'selected' : ''}>Khác</option>
              </select>
            </div>

            <div class="form-group">
              <label class="form-label" for="profOccupation">Nghề nghiệp</label>
              <input type="text" id="profOccupation" name="occupation" class="form-input-dark" value="${esc(u.occupation || '')}" placeholder="VD: Nhân viên văn phòng, Freelancer…" autocomplete="organization-title" required />
            </div>

            <div class="form-group">
              <label class="form-label" for="profIncomeType">Cấu trúc nguồn thu nhập</label>
              <select id="profIncomeType" name="incomeType" class="form-input-dark">
                <option value="stable" ${u.incomeType !== 'variable' ? 'selected' : ''}>Thu nhập cố định (Nhóm A)</option>
                <option value="variable" ${u.incomeType === 'variable' ? 'selected' : ''}>Thu nhập biến động (Nhóm B)</option>
              </select>
            </div>

            <div class="form-group">
              <label class="form-label" for="profEmail">Email</label>
              <input type="email" id="profEmail" name="email" class="form-input-dark" value="${esc(u.email)}" placeholder="email@finflow.vn…" autocomplete="email" spellcheck="false" required />
            </div>
          </div>

          <div id="profileFormError" class="auth-alert-error" role="alert" aria-live="polite"></div>

          <div class="profile-form-actions">
            <button type="button" class="btn btn-outline btn-sm" id="resetProfileBtn">Đặt lại</button>
            <button type="submit" class="btn btn-primary btn-sm">Lưu thay đổi</button>
          </div>
        </form>
      </section>
    `;
  }

  /* ========================================================================
     RENDER ROUTER & DYNAMIC EVENTS
     ======================================================================== */
  function render() {
    closeBarPopover();
    currentUser = Auth.getCurrentUser();
    userData = Auth.getUserData(currentUser.email);
    renderHeaderAndSidebar();

    document.querySelectorAll('.dash-nav-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.tab === activeTab);
    });

    const TAB_TITLES = {
      overview: 'Tổng quan',
      transactions: 'Giao dịch thu/chi',
      wallets: 'Ví & Nguồn thu',
      budgets: 'Ngân sách & Mục tiêu',
      forecast: 'Dự báo & What-if',
      freelancer: 'Freelancer Studio',
      profile: 'Thông tin cá nhân'
    };
    document.title = `FinFlow — ${TAB_TITLES[activeTab] || 'Dashboard'}`;
    try {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set('tab', activeTab);
      window.history.replaceState(null, '', nextUrl.pathname + nextUrl.search);
    } catch (_) {}

    if (activeTab === 'overview') viewContainer.innerHTML = renderOverview();
    else if (activeTab === 'transactions') viewContainer.innerHTML = renderTransactions();
    else if (activeTab === 'wallets') viewContainer.innerHTML = renderWallets();
    else if (activeTab === 'budgets') viewContainer.innerHTML = renderBudgets();
    else if (activeTab === 'forecast') viewContainer.innerHTML = renderForecast();
    else if (activeTab === 'freelancer') viewContainer.innerHTML = renderFreelancer();
    else if (activeTab === 'profile') viewContainer.innerHTML = renderProfile();

    Auth.bindAllMoneyInputs(viewContainer);
    bindDynamicEvents();
  }

  function toggleInlineForm(btnId, formId) {
    const btn = document.getElementById(btnId);
    const form = document.getElementById(formId);
    if (btn && form) {
      btn.addEventListener('click', () => {
        form.style.display = form.style.display === 'block' ? 'none' : 'block';
      });
    }
    return form;
  }

  function bindDynamicEvents() {
    // Profile Form (Personal Info tab)
    const profileForm = document.getElementById('profileForm');
    if (profileForm) {
      const errBox = document.getElementById('profileFormError');
      const resetBtn = document.getElementById('resetProfileBtn');
      const ageInput = document.getElementById('profAge');

      if (ageInput) {
        ageInput.addEventListener('input', () => {
          ageInput.value = ageInput.value.replace(/[^\d]/g, '').slice(0, 3);
        });
      }

      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          render();
          showToast('Đã khôi phục thông tin hiện tại.');
        });
      }

      profileForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (errBox) {
          errBox.style.display = 'none';
          errBox.textContent = '';
        }

        const res = Auth.updateProfile(currentUser.email, {
          name: document.getElementById('profName').value,
          age: document.getElementById('profAge').value,
          gender: document.getElementById('profGender').value,
          occupation: document.getElementById('profOccupation').value,
          incomeType: document.getElementById('profIncomeType').value,
          email: document.getElementById('profEmail').value
        });

        if (!res.ok) {
          if (errBox) {
            errBox.textContent = res.message;
            errBox.style.display = 'block';
          } else {
            showToast(res.message);
          }
          return;
        }

        currentUser = res.user;
        showToast('Đã lưu thông tin cá nhân và đồng bộ trên toàn hệ thống!');
        render();
      });
    }

    // Overview 3-control time filter (Year + Month + Full Year)
    const yearSel = document.getElementById('overviewYearSelect');
    if (yearSel) {
      yearSel.addEventListener('change', () => {
        overviewYear = parseInt(yearSel.value, 10) || 2026;
        render();
      });
    }

    const monthSel = document.getElementById('overviewMonthSelect');
    if (monthSel) {
      monthSel.addEventListener('change', () => {
        const mo = parseInt(monthSel.value, 10);
        if (!mo) return;
        overviewMonth = mo;
        overviewMode = 'month';
        barChartHalf = mo <= 6 ? 'h1' : 'h2';
        render();
      });
    }

    const allYearBtn = document.getElementById('overviewAllYearBtn');
    if (allYearBtn) {
      allYearBtn.addEventListener('click', () => {
        overviewMode = 'year';
        render();
      });
    }

    const printReportBtn = document.getElementById('printReportBtn');
    if (printReportBtn) printReportBtn.addEventListener('click', () => window.print());

    // Overview Bar Chart Interactive Hover-Dwell (1.05s) + Tap Detail Popover
    bindBarChartPopover();

    viewContainer.querySelectorAll('[data-goto-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.gotoTab;
        const action = btn.dataset.gotoAction || '';
        render();
        if (action === 'add-wallet') {
          const f = document.getElementById('addWalletForm');
          if (f) f.style.display = 'block';
          const inp = document.getElementById('newWalletName');
          if (inp) inp.focus();
        } else if (action === 'add-goal') {
          const f = document.getElementById('addGoalForm');
          if (f) f.style.display = 'block';
          const inp = document.getElementById('newGoalName');
          if (inp) inp.focus();
        }
      });
    });

    viewContainer.querySelectorAll('[data-open-form]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const f = document.getElementById(btn.dataset.openForm);
        if (f) f.style.display = 'block';
        const inp = btn.dataset.focusInput ? document.getElementById(btn.dataset.focusInput) : null;
        if (inp) inp.focus();
      });
    });

    viewContainer.querySelectorAll('[data-open-tx-modal]').forEach((btn) => {
      btn.addEventListener('click', () => openTxModal(null));
    });

    // Transactions filters & actions
    viewContainer.querySelectorAll('[data-tx-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        txFilter = btn.dataset.txFilter;
        render();
      });
    });
    const mSel = document.getElementById('txMonthSel');
    if (mSel) mSel.addEventListener('change', (e) => { txMonthFilter = e.target.value; render(); });
    const cSel = document.getElementById('txCatSel');
    if (cSel) cSel.addEventListener('change', (e) => { txCategoryFilter = e.target.value; render(); });
    const wSel = document.getElementById('txWalletSel');
    if (wSel) wSel.addEventListener('change', (e) => { txWalletFilter = e.target.value; render(); });
    const sSel = document.getElementById('txSortSel');
    if (sSel) sSel.addEventListener('change', (e) => { txSort = e.target.value; render(); });

    const searchInput = document.getElementById('txSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        txSearch = e.target.value;
        render();
        const refocused = document.getElementById('txSearchInput');
        if (refocused) {
          refocused.focus();
          refocused.setSelectionRange(txSearch.length, txSearch.length);
        }
      });
    }

    viewContainer.querySelectorAll('[data-edit-tx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tx = userData.transactions.find((t) => t.id === btn.dataset.editTx);
        if (tx) openTxModal(tx);
      });
    });

    viewContainer.querySelectorAll('[data-del-tx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tx = userData.transactions.find((t) => t.id === btn.dataset.delTx);
        if (!tx) return;
        openConfirmModal({
          title: 'Xóa giao dịch',
          message: `Bạn có chắc muốn xóa giao dịch <strong>"${esc(tx.title)}"</strong> (${formatVND(tx.amount)})? Số dư ví sẽ tự động cập nhật lại.`,
          onConfirm: () => {
            const idx = userData.transactions.findIndex((t) => t.id === tx.id);
            if (idx === -1) return;
            const removed = userData.transactions.splice(idx, 1)[0];
            const wallet = userData.wallets.find((w) => w.name === removed.wallet);
            if (wallet) wallet.balance += removed.type === 'income' ? -removed.amount : removed.amount;
            persist();
            showToast(`Đã xóa giao dịch "${removed.title}".`);
            render();
          }
        });
      });
    });

    const exportCsvBtn = document.getElementById('exportCsvBtn');
    if (exportCsvBtn) {
      exportCsvBtn.addEventListener('click', () => {
        if (!isPremium()) {
          showToast('Tính năng Xuất báo cáo CSV chỉ có trên gói FinFlow Partner!');
          return;
        }
        const headers = ['Ngày', 'Mô tả', 'Loại', 'Danh mục', 'Ví', 'Số tiền (VNĐ)', 'Định kỳ'];
        const lines = [
          headers.join(','),
          ...userData.transactions.map((t) =>
            [
              t.date,
              `"${String(t.title).replace(/"/g, '""')}"`,
              t.type === 'income' ? 'Thu nhập' : 'Chi tiêu',
              `"${t.category}"`,
              `"${t.wallet}"`,
              t.type === 'income' ? t.amount : -t.amount,
              t.recurring ? 'Có' : 'Không'
            ].join(',')
          )
        ];
        const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `FinFlow_BaoCao_${currentUser.email.split('@')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast('Đã xuất file báo cáo CSV thành công!');
      });
    }

    const printTxBtn = document.getElementById('printTxBtn');
    if (printTxBtn) {
      printTxBtn.addEventListener('click', () => {
        if (!isPremium()) {
          showToast('Tính năng In / Xuất PDF chỉ có trên gói FinFlow Partner!');
          return;
        }
        window.print();
      });
    }

    // Wallets forms & delete
    const addWalletForm = toggleInlineForm('toggleAddWalletBtn', 'addWalletForm');
    if (addWalletForm) {
      const wtSelect = document.getElementById('newWalletType');
      const wtWrap = document.getElementById('walletCustomTypeWrap');
      const wtInput = document.getElementById('walletCustomTypeInput');
      const wtErr = document.getElementById('walletCustomTypeError');

      const syncWalletTypeCustom = () => {
        const isOther = wtSelect && wtSelect.value === 'Khác';
        if (wtWrap) wtWrap.classList.toggle('is-visible', isOther);
        if (wtErr) wtErr.classList.remove('is-visible');
        if (isOther && wtInput) wtInput.focus();
      };
      if (wtSelect) wtSelect.addEventListener('change', syncWalletTypeCustom);

      addWalletForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('newWalletName').value.trim();
        let type = wtSelect.value;
        const balance = Auth.parseMoneyInput(document.getElementById('newWalletBal').value);
        if (!name) return;

        if (type === 'Khác') {
          const res = Auth.addCustomCategory(currentUser.email, 'walletTypes', wtInput.value, BASE_WALLET_TYPES);
          if (!res.ok) {
            wtErr.textContent = res.message;
            wtErr.classList.add('is-visible');
            wtInput.focus();
            return;
          }
          type = res.value;
        }

        userData.wallets.push({ id: 'w' + Date.now(), name, type, balance });
        persist();
        showToast(`Đã thêm ví "${name}" (${type}).`);
        render();
      });
    }

    const transferForm = toggleInlineForm('toggleTransferBtn', 'transferForm');
    if (transferForm) {
      transferForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fromId = document.getElementById('trFrom').value;
        const toId = document.getElementById('trTo').value;
        const amt = Auth.parseMoneyInput(document.getElementById('trAmount').value);
        if (fromId === toId) {
          showToast('Vui lòng chọn 2 ví khác nhau để chuyển tiền.');
          return;
        }
        const fromW = userData.wallets.find((w) => w.id === fromId);
        const toW = userData.wallets.find((w) => w.id === toId);
        if (!fromW || !toW || amt <= 0) {
          showToast('Vui lòng nhập số tiền chuyển hợp lệ.');
          return;
        }
        if (fromW.balance < amt) {
          showToast(`Số dư ví "${fromW.name}" không đủ để chuyển.`);
          return;
        }
        fromW.balance -= amt;
        toW.balance += amt;
        persist();
        showToast(`Đã chuyển ${formatVND(amt)} từ ${fromW.name} sang ${toW.name}!`);
        render();
      });
    }

    viewContainer.querySelectorAll('[data-edit-wallet]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const w = userData.wallets.find((x) => x.id === btn.dataset.editWallet);
        if (!w) return;
        const typeOpts = uniqueCaseInsensitive([...getWalletTypes().filter((t) => t !== 'Khác'), w.type]);
        openCrudModal({
          title: `Chỉnh sửa ví "${w.name}"`,
          fields: [
            { name: 'name', label: 'Tên ví / ngân hàng', type: 'text', value: w.name },
            { name: 'type', label: 'Loại ví', type: 'select', value: w.type, options: typeOpts },
            { name: 'balance', label: 'Số dư hiện tại (VNĐ)', type: 'money', value: w.balance, min: 0 }
          ],
          onSubmit: (vals) => {
            if (!vals.name) return false;
            const oldName = w.name;
            w.name = vals.name;
            w.type = vals.type;
            w.balance = Number(vals.balance) || 0;
            if (oldName !== w.name) {
              userData.transactions.forEach((t) => {
                if (t.wallet === oldName) t.wallet = w.name;
              });
            }
            persist();
            showToast(`Đã cập nhật ví "${w.name}".`);
            render();
          }
        });
      });
    });

    viewContainer.querySelectorAll('[data-del-wallet]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const w = userData.wallets.find((x) => x.id === btn.dataset.delWallet);
        if (!w || userData.wallets.length <= 1) return;
        openConfirmModal({
          title: 'Xóa ví / tài khoản',
          message: `Bạn có chắc muốn xóa ví <strong>"${esc(w.name)}"</strong> (số dư ${formatVND(w.balance)})?`,
          onConfirm: () => {
            const idx = userData.wallets.findIndex((x) => x.id === w.id);
            if (idx === -1 || userData.wallets.length <= 1) return;
            const removed = userData.wallets.splice(idx, 1)[0];
            persist();
            showToast(`Đã xóa ví "${removed.name}".`);
            render();
          }
        });
      });
    });

    // Income source forms & toggle/delete
    const addIncomeForm = toggleInlineForm('toggleAddIncomeBtn', 'addIncomeForm');
    if (addIncomeForm) {
      addIncomeForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('newIncName').value.trim();
        const type = document.getElementById('newIncType').value;
        const monthlyAvg = Auth.parseMoneyInput(document.getElementById('newIncAvg').value);
        if (!name || monthlyAvg <= 0) {
          showToast('Vui lòng nhập tên nguồn thu và mức trung bình/tháng hợp lệ.');
          return;
        }
        const vol = type === 'stable' ? 5 : 28;
        userData.incomeSources.push({
          id: 'inc' + Date.now(),
          name,
          type,
          monthlyAvg,
          volatility: vol,
          trend: '+6%',
          note: 'Nguồn thu mới thêm',
          monthlyBreakdown: [0.92, 1.05, 0.9, 1.1, 0.98, 1.04].map((f) => Math.round(monthlyAvg * f))
        });
        persist();
        showToast(`Đã thêm nguồn thu "${name}".`);
        render();
      });
    }

    viewContainer.querySelectorAll('[data-toggle-inc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const inc = userData.incomeSources.find((i) => i.id === btn.dataset.toggleInc);
        if (!inc) return;
        inc.type = inc.type === 'stable' ? 'variable' : 'stable';
        inc.volatility = inc.type === 'stable' ? 5 : 30;
        persist();
        showToast(`Đã chuyển "${inc.name}" sang nhóm ${inc.type === 'stable' ? 'Ổn định' : 'Biến động'}.`);
        render();
      });
    });

    viewContainer.querySelectorAll('[data-edit-inc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const inc = userData.incomeSources.find((i) => i.id === btn.dataset.editInc);
        if (!inc) return;
        openCrudModal({
          title: `Chỉnh sửa nguồn thu "${inc.name}"`,
          fields: [
            { name: 'name', label: 'Tên nguồn thu', type: 'text', value: inc.name },
            {
              name: 'type',
              label: 'Phân loại',
              type: 'select',
              value: inc.type,
              options: [
                { value: 'stable', label: 'Ổn định' },
                { value: 'variable', label: 'Biến động' }
              ]
            },
            { name: 'monthlyAvg', label: 'Trung bình/tháng (VNĐ)', type: 'money', value: inc.monthlyAvg, min: 100000 },
            { name: 'note', label: 'Ghi chú', type: 'text', value: inc.note || '', required: false }
          ],
          onSubmit: (vals) => {
            if (!vals.name || !(vals.monthlyAvg > 0)) return false;
            const oldName = inc.name;
            const oldAvg = Number(inc.monthlyAvg) || 1;
            const ratio = vals.monthlyAvg / oldAvg;
            inc.name = vals.name;
            if (inc.type !== vals.type) {
              inc.type = vals.type;
              inc.volatility = vals.type === 'stable' ? 5 : 30;
            }
            inc.monthlyAvg = vals.monthlyAvg;
            inc.note = vals.note;
            if (Array.isArray(inc.monthlyBreakdown) && ratio > 0) {
              inc.monthlyBreakdown = inc.monthlyBreakdown.map((v) => Math.round(v * ratio));
            }
            if (oldName !== inc.name) {
              userData.transactions.forEach((t) => {
                if (t.type === 'income' && t.category === oldName) t.category = inc.name;
              });
            }
            persist();
            showToast(`Đã cập nhật nguồn thu "${inc.name}".`);
            render();
          }
        });
      });
    });

    viewContainer.querySelectorAll('[data-del-inc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const inc = userData.incomeSources.find((i) => i.id === btn.dataset.delInc);
        if (!inc) return;
        openConfirmModal({
          title: 'Xóa nguồn thu nhập',
          message: `Bạn có chắc muốn xóa nguồn thu <strong>"${esc(inc.name)}"</strong>?`,
          onConfirm: () => {
            const idx = userData.incomeSources.findIndex((i) => i.id === inc.id);
            if (idx === -1) return;
            const removed = userData.incomeSources.splice(idx, 1)[0];
            persist();
            showToast(`Đã xóa nguồn thu "${removed.name}".`);
            render();
          }
        });
      });
    });

    // Budgets & Goals
    const addBudgetForm = toggleInlineForm('toggleAddBudgetBtn', 'addBudgetForm');
    if (addBudgetForm) {
      const bCatSel = document.getElementById('newBudgetCat');
      const bWrap = document.getElementById('budgetCustomCatWrap');
      const bInput = document.getElementById('budgetCustomCatInput');
      const bErr = document.getElementById('budgetCustomCatError');

      const syncBudgetCustom = () => {
        const isOther = bCatSel && bCatSel.value === 'Khác';
        if (bWrap) bWrap.classList.toggle('is-visible', isOther);
        if (bErr) bErr.classList.remove('is-visible');
        if (isOther && bInput) bInput.focus();
      };
      if (bCatSel) bCatSel.addEventListener('change', syncBudgetCustom);

      addBudgetForm.addEventListener('submit', (e) => {
        e.preventDefault();
        let category = bCatSel.value;
        const limit = Auth.parseMoneyInput(document.getElementById('newBudgetLimit').value);
        if (limit < 100000) {
          showToast('Hạn mức ngân sách cần tối thiểu 100.000đ.');
          return;
        }

        if (category === 'Khác') {
          const res = Auth.addCustomCategory(currentUser.email, 'expense', bInput.value, BASE_EXPENSE_CATEGORIES);
          if (!res.ok) {
            bErr.textContent = res.message;
            bErr.classList.add('is-visible');
            bInput.focus();
            return;
          }
          category = res.value;
        }

        const existing = userData.budgets.find((b) => b.category === category);
        if (existing) existing.limit = limit;
        else userData.budgets.push({ id: 'b' + Date.now(), category, limit });
        persist();
        showToast(`Đã lưu ngân sách "${category}" (${formatVND(limit)}).`);
        render();
      });
    }

    viewContainer.querySelectorAll('[data-edit-budget]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const b = userData.budgets.find((x) => x.id === btn.dataset.editBudget);
        if (!b) return;
        const catOpts = uniqueCaseInsensitive([...getExpenseCategories().filter((c) => c !== 'Khác'), b.category]);
        openCrudModal({
          title: `Chỉnh sửa ngân sách "${b.category}"`,
          fields: [
            { name: 'category', label: 'Danh mục chi tiêu', type: 'select', value: b.category, options: catOpts },
            { name: 'limit', label: 'Hạn mức tháng (VNĐ)', type: 'money', value: b.limit, min: 100000 }
          ],
          onSubmit: (vals) => {
            if (!vals.category || !(vals.limit >= 100000)) return false;
            b.category = vals.category;
            b.limit = vals.limit;
            persist();
            showToast(`Đã cập nhật ngân sách "${b.category}" (${formatVND(b.limit)}).`);
            render();
          }
        });
      });
    });

    viewContainer.querySelectorAll('[data-del-budget]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const b = userData.budgets.find((x) => x.id === btn.dataset.delBudget);
        if (!b) return;
        openConfirmModal({
          title: 'Xóa ngân sách',
          message: `Bạn có chắc muốn xóa ngân sách danh mục <strong>"${esc(b.category)}"</strong> (${formatVND(b.limit)})?`,
          onConfirm: () => {
            const idx = userData.budgets.findIndex((x) => x.id === b.id);
            if (idx === -1) return;
            const removed = userData.budgets.splice(idx, 1)[0];
            persist();
            showToast(`Đã xóa ngân sách "${removed.category}".`);
            render();
          }
        });
      });
    });

    const addGoalForm = toggleInlineForm('toggleAddGoalBtn', 'addGoalForm');
    if (addGoalForm) {
      addGoalForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('newGoalName').value.trim();
        const target = Auth.parseMoneyInput(document.getElementById('newGoalTarget').value);
        const saved = Auth.parseMoneyInput(document.getElementById('newGoalSaved').value);
        const monthlyContribution = Auth.parseMoneyInput(document.getElementById('newGoalMonthly').value) || 500000;
        if (!name || target <= 0) {
          showToast('Vui lòng nhập tên và số tiền mục tiêu hợp lệ.');
          return;
        }
        userData.goals.push({ id: 'g' + Date.now(), name, target, saved: Math.min(saved, target), monthlyContribution });
        persist();
        showToast(`Đã tạo mục tiêu "${name}".`);
        render();
      });
    }

    viewContainer.querySelectorAll('[data-boost-goal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const goal = userData.goals.find((g) => g.id === btn.dataset.boostGoal);
        const amt = Number(btn.dataset.amt) || 1000000;
        if (!goal) return;
        goal.saved = Math.min(goal.target, goal.saved + amt);
        persist();
        showToast(`Đã nạp +${formatVND(amt)} vào mục tiêu "${goal.name}"!`);
        render();
      });
    });

    viewContainer.querySelectorAll('[data-custom-goal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const goal = userData.goals.find((g) => g.id === btn.dataset.customGoal);
        if (!goal) return;
        openCrudModal({
          title: `Nạp tiền vào "${goal.name}"`,
          submitLabel: 'Xác nhận nạp',
          fields: [
            { name: 'amount', label: 'Số tiền muốn nạp (VNĐ)', type: 'money', value: 1500000, min: 10000, placeholder: '1.500.000' }
          ],
          onSubmit: (vals) => {
            if (!(vals.amount > 0)) return false;
            goal.saved = Math.min(goal.target, goal.saved + vals.amount);
            persist();
            showToast(`Đã nạp +${formatVND(vals.amount)} vào mục tiêu "${goal.name}"!`);
            render();
          }
        });
      });
    });

    viewContainer.querySelectorAll('[data-edit-goal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const g = userData.goals.find((x) => x.id === btn.dataset.editGoal);
        if (!g) return;
        openCrudModal({
          title: `Chỉnh sửa mục tiêu "${g.name}"`,
          fields: [
            { name: 'name', label: 'Tên mục tiêu', type: 'text', value: g.name },
            { name: 'target', label: 'Số tiền mục tiêu (VNĐ)', type: 'money', value: g.target, min: 100000 },
            { name: 'saved', label: 'Đã tiết kiệm (VNĐ)', type: 'money', value: g.saved, min: 0 },
            { name: 'monthlyContribution', label: 'Góp dự kiến/tháng (VNĐ)', type: 'money', value: g.monthlyContribution, min: 50000 }
          ],
          onSubmit: (vals) => {
            if (!vals.name || !(vals.target > 0)) return false;
            g.name = vals.name;
            g.target = vals.target;
            g.saved = Math.min(Math.max(0, vals.saved || 0), vals.target);
            g.monthlyContribution = Math.max(50000, vals.monthlyContribution || 500000);
            persist();
            showToast(`Đã cập nhật mục tiêu "${g.name}".`);
            render();
          }
        });
      });
    });

    viewContainer.querySelectorAll('[data-del-goal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const g = userData.goals.find((x) => x.id === btn.dataset.delGoal);
        if (!g) return;
        openConfirmModal({
          title: 'Xóa mục tiêu tài chính',
          message: `Bạn có chắc muốn xóa mục tiêu <strong>"${esc(g.name)}"</strong>?`,
          onConfirm: () => {
            const idx = userData.goals.findIndex((x) => x.id === g.id);
            if (idx === -1) return;
            const removed = userData.goals.splice(idx, 1)[0];
            persist();
            showToast(`Đã xóa mục tiêu "${removed.name}".`);
            render();
          }
        });
      });
    });

    // Forecast & What-if controls
    viewContainer.querySelectorAll('[data-forecast-days]').forEach((btn) => {
      btn.addEventListener('click', () => {
        forecastDays = Number(btn.dataset.forecastDays) || 30;
        render();
      });
    });

    const sfForm = document.getElementById('safetyFloorForm');
    if (sfForm) {
      sfForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const val = Auth.parseMoneyInput(document.getElementById('safetyFloorInput').value);
        if (val >= 500000) {
          userData.safetyFloor = val;
          persist();
          showToast(`Đã cập nhật ngưỡng số dư an toàn thành ${formatVND(val)}.`);
          render();
        } else {
          showToast('Mức số dư an toàn cần tối thiểu 500.000đ.');
        }
      });
    }

    const sInc = document.getElementById('whatIfIncome');
    const sExp = document.getElementById('whatIfExpense');
    const sShock = document.getElementById('whatIfShock');
    if (sInc && sExp && sShock) {
      sInc.addEventListener('input', (e) => { whatIfState.incomeDeltaPct = Number(e.target.value); updateForecastLive(); });
      sExp.addEventListener('input', (e) => { whatIfState.expenseCutPct = Number(e.target.value); updateForecastLive(); });
      sShock.addEventListener('input', (e) => { whatIfState.shockCost = Number(e.target.value); updateForecastLive(); });

      viewContainer.querySelectorAll('[data-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = btn.dataset.preset;
          if (p === 'optimize') { whatIfState.incomeDeltaPct = 10; whatIfState.expenseCutPct = 20; whatIfState.shockCost = 0; }
          else { whatIfState.incomeDeltaPct = 0; whatIfState.expenseCutPct = 0; whatIfState.shockCost = 0; }
          sInc.value = whatIfState.incomeDeltaPct;
          sExp.value = whatIfState.expenseCutPct;
          sShock.value = whatIfState.shockCost;
          updateForecastLive();
        });
      });
    }

    // Freelancer Studio Forms & Actions
    const addInvForm = toggleInlineForm('toggleAddInvBtn', 'addInvForm');
    if (addInvForm) {
      addInvForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const client = document.getElementById('newInvClient').value;
        const title = document.getElementById('newInvTitle').value.trim();
        const amount = Auth.parseMoneyInput(document.getElementById('newInvAmount').value);
        const dueDate = document.getElementById('newInvDue').value;
        if (!title || amount <= 0) {
          showToast('Vui lòng nhập nội dung và số tiền hóa đơn hợp lệ.');
          return;
        }
        const seq = String((userData.invoices.length || 0) + 15).padStart(3, '0');
        userData.invoices.unshift({
          id: `INV-2026-${seq}`,
          client,
          title,
          amount,
          dueDate,
          status: 'pending'
        });
        persist();
        showToast(`Đã tạo hóa đơn INV-2026-${seq} cho ${client}.`);
        render();
      });
    }

    const addProjForm = toggleInlineForm('toggleAddProjBtn', 'addProjForm');
    if (addProjForm) {
      addProjForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('newProjName').value.trim();
        const client = document.getElementById('newProjClient').value;
        const contractValue = Auth.parseMoneyInput(document.getElementById('newProjVal').value);
        const cost = Auth.parseMoneyInput(document.getElementById('newProjCost').value);
        if (!name || contractValue <= 0) {
          showToast('Vui lòng nhập tên dự án và giá trị hợp đồng hợp lệ.');
          return;
        }
        userData.projects.unshift({ id: 'p' + Date.now(), name, client, contractValue, cost, status: 'Đang thực hiện' });
        const cl = userData.clients.find((c) => c.name === client);
        if (cl) cl.projectsCount = (cl.projectsCount || 0) + 1;
        persist();
        showToast(`Đã thêm dự án "${name}".`);
        render();
      });
    }

    viewContainer.querySelectorAll('[data-proj-status]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const p = userData.projects.find((x) => x.id === sel.dataset.projStatus);
        if (!p) return;
        p.status = sel.value;
        persist();
        showToast(`Đã cập nhật trạng thái "${p.name}" → ${p.status}.`);
      });
    });

    const addClientForm = toggleInlineForm('toggleAddClientBtn', 'addClientForm');
    if (addClientForm) {
      addClientForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('newClientName').value.trim();
        const contact = document.getElementById('newClientContact').value.trim();
        const status = document.getElementById('newClientStatus').value;
        if (!name || !contact) return;
        userData.clients.unshift({ id: 'c' + Date.now(), name, contact, projectsCount: 0, status });
        persist();
        showToast(`Đã thêm khách hàng "${name}".`);
        render();
      });
    }

    viewContainer.querySelectorAll('[data-view-inv]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const inv = userData.invoices.find((i) => i.id === btn.dataset.viewInv);
        if (!inv) return;
        const isLightTheme = document.documentElement.getAttribute('data-theme') === 'light';
        const invoiceLogoSrc = isLightTheme ? 'assets/icons/Logo2-light.png' : 'assets/icons/Logo2.png';
        invoicePreviewBody.innerHTML = `
          <div class="invoice-paper">
            <div class="invoice-paper-head">
              <div>
                <img src="${invoiceLogoSrc}" alt="Logo FinFlow" style="height:26px; margin-bottom:0.4rem;" />
                <div class="text-muted" style="font-size:0.78rem;">Người phát hành: <strong>${esc(currentUser.name)}</strong></div>
                <div class="text-muted" style="font-size:0.78rem;">Email: ${esc(currentUser.email)}</div>
              </div>
              <div class="invoice-meta">
                <div class="invoice-id">${esc(inv.id)}</div>
                <div class="text-muted" style="font-size:0.78rem; white-space:nowrap;">Hạn thanh toán: ${inv.dueDate}</div>
              </div>
            </div>
            <div style="margin-bottom:1rem;">
              <div class="text-muted" style="font-size:0.76rem;">Khách hàng:</div>
              <div style="font-size:1rem; font-weight:700;">${esc(inv.client)}</div>
            </div>
            <table class="dash-table" style="min-width:0; margin-bottom:1rem;">
              <thead><tr><th>Hạng mục</th><th class="dash-cell-amount">Thành tiền</th></tr></thead>
              <tbody><tr><td>${esc(inv.title)}</td><td class="dash-cell-amount">${formatVND(inv.amount)}</td></tr></tbody>
            </table>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:0.75rem; flex-wrap:wrap; padding-top:0.75rem; border-top:1px solid rgba(148,163,184,0.2);">
              <span class="badge ${inv.status === 'paid' ? 'badge--paid' : inv.status === 'overdue' ? 'badge--overdue' : 'badge--pending'}">
                ${inv.status === 'paid' ? 'Đã thanh toán' : inv.status === 'overdue' ? 'Quá hạn' : 'Chờ thanh toán'}
              </span>
              <div class="invoice-total">Tổng cộng: ${formatVND(inv.amount)}</div>
            </div>
          </div>
        `;
        invoiceModal.classList.add('is-open');
      });
    });

    viewContainer.querySelectorAll('[data-edit-inv]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const inv = userData.invoices.find((i) => i.id === btn.dataset.editInv);
        if (!inv) return;
        const clientOpts = uniqueCaseInsensitive([...(userData.clients || []).map((c) => c.name), inv.client]);
        openCrudModal({
          title: `Chỉnh sửa hóa đơn ${inv.id}`,
          fields: [
            { name: 'client', label: 'Khách hàng', type: 'select', value: inv.client, options: clientOpts },
            { name: 'title', label: 'Nội dung hóa đơn', type: 'text', value: inv.title },
            { name: 'amount', label: 'Số tiền (VNĐ)', type: 'money', value: inv.amount, min: 100000 },
            { name: 'dueDate', label: 'Hạn thanh toán', type: 'date', value: inv.dueDate },
            {
              name: 'status',
              label: 'Trạng thái',
              type: 'select',
              value: inv.status,
              options: [
                { value: 'pending', label: 'Chờ thanh toán' },
                { value: 'overdue', label: 'Quá hạn' },
                { value: 'paid', label: 'Đã thanh toán' }
              ]
            }
          ],
          onSubmit: (vals) => {
            if (!vals.title || !(vals.amount > 0)) return false;
            inv.client = vals.client;
            inv.title = vals.title;
            inv.amount = vals.amount;
            inv.dueDate = vals.dueDate;
            inv.status = vals.status;
            persist();
            showToast(`Đã cập nhật hóa đơn ${inv.id}.`);
            render();
          }
        });
      });
    });

    viewContainer.querySelectorAll('[data-del-inv]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const inv = userData.invoices.find((i) => i.id === btn.dataset.delInv);
        if (!inv) return;
        openConfirmModal({
          title: 'Xóa hóa đơn (Invoice)',
          message: `Bạn có chắc muốn xóa hóa đơn <strong>${esc(inv.id)}</strong> (${esc(inv.client)} — ${formatVND(inv.amount)})?`,
          onConfirm: () => {
            const idx = userData.invoices.findIndex((i) => i.id === inv.id);
            if (idx === -1) return;
            userData.invoices.splice(idx, 1);
            persist();
            showToast(`Đã xóa hóa đơn ${inv.id}.`);
            render();
          }
        });
      });
    });

    viewContainer.querySelectorAll('[data-edit-proj]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = userData.projects.find((x) => x.id === btn.dataset.editProj);
        if (!p) return;
        const clientOpts = uniqueCaseInsensitive([...(userData.clients || []).map((c) => c.name), p.client]);
        openCrudModal({
          title: `Chỉnh sửa dự án "${p.name}"`,
          fields: [
            { name: 'name', label: 'Tên dự án', type: 'text', value: p.name },
            { name: 'client', label: 'Khách hàng', type: 'select', value: p.client, options: clientOpts },
            { name: 'contractValue', label: 'Giá trị hợp đồng (VNĐ)', type: 'money', value: p.contractValue, min: 100000 },
            { name: 'cost', label: 'Chi phí phát sinh (VNĐ)', type: 'money', value: p.cost, min: 0 },
            {
              name: 'status',
              label: 'Trạng thái',
              type: 'select',
              value: p.status === 'Đang thực hiện' ? 'Đang thực hiện' : 'Hoàn tất',
              options: ['Đang thực hiện', 'Hoàn tất']
            }
          ],
          onSubmit: (vals) => {
            if (!vals.name || !(vals.contractValue > 0)) return false;
            const oldClient = p.client;
            p.name = vals.name;
            p.client = vals.client;
            p.contractValue = vals.contractValue;
            p.cost = Math.max(0, vals.cost || 0);
            p.status = vals.status;
            if (oldClient !== p.client) {
              const prevCl = userData.clients.find((c) => c.name === oldClient);
              if (prevCl && prevCl.projectsCount > 0) prevCl.projectsCount -= 1;
              const nextCl = userData.clients.find((c) => c.name === p.client);
              if (nextCl) nextCl.projectsCount = (nextCl.projectsCount || 0) + 1;
            }
            persist();
            showToast(`Đã cập nhật dự án "${p.name}".`);
            render();
          }
        });
      });
    });

    viewContainer.querySelectorAll('[data-del-proj]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = userData.projects.find((x) => x.id === btn.dataset.delProj);
        if (!p) return;
        openConfirmModal({
          title: 'Xóa dự án',
          message: `Bạn có chắc muốn xóa dự án <strong>"${esc(p.name)}"</strong> (${esc(p.client)})?`,
          onConfirm: () => {
            const idx = userData.projects.findIndex((x) => x.id === p.id);
            if (idx === -1) return;
            const removed = userData.projects.splice(idx, 1)[0];
            const cl = userData.clients.find((c) => c.name === removed.client);
            if (cl && cl.projectsCount > 0) cl.projectsCount -= 1;
            persist();
            showToast(`Đã xóa dự án "${removed.name}".`);
            render();
          }
        });
      });
    });

    viewContainer.querySelectorAll('[data-edit-client]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const c = userData.clients.find((x) => x.id === btn.dataset.editClient);
        if (!c) return;
        const statusOpts = uniqueCaseInsensitive(['Đang hợp tác', 'Đang triển khai', 'Chờ thanh toán', 'Tiềm năng', 'Hoàn tất', c.status]);
        openCrudModal({
          title: `Chỉnh sửa khách hàng "${c.name}"`,
          fields: [
            { name: 'name', label: 'Tên khách hàng / công ty', type: 'text', value: c.name },
            { name: 'contact', label: 'Email liên hệ', type: 'email', value: c.contact },
            { name: 'status', label: 'Trạng thái', type: 'select', value: c.status, options: statusOpts }
          ],
          onSubmit: (vals) => {
            if (!vals.name || !vals.contact) return false;
            const oldName = c.name;
            c.name = vals.name;
            c.contact = vals.contact;
            c.status = vals.status;
            if (oldName !== c.name) {
              (userData.projects || []).forEach((p) => { if (p.client === oldName) p.client = c.name; });
              (userData.invoices || []).forEach((inv) => { if (inv.client === oldName) inv.client = c.name; });
            }
            persist();
            showToast(`Đã cập nhật khách hàng "${c.name}".`);
            render();
          }
        });
      });
    });

    viewContainer.querySelectorAll('[data-del-client]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const c = userData.clients.find((x) => x.id === btn.dataset.delClient);
        if (!c) return;
        openConfirmModal({
          title: 'Xóa khách hàng',
          message: `Bạn có chắc muốn xóa khách hàng <strong>"${esc(c.name)}"</strong>?`,
          onConfirm: () => {
            const idx = userData.clients.findIndex((x) => x.id === c.id);
            if (idx === -1) return;
            const removed = userData.clients.splice(idx, 1)[0];
            persist();
            showToast(`Đã xóa khách hàng "${removed.name}".`);
            render();
          }
        });
      });
    });

    viewContainer.querySelectorAll('[data-pay-inv]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const inv = userData.invoices.find((i) => i.id === btn.dataset.payInv);
        if (!inv || inv.status === 'paid') return;
        inv.status = 'paid';
        const firstWallet = userData.wallets[0];
        if (firstWallet) firstWallet.balance += inv.amount;
        userData.transactions.unshift({
          id: 't' + Date.now(),
          date: new Date().toISOString().slice(0, 10),
          title: `Thu công nợ ${inv.id} — ${inv.client}`,
          category: userData.incomeSources[1]?.name || 'Dự án Freelance',
          wallet: firstWallet ? firstWallet.name : 'Ngân hàng',
          type: 'income',
          amount: inv.amount,
          recurring: false
        });
        persist();
        showToast(`Đã thu ${formatVND(inv.amount)} từ ${inv.client} và cộng vào ví!`);
        render();
      });
    });
  }

  /* ========================================================================
     ADD / EDIT TRANSACTION MODAL (WITH CUSTOM "KHÁC" CATEGORY SUPPORT)
     ======================================================================== */
  function isOtherOptionValue(val) {
    return val === 'Khác' || val === 'Thu nhập khác';
  }

  function syncTxCustomCategoryUI(shouldFocus) {
    const isOther = isOtherOptionValue(txCategorySelect.value);
    txCustomCategoryWrap.classList.toggle('is-visible', isOther);
    txCustomCategoryError.classList.remove('is-visible');
    if (isOther) {
      txCustomCategoryInput.placeholder =
        txTypeSelect.value === 'income'
          ? 'VD: Cho thuê xe, Cổ tức, Làm thêm cuối tuần...'
          : 'VD: Thú cưng, Học phí, Sức khỏe, Quà tặng...';
      if (shouldFocus) txCustomCategoryInput.focus();
    } else {
      txCustomCategoryInput.value = '';
    }
  }

  function renderTxCustomCategoryChips() {
    const group = txTypeSelect.value === 'income' ? 'income' : 'expense';
    const list = getCustomCats()[group] || [];
    if (list.length === 0) {
      txCustomCategoryChipsWrap.style.display = 'none';
      txCustomCategoryChips.innerHTML = '';
      return;
    }
    txCustomCategoryChipsWrap.style.display = 'block';
    txCustomCategoryChips.innerHTML = list
      .map(
        (name) => `
        <span class="custom-cat-chip">
          <button type="button" class="custom-cat-chip-pick" data-pick-cat="${esc(name)}">${esc(name)}</button>
          <button type="button" class="custom-cat-chip-del" data-remove-cat="${esc(name)}" title="Xóa danh mục tùy chỉnh này">×</button>
        </span>
      `
      )
      .join('');

    txCustomCategoryChips.querySelectorAll('[data-pick-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        txCategorySelect.value = btn.dataset.pickCat;
        syncTxCustomCategoryUI(false);
      });
    });

    txCustomCategoryChips.querySelectorAll('[data-remove-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetName = btn.dataset.removeCat;
        const currentSelected = txCategorySelect.value;
        Auth.removeCustomCategory(currentUser.email, group, targetName);
        populateTxFormOptions(
          currentSelected.toLowerCase() === targetName.toLowerCase() ? '' : currentSelected,
          txWalletSelect.value
        );
        showToast(`Đã xóa danh mục tùy chỉnh "${targetName}".`);
        render();
      });
    });
  }

  function populateTxFormOptions(selectedCat, selectedWallet) {
    const type = txTypeSelect.value;
    const cats = type === 'income' ? getIncomeCategories() : getExpenseCategories();
    if (selectedCat && !cats.some((c) => c.toLowerCase() === selectedCat.toLowerCase())) {
      cats.splice(cats.length - 1, 0, selectedCat);
    }
    txCategorySelect.innerHTML = cats
      .map((c) => `<option value="${esc(c)}" ${c === selectedCat ? 'selected' : ''}>${esc(c)}</option>`)
      .join('');
    txWalletSelect.innerHTML = userData.wallets.length
      ? userData.wallets
          .map((w) => `<option value="${esc(w.name)}" ${w.name === selectedWallet ? 'selected' : ''}>${esc(w.name)} (${formatVND(w.balance)})</option>`)
          .join('')
      : '<option value="Chưa gán ví">Chưa có ví (ghi nhận chung)</option>';
    renderTxCustomCategoryChips();
    syncTxCustomCategoryUI(false);
  }

  function openTxModal(existingTx) {
    txCustomCategoryInput.value = '';
    txCustomCategoryError.classList.remove('is-visible');
    if (existingTx) {
      txModalTitle.textContent = 'Chỉnh sửa giao dịch';
      txEditIdInput.value = existingTx.id;
      txTypeSelect.value = existingTx.type;
      document.getElementById('txTitle').value = existingTx.title;
      document.getElementById('txAmount').value = Auth.formatMoneyInputValue(existingTx.amount);
      document.getElementById('txDate').value = existingTx.date;
      document.getElementById('txRecurring').checked = !!existingTx.recurring;
      populateTxFormOptions(existingTx.category, existingTx.wallet);
    } else {
      txModalTitle.textContent = 'Thêm giao dịch mới';
      txEditIdInput.value = '';
      txForm.reset();
      txTypeSelect.value = 'expense';
      document.getElementById('txDate').value = '2026-12-25';
      populateTxFormOptions('', userData.wallets[0]?.name || '');
    }
    txModal.classList.add('is-open');
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('is-open');
  }

  txTypeSelect.addEventListener('change', () => populateTxFormOptions('', txWalletSelect.value));
  txCategorySelect.addEventListener('change', () => syncTxCustomCategoryUI(true));
  const openAddTxModalBtn = document.getElementById('openAddTxModalBtn');
  if (openAddTxModalBtn) {
    openAddTxModalBtn.addEventListener('click', () => openTxModal(null));
  }
  document.getElementById('printInvoiceBtn').addEventListener('click', () => window.print());

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });
  [txModal, invoiceModal, crudModal].forEach((m) => {
    if (!m) return;
    m.addEventListener('click', (e) => {
      if (e.target === m) m.classList.remove('is-open');
    });
  });

  const txAmountInput = document.getElementById('txAmount');
  if (txAmountInput) Auth.bindMoneyInput(txAmountInput);

  txForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const editId = txEditIdInput.value;
    const type = txTypeSelect.value;
    const title = document.getElementById('txTitle').value.trim();
    const amount = Auth.parseMoneyInput(txAmountInput ? txAmountInput.value : 0);
    const date = document.getElementById('txDate').value;
    let category = txCategorySelect.value;
    const walletName = txWalletSelect.value;
    const recurring = document.getElementById('txRecurring').checked;

    if (!title || !amount || amount < 1000) {
      showToast('Vui lòng nhập mô tả và số tiền hợp lệ (tối thiểu 1.000đ).');
      return;
    }

    if (isOtherOptionValue(category)) {
      const group = type === 'income' ? 'income' : 'expense';
      const existingBase =
        type === 'income' ? userData.incomeSources.map((s) => s.name) : BASE_EXPENSE_CATEGORIES;
      const res = Auth.addCustomCategory(currentUser.email, group, txCustomCategoryInput.value, existingBase);
      if (!res.ok) {
        txCustomCategoryError.textContent = res.message;
        txCustomCategoryError.classList.add('is-visible');
        txCustomCategoryInput.focus();
        return;
      }
      category = res.value;
    }

    if (editId) {
      const idx = userData.transactions.findIndex((t) => t.id === editId);
      if (idx !== -1) {
        const old = userData.transactions[idx];
        const oldWallet = userData.wallets.find((w) => w.name === old.wallet);
        if (oldWallet) oldWallet.balance += old.type === 'income' ? -old.amount : old.amount;

        userData.transactions[idx] = { id: editId, date, title, category, wallet: walletName, type, amount, recurring };
        const newWallet = userData.wallets.find((w) => w.name === walletName);
        if (newWallet) newWallet.balance += type === 'income' ? amount : -amount;
        showToast(`Đã cập nhật giao dịch "${title}" (${category})!`);
      }
    } else {
      userData.transactions.unshift({
        id: 't' + Date.now(),
        date,
        title,
        category,
        wallet: walletName,
        type,
        amount,
        recurring
      });
      const wallet = userData.wallets.find((w) => w.name === walletName);
      if (wallet) wallet.balance += type === 'income' ? amount : -amount;
      showToast(`Đã ghi nhận ${type === 'income' ? 'thu nhập' : 'chi tiêu'} ${formatVND(amount)} — ${category}!`);
    }

    persist();
    txForm.reset();
    txCustomCategoryInput.value = '';
    txEditIdInput.value = '';
    closeModal('txModal');
    render();
  });

  /* ========================================================================
     INTERACTIVE BAR CHART: HOVER TOOLTIP + CLICK/TAP MONTH DETAIL POPOVER
     ======================================================================== */
  let barActiveEl = null;
  let barPopoverOpen = false;

  function ensureBarPopoverNodes() {
    let quickTip = document.getElementById('barQuickTip');
    if (!quickTip) {
      quickTip = document.createElement('div');
      quickTip.id = 'barQuickTip';
      quickTip.className = 'bar-quick-tip';
      quickTip.setAttribute('aria-hidden', 'true');
      document.body.appendChild(quickTip);
    }

    let backdrop = document.getElementById('barPopoverBackdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'barPopoverBackdrop';
      backdrop.className = 'bar-popover-backdrop';
      backdrop.addEventListener('click', () => closeBarPopover());
      document.body.appendChild(backdrop);
    }

    let popover = document.getElementById('barDetailPopover');
    if (!popover) {
      popover = document.createElement('div');
      popover.id = 'barDetailPopover';
      popover.className = 'bar-detail-popover';
      popover.setAttribute('role', 'dialog');
      popover.setAttribute('aria-label', 'Chi tiết Thu Chi theo tháng');
      document.body.appendChild(popover);
    }

    return { quickTip, backdrop, popover };
  }

  function hideBarQuickTip() {
    const quickTip = document.getElementById('barQuickTip');
    if (quickTip) quickTip.classList.remove('is-visible');
  }

  function clearBarHoverClasses() {
    const chart = document.getElementById('overviewBarChart');
    if (chart) {
      chart.classList.remove('has-hover');
      chart.querySelectorAll('.bar-group').forEach((g) => {
        g.classList.remove('is-hovered', 'is-active');
      });
    }
  }

  function closeBarPopover() {
    barPopoverOpen = false;
    barActiveEl = null;

    hideBarQuickTip();
    clearBarHoverClasses();

    const popover = document.getElementById('barDetailPopover');
    const backdrop = document.getElementById('barPopoverBackdrop');
    if (popover) popover.classList.remove('is-open');
    if (backdrop) backdrop.classList.remove('is-open');
  }

  function buildMonthPopoverHTML(monthNum) {
    const m = computeMetrics();
    const idx = m.history.findIndex((h) => parseInt(String(h.month).replace(/\D/g, ''), 10) === monthNum);
    const cur = idx >= 0 ? m.history[idx] : { month: `T${monthNum}`, income: 0, expense: 0 };
    const prev = idx > 0 ? m.history[idx - 1] : null;

    const inc = Number(cur.income || 0);
    const exp = Number(cur.expense || 0);
    const net = inc - exp;
    const savingsPct = inc > 0 ? Math.max(0, Math.round((net / inc) * 100)) : 0;
    const totalFlow = Math.max(1, inc + exp);
    const incRatio = Math.round((inc / totalFlow) * 100);
    const expRatio = 100 - incRatio;

    const incMoM = prev && prev.income > 0 ? Math.round(((inc - prev.income) / prev.income) * 100) : null;
    const expMoM = prev && prev.expense > 0 ? Math.round(((exp - prev.expense) / prev.expense) * 100) : null;
    const prevNet = prev ? prev.income - prev.expense : null;
    const netDelta = prevNet !== null ? net - prevNet : null;

    // Real itemized transactions for YYYY-MM
    const ymKey = `${overviewYear}-${String(monthNum).padStart(2, '0')}`;
    const monthTx = userData.transactions.filter((t) => getMonthFromTx(t) === ymKey);

    const incByCat = {};
    const expByCat = {};
    monthTx.forEach((t) => {
      if (t.type === 'income') incByCat[t.category] = (incByCat[t.category] || 0) + Number(t.amount || 0);
      else expByCat[t.category] = (expByCat[t.category] || 0) + Number(t.amount || 0);
    });

    let incList = Object.entries(incByCat).sort((a, b) => b[1] - a[1]).slice(0, 3);
    // Fallback to real 6-month per-source breakdown (2026 T7..T12) when itemized tx aren't stored
    if (incList.length === 0 && overviewYear === 2026 && monthNum >= 7 && monthNum <= 12) {
      const seriesIdx = monthNum - 7;
      incList = userData.incomeSources
        .map((src) => [src.name, Number((src.monthlyBreakdown && src.monthlyBreakdown[seriesIdx]) || 0)])
        .filter(([, amt]) => amt > 0)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3);
    }

    const expList = Object.entries(expByCat).sort((a, b) => b[1] - a[1]).slice(0, 4);

    // Active half-year average reference for older history months
    const activeHalfSlice = barChartHalf === 'h1' ? m.history.slice(0, 6) : m.history.slice(6, 12);
    const activeHalfLabel = barChartHalf === 'h1' ? `T1–T6/${overviewYear}` : `T7–T12/${overviewYear}`;
    const avgInc = Math.round(activeHalfSlice.reduce((s, h) => s + h.income, 0) / Math.max(1, activeHalfSlice.length));
    const avgExp = Math.round(activeHalfSlice.reduce((s, h) => s + h.expense, 0) / Math.max(1, activeHalfSlice.length));

    const incBreakdownHTML = incList.length
      ? `
        <div class="bp-section">
          <div class="bp-section-title">Nguồn thu chính (${incList.length})</div>
          <div class="bp-list">
            ${incList
              .map(([name, amt]) => {
                const share = inc > 0 ? Math.round((amt / inc) * 100) : 0;
                return `
                  <div class="bp-item">
                    <div class="bp-item-left">
                      <span class="donut-dot" style="background:#34D399; margin-right:0;"></span>
                      <span class="bp-item-name">${esc(name)}</span>
                    </div>
                    <span class="bp-item-amt" style="color:var(--ink-green);">+${formatVND(amt)} <span style="font-weight:500; font-size:0.72rem; color:var(--text-muted);">(${share}%)</span></span>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>`
      : '';

    const expBreakdownHTML = expList.length
      ? `
        <div class="bp-section">
          <div class="bp-section-title">Top danh mục chi tiêu (${expList.length})</div>
          <div class="bp-list">
            ${expList
              .map(([name, amt], i) => {
                const share = exp > 0 ? Math.round((amt / exp) * 100) : 0;
                const dotColor = getCategoryColor(name, i);
                return `
                  <div class="bp-item">
                    <div class="bp-item-left">
                      <span class="donut-dot" style="background:${dotColor}; margin-right:0;"></span>
                      <span class="bp-item-name">${esc(name)}</span>
                    </div>
                    <span class="bp-item-amt" style="color:var(--ink-rose);">-${formatVND(amt)} <span style="font-weight:500; font-size:0.72rem; color:var(--text-muted);">(${share}%)</span></span>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>`
      : `
        <div class="bp-section">
          <div class="bp-section-title">So với trung bình ${activeHalfLabel}</div>
          <div class="bp-note">
            Thu TB: <strong style="color:var(--ink-strong);">${formatVND(avgInc)}</strong> (${inc >= avgInc ? `<span style="color:var(--ink-green);">+${formatShortTr(inc - avgInc)}</span>` : `<span style="color:var(--ink-rose);">-${formatShortTr(avgInc - inc)}</span>`}) ·
            Chi TB: <strong style="color:var(--ink-strong);">${formatVND(avgExp)}</strong> (${exp <= avgExp ? `<span style="color:var(--ink-green);">-${formatShortTr(avgExp - exp)}</span>` : `<span style="color:var(--ink-amber);">+${formatShortTr(exp - avgExp)}</span>`}).
          </div>
        </div>`;

    return `
      <div class="bp-head">
        <div>
          <h3 class="bp-title">Chi tiết Thu – Chi Tháng ${monthNum}/${overviewYear}</h3>
          <p class="bp-subtitle">${monthTx.length > 0 ? `${monthTx.length} giao dịch đã ghi nhận` : 'Dữ liệu tổng hợp theo tháng'}</p>
        </div>
        <button type="button" class="bp-close" id="closeBarPopoverBtn" aria-label="Đóng">✕</button>
      </div>

      <div class="bp-metrics">
        <div class="bp-metric bp-metric--in">
          <span class="bp-metric-label">Tổng Thu</span>
          <span class="bp-metric-val" style="color:var(--ink-green);">${formatVND(inc)}</span>
          ${incMoM !== null ? `<span class="bp-metric-sub" style="color:${incMoM >= 0 ? 'var(--ink-green)' : 'var(--ink-rose)'};">${incMoM >= 0 ? '▲ +' : '▼ '}${incMoM}% vs T${monthNum - 1}</span>` : ''}
        </div>
        <div class="bp-metric bp-metric--out">
          <span class="bp-metric-label">Tổng Chi</span>
          <span class="bp-metric-val" style="color:var(--ink-rose);">${formatVND(exp)}</span>
          ${expMoM !== null ? `<span class="bp-metric-sub" style="color:${expMoM <= 0 ? 'var(--ink-green)' : 'var(--ink-amber)'};">${expMoM > 0 ? '▲ +' : '▼ '}${expMoM}% vs T${monthNum - 1}</span>` : ''}
        </div>
        <div class="bp-metric bp-metric--net">
          <span class="bp-metric-label">Dòng tiền ròng</span>
          <span class="bp-metric-val" style="color:${net >= 0 ? 'var(--ink-indigo)' : 'var(--ink-rose)'};">${net >= 0 ? '+' : ''}${formatVND(net)}</span>
          <span class="bp-metric-sub" style="color:${savingsPct >= 20 ? 'var(--ink-green)' : 'var(--ink-amber)'};">Tiết kiệm ${savingsPct}%</span>
        </div>
      </div>

      <div class="bp-compare-box">
        <div class="bp-compare-head">
          <span>Tỷ trọng Thu <strong style="color:var(--ink-green);">${incRatio}%</strong></span>
          <span>Chi <strong style="color:var(--ink-rose);">${expRatio}%</strong></span>
        </div>
        <div class="bp-ratio-bar" aria-hidden="true">
          <span class="bp-ratio-in" style="width:${incRatio}%"></span>
          <span class="bp-ratio-out" style="width:${expRatio}%"></span>
        </div>
        ${
          netDelta !== null
            ? `<div class="bp-mom-row">
                <span>So với dòng tiền ròng Tháng ${monthNum - 1}:</span>
                <strong style="color:${netDelta >= 0 ? 'var(--ink-green)' : 'var(--ink-rose)'};">${netDelta >= 0 ? '+' : ''}${formatVND(netDelta)}</strong>
              </div>`
            : ''
        }
      </div>

      ${incBreakdownHTML}
      ${expBreakdownHTML}
    `;
  }

  function positionBarPopover(popover, anchorEl) {
    if (window.innerWidth <= 640) {
      popover.style.left = '';
      popover.style.top = '';
      return;
    }

    const r = anchorEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pw = popover.offsetWidth || 400;
    const ph = popover.offsetHeight || 380;
    const margin = 16;
    const gap = 14;

    let left;
    if (r.right + gap + pw <= vw - margin) {
      left = r.right + gap;
    } else if (r.left - gap - pw >= margin) {
      left = r.left - gap - pw;
    } else {
      left = Math.max(margin, Math.min(vw - pw - margin, r.left + r.width / 2 - pw / 2));
    }

    let top = r.top + r.height / 2 - ph / 2;
    top = Math.max(margin, Math.min(vh - ph - margin, top));

    popover.style.left = `${Math.round(left)}px`;
    popover.style.top = `${Math.round(top)}px`;
  }

  function openMonthPopover(monthNum, groupEl, showBackdrop = false) {
    const { backdrop, popover } = ensureBarPopoverNodes();
    const chart = document.getElementById('overviewBarChart');
    hideBarQuickTip();

    if (chart) {
      chart.classList.add('has-hover');
      chart.querySelectorAll('.bar-group').forEach((g) => {
        g.classList.remove('is-hovered', 'is-active');
      });
    }
    groupEl.classList.add('is-active');
    barActiveEl = groupEl;
    barPopoverOpen = true;

    popover.innerHTML = buildMonthPopoverHTML(monthNum);
    const closeBtn = document.getElementById('closeBarPopoverBtn');
    if (closeBtn) closeBtn.addEventListener('click', () => closeBarPopover());

    positionBarPopover(popover, groupEl);
    popover.classList.add('is-open');
    if (showBackdrop || window.innerWidth <= 640) {
      backdrop.classList.add('is-open');
    } else {
      backdrop.classList.remove('is-open');
    }
  }

  function showBarQuickTip(monthNum, groupEl) {
    const { quickTip } = ensureBarPopoverNodes();
    const m = computeMetrics();
    const cur = m.history.find((h) => parseInt(String(h.month).replace(/\D/g, ''), 10) === monthNum);
    if (!cur) return;

    quickTip.innerHTML = `
      <strong>Tháng ${monthNum}/${overviewYear}</strong> ·
      <span style="color:var(--ink-green);">Thu ${formatShortTr(cur.income)}</span> ·
      <span style="color:var(--ink-rose);">Chi ${formatShortTr(cur.expense)}</span>
      <span class="bar-quick-tip-sub">Bấm để xem chi tiết</span>
    `;

    const r = groupEl.getBoundingClientRect();
    const cx = Math.max(120, Math.min(window.innerWidth - 120, r.left + r.width / 2));
    const top = Math.max(12, r.top - 52);
    quickTip.style.left = `${Math.round(cx)}px`;
    quickTip.style.top = `${Math.round(top)}px`;
    quickTip.classList.add('is-visible');
  }

  function bindBarChartPopover() {
    const panel = document.getElementById('barChartPanel');
    const halfToggleBtn = document.getElementById('toggleBarHalfBtn');
    if (panel && halfToggleBtn) {
      halfToggleBtn.addEventListener('click', () => {
        barChartHalf = barChartHalf === 'h1' ? 'h2' : 'h1';
        closeBarPopover();
        panel.innerHTML = buildBarChartPanelInnerHTML(computeMetrics());
        bindBarChartPopover();
      });
    }

    const chart = document.getElementById('overviewBarChart');
    if (!chart) return;

    const groups = chart.querySelectorAll('.bar-group');
    groups.forEach((groupEl) => {
      const monthNum = parseInt(groupEl.dataset.barMonth, 10);

      groupEl.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'touch') return;
        chart.classList.add('has-hover');
        groups.forEach((g) => g.classList.remove('is-hovered'));
        groupEl.classList.add('is-hovered');

        if (!(barPopoverOpen && barActiveEl === groupEl)) {
          showBarQuickTip(monthNum, groupEl);
        }
      });

      groupEl.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'touch') return;
        groupEl.classList.remove('is-hovered');
        hideBarQuickTip();
        if (!barPopoverOpen) {
          chart.classList.remove('has-hover');
        }
      });

      groupEl.addEventListener('click', (e) => {
        e.stopPropagation();
        const isMobile = window.innerWidth <= 640 || e.pointerType === 'touch';
        if (barPopoverOpen && barActiveEl === groupEl) {
          closeBarPopover();
        } else {
          openMonthPopover(monthNum, groupEl, isMobile);
        }
      });

      groupEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openMonthPopover(monthNum, groupEl, window.innerWidth <= 640);
        }
      });
    });
  }

  // Global Esc & outside click dismissal (bound once)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (barPopoverOpen) closeBarPopover();
      if (dashSidebar && dashSidebar.classList.contains('is-open')) {
        dashSidebar.classList.remove('is-open');
        if (dashBackdrop) dashBackdrop.classList.remove('is-open');
      }
      [txModal, invoiceModal, crudModal].forEach((m) => {
        if (m) m.classList.remove('is-open');
      });
    }
  });
  document.addEventListener('click', (e) => {
    if (!barPopoverOpen) return;
    const popover = document.getElementById('barDetailPopover');
    if (popover && !popover.contains(e.target) && !e.target.closest('.bar-group')) {
      closeBarPopover();
    }
  });
  window.addEventListener('resize', () => {
    if (barPopoverOpen && barActiveEl) {
      const popover = document.getElementById('barDetailPopover');
      if (popover) positionBarPopover(popover, barActiveEl);
    }
  });

  /* ========================================================================
     SIDEBAR NAVIGATION, COLLAPSE TOGGLE, MOBILE DRAWER & LOGOUT
     ======================================================================== */
  const dashLayout = document.getElementById('dashLayout');
  const toggleSidebarCollapseBtn = document.getElementById('toggleSidebarCollapseBtn');

  function applySidebarCollapsed(collapsed) {
    if (!dashLayout) return;
    dashLayout.classList.toggle('is-sidebar-collapsed', collapsed);
    if (toggleSidebarCollapseBtn) {
      toggleSidebarCollapseBtn.setAttribute('aria-expanded', String(!collapsed));
      toggleSidebarCollapseBtn.setAttribute('aria-label', collapsed ? 'Mở rộng thanh menu' : 'Thu gọn thanh menu');
      toggleSidebarCollapseBtn.title = collapsed ? 'Mở rộng menu' : 'Thu gọn menu';
    }
  }

  const savedSidebarState = localStorage.getItem('finflow_sidebar_state_v2');
  applySidebarCollapsed(savedSidebarState !== 'expanded');

  if (toggleSidebarCollapseBtn) {
    toggleSidebarCollapseBtn.addEventListener('click', () => {
      const next = !dashLayout.classList.contains('is-sidebar-collapsed');
      applySidebarCollapsed(next);
      localStorage.setItem('finflow_sidebar_state_v2', next ? 'collapsed' : 'expanded');
    });
  }

  document.querySelectorAll('.dash-nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.tab;
      dashSidebar.classList.remove('is-open');
      dashBackdrop.classList.remove('is-open');
      render();
    });
  });

  const openSidebarBtn = document.getElementById('openSidebarBtn');
  const closeSidebarBtn = document.getElementById('closeSidebarBtn');
  const closeDrawer = () => {
    dashSidebar.classList.remove('is-open');
    dashBackdrop.classList.remove('is-open');
  };
  if (openSidebarBtn) {
    openSidebarBtn.addEventListener('click', () => {
      dashSidebar.classList.add('is-open');
      dashBackdrop.classList.add('is-open');
    });
  }
  if (closeSidebarBtn) closeSidebarBtn.addEventListener('click', closeDrawer);
  dashBackdrop.addEventListener('click', closeDrawer);
  window.addEventListener('resize', () => {
    if (window.innerWidth > 1024 && dashSidebar.classList.contains('is-open')) {
      closeDrawer();
    }
  });

  document.getElementById('logoutBtn').addEventListener('click', () => {
    Auth.logout();
    window.location.href = 'index.html';
  });

  render();

  const initialAction = urlParams.get('action');
  if (initialAction === 'add-tx') {
    openTxModal(null);
  } else if (initialAction === 'add-wallet') {
    const f = document.getElementById('addWalletForm');
    if (f) f.style.display = 'block';
    const inp = document.getElementById('newWalletName');
    if (inp) inp.focus();
  } else if (initialAction === 'add-goal') {
    const f = document.getElementById('addGoalForm');
    if (f) f.style.display = 'block';
    const inp = document.getElementById('newGoalName');
    if (inp) inp.focus();
  }
})();

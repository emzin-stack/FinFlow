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
  const validTabs = ['overview', 'transactions', 'wallets', 'budgets', 'forecast', 'freelancer'];
  const requestedTab = urlParams.get('tab');
  let activeTab = validTabs.includes(requestedTab) ? requestedTab : 'overview';
  let overviewPeriod = '1m'; // '1m' | '3m' | '6m' | '12m'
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

  const DONUT_COLORS = ['#38BDF8', '#6366F1', '#22C55E', '#F59E0B', '#EC4899', '#14B8A6', '#A78BFA', '#FB7185', '#2DD4BF'];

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
    if (abs >= 1000000) return (val / 1000000).toFixed(abs >= 10000000 ? 0 : 1) + 'tr';
    if (abs >= 1000) return Math.round(val / 1000) + 'k';
    return String(val);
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

  function computeDecTotals() {
    const decTx = userData.transactions.filter((t) => getMonthFromTx(t) === '2026-12');
    const income = decTx.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0);
    const expense = decTx.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0);
    return { income, expense, tx: decTx };
  }

  function getSyncedHistory() {
    const dec = computeDecTotals();
    return userData.monthlyHistory.map((item, idx) =>
      idx === userData.monthlyHistory.length - 1
        ? { ...item, income: dec.income, expense: dec.expense }
        : item
    );
  }

  function computeMetrics() {
    const totalBalance = userData.wallets.reduce((sum, w) => sum + Number(w.balance || 0), 0);
    const history = getSyncedHistory();
    const dec = computeDecTotals();
    const prevMonth = history[history.length - 2] || { income: dec.income, expense: dec.expense };

    const periodCount = overviewPeriod === '1m' ? 1 : overviewPeriod === '3m' ? 3 : overviewPeriod === '6m' ? 6 : 12;
    const periodSlice = history.slice(-periodCount);

    const periodIncome = periodSlice.reduce((s, h) => s + h.income, 0);
    const periodExpense = periodSlice.reduce((s, h) => s + h.expense, 0);
    const netFlow = periodIncome - periodExpense;
    const savingsRate = periodIncome > 0 ? Math.max(0, Math.round((netFlow / periodIncome) * 100)) : 0;

    // Expense breakdown by category from actual transactions matching period
    let txPool = userData.transactions;
    if (overviewPeriod === '1m') txPool = txPool.filter((t) => getMonthFromTx(t) === '2026-12');
    else if (overviewPeriod === '3m') txPool = txPool.filter((t) => ['2026-10', '2026-11', '2026-12'].includes(getMonthFromTx(t)));

    const expenseByCat = {};
    txPool
      .filter((t) => t.type === 'expense')
      .forEach((t) => {
        expenseByCat[t.category] = (expenseByCat[t.category] || 0) + Number(t.amount || 0);
      });

    // December category spending specifically for budgets
    const decExpenseByCat = {};
    dec.tx
      .filter((t) => t.type === 'expense')
      .forEach((t) => {
        decExpenseByCat[t.category] = (decExpenseByCat[t.category] || 0) + Number(t.amount || 0);
      });

    // Income breakdown by category
    const incByCat = {};
    txPool
      .filter((t) => t.type === 'income')
      .forEach((t) => {
        incByCat[t.category] = (incByCat[t.category] || 0) + Number(t.amount || 0);
      });

    const incDeltaPct = prevMonth.income > 0 ? Math.round(((dec.income - prevMonth.income) / prevMonth.income) * 100) : 0;
    const expDeltaPct = prevMonth.expense > 0 ? Math.round(((dec.expense - prevMonth.expense) / prevMonth.expense) * 100) : 0;

    // Income stability metrics
    const totalAvgIncome = userData.incomeSources.reduce((s, i) => s + Number(i.monthlyAvg || 0), 0) || 1;
    const stableAvg = userData.incomeSources
      .filter((i) => i.type === 'stable')
      .reduce((s, i) => s + Number(i.monthlyAvg || 0), 0);
    const stableSharePct = Math.round((stableAvg / totalAvgIncome) * 100);
    const variableSharePct = 100 - stableSharePct;

    // Financial Health Score (0–100) from December real data
    const decNet = dec.income - dec.expense;
    const decSavingsRate = dec.income > 0 ? Math.max(0, Math.round((decNet / dec.income) * 100)) : 0;
    const savingsPoints = Math.min(35, Math.round(decSavingsRate * 0.78));
    const stabilityPoints = Math.round(stableSharePct * 0.25);
    const bufferMonths = dec.expense > 0 ? totalBalance / dec.expense : 3;
    const bufferPoints = Math.min(25, Math.round(bufferMonths * 7.5));
    const budgetOk = userData.budgets.filter((b) => (decExpenseByCat[b.category] || 0) <= b.limit).length;
    const budgetPoints = userData.budgets.length > 0 ? Math.round((budgetOk / userData.budgets.length) * 15) : 12;
    const healthScore = Math.max(20, Math.min(98, savingsPoints + stabilityPoints + bufferPoints + budgetPoints));

    return {
      totalBalance,
      decIncome: dec.income,
      decExpense: dec.expense,
      periodIncome,
      periodExpense,
      netFlow,
      savingsRate,
      incDeltaPct,
      expDeltaPct,
      expenseByCat,
      decExpenseByCat,
      incByCat,
      history,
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
    document.getElementById('dashSubtitle').textContent = `${currentUser.roleLabel} · Dữ liệu lưu trên trình duyệt`;

    const badge = document.getElementById('topPlanBadge');
    badge.className = `plan-chip ${prem ? 'plan-chip--premium' : 'plan-chip--free'}`;
    badge.textContent = prem ? '★ FINFLOW PARTNER' : 'GÓI FREE (GIỚI HẠN)';

    const topUpgradeBtn = document.getElementById('topUpgradeBtn');
    topUpgradeBtn.textContent = prem ? 'Thông tin gói Partner' : 'Nâng cấp Partner ★';

    ['tagForecast', 'tagFreelancer'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.className = `dash-nav-tag ${prem ? 'dash-nav-tag--unlocked' : ''}`;
      el.textContent = prem ? '★ Đã mở' : '🔒 Partner';
    });

    const planBox = document.getElementById('sidebarPlanBox');
    planBox.className = `dash-plan-box ${prem ? 'dash-plan-box--premium' : ''}`;
    if (prem) {
      planBox.innerHTML = `
        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:0.35rem;">
          <strong style="font-size:0.86rem; color:#7DD3FC;">★ FinFlow Partner</strong>
          <span style="font-size:0.7rem; color:#86EFAC;">Đang hoạt động</span>
        </div>
        <p style="font-size:0.76rem; color:#CBD5E1; line-height:1.45;">
          Mở khóa đầy đủ 20 chức năng phân tích, dự báo dòng tiền &amp; Freelancer Studio.
        </p>
      `;
    } else {
      planBox.innerHTML = `
        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:0.35rem;">
          <strong style="font-size:0.86rem;">Gói Free</strong>
          <span style="font-size:0.7rem; color:#FDE68A;">Giới hạn</span>
        </div>
        <p style="font-size:0.76rem; color:var(--text-muted); line-height:1.45; margin-bottom:0.65rem;">
          Nâng cấp 49.000đ/tháng để mở dự báo dòng tiền, What-if &amp; Freelancer Studio.
        </p>
        <a href="upgrade.html" class="btn btn-primary btn-sm btn-block" style="padding:0.5rem 0.75rem; font-size:0.78rem;">Nâng cấp ngay ↗</a>
      `;
    }
  }

  function lockedOverlayHTML(title, desc) {
    return `
      <div class="locked-overlay">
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
        const color = getCategoryColor(cat, idx);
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
  function renderOverview() {
    const m = computeMetrics();
    const prem = isPremium();

    const periodLabelMap = {
      '1m': 'Tháng 12/2026',
      '3m': '3 tháng gần nhất',
      '6m': '6 tháng gần nhất',
      '12m': 'Cả năm 2026'
    };
    const chartCount = overviewPeriod === '12m' ? 12 : overviewPeriod === '3m' ? 3 : 6;
    const chartSlice = m.history.slice(-chartCount);
    const maxBarVal = Math.max(...chartSlice.flatMap((h) => [h.income, h.expense]), 1000000);
    const niceMax = Math.ceil(maxBarVal / 5000000) * 5000000;

    const barsHTML = chartSlice
      .map((h) => {
        const incH = Math.max(4, Math.round((h.income / niceMax) * 100));
        const expH = Math.max(4, Math.round((h.expense / niceMax) * 100));
        return `
          <div class="bar-group" title="${h.month}: Thu ${formatVND(h.income)} | Chi ${formatVND(h.expense)}">
            <div class="bar-pair">
              <div class="bar-col bar-col--income" style="height:${incH}%"></div>
              <div class="bar-col bar-col--expense" style="height:${expH}%"></div>
            </div>
            <span class="bar-label">${h.month}</span>
          </div>
        `;
      })
      .join('');

    const catEntries = Object.entries(m.expenseByCat).sort((a, b) => b[1] - a[1]);
    const catTotal = catEntries.reduce((s, [, a]) => s + a, 0);
    const incEntries = Object.entries(m.incByCat).sort((a, b) => b[1] - a[1]);

    const donutLegendHTML = catEntries.length
      ? catEntries
          .map(([cat, amt], idx) => {
            const pct = catTotal > 0 ? Math.round((amt / catTotal) * 100) : 0;
            const color = getCategoryColor(cat, idx);
            return `
              <div class="progress-row-head" style="margin-bottom:0.45rem;">
                <span style="display:inline-flex; align-items:center;"><i class="donut-dot" style="background:${color};"></i>${esc(cat)}</span>
                <span><strong>${formatShortTr(amt)}</strong> <span class="text-muted">(${pct}%)</span></span>
              </div>
            `;
          })
          .join('')
      : '<p class="text-muted" style="font-size:0.85rem;">Chưa có dữ liệu chi tiêu trong kỳ đã chọn.</p>';

    const recentTx = userData.transactions.slice(0, 5);
    const recentTxHTML = recentTx
      .map(
        (t) => `
          <tr>
            <td><strong>${esc(t.title)}</strong>${t.recurring ? ' <span class="badge badge--recurring">Định kỳ</span>' : ''}</td>
            <td>${esc(t.category)}</td>
            <td>${esc(t.wallet)}</td>
            <td>${t.date}</td>
            <td style="text-align:right; font-weight:700; color:${t.type === 'income' ? '#4ADE80' : '#FCA5A5'};">
              ${t.type === 'income' ? '+' : '-'}${formatVND(t.amount)}
            </td>
          </tr>
        `
      )
      .join('');

    // Gauge SVG
    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    const dashOffset = circumference - (m.healthScore / 100) * circumference;
    const scoreGrade = m.healthScore >= 80 ? 'Rất tốt' : m.healthScore >= 65 ? 'Khá ổn định' : 'Cần chú ý';

    const overdueTotal = (userData.invoices || [])
      .filter((inv) => inv.status === 'overdue')
      .reduce((s, inv) => s + inv.amount, 0);

    return `
      <!-- Period Filter Bar -->
      <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:0.75rem; margin-bottom:1.25rem;">
        <div class="period-tabs" role="group" aria-label="Bộ lọc thời gian">
          ${[
            ['1m', 'Tháng 12/2026'],
            ['3m', '3 tháng'],
            ['6m', '6 tháng'],
            ['12m', 'Cả năm 2026']
          ]
            .map(
              ([val, lbl]) => `
              <button type="button" class="period-tab ${overviewPeriod === val ? 'is-active' : ''}" data-period="${val}">${lbl}</button>
            `
            )
            .join('')}
        </div>
        ${
          prem
            ? `<button type="button" class="btn btn-outline btn-sm" id="printReportBtn">🖨 In / Xuất PDF báo cáo</button>`
            : `<span class="text-muted" style="font-size:0.8rem;">Đang xem báo cáo cơ bản · <a href="upgrade.html" style="color:var(--accent-cyan);">Mở khóa PDF &amp; Dự báo</a></span>`
        }
      </div>

      <!-- 4 KPI Cards -->
      <section class="dash-kpi-grid">
        <article class="kpi-card kpi-card--highlight">
          <div class="kpi-label">Tổng số dư hiện tại (${userData.wallets.length} ví)</div>
          <div class="kpi-value">${formatVND(m.totalBalance)}</div>
          <div class="kpi-sub kpi-sub--pos">Quỹ đệm ước tính ~${m.bufferMonths.toFixed(1)} tháng chi tiêu</div>
        </article>

        <article class="kpi-card">
          <div class="kpi-label">Tổng thu nhập (${periodLabelMap[overviewPeriod]})</div>
          <div class="kpi-value" style="color:#7DD3FC;">${formatVND(m.periodIncome)}</div>
          <div class="kpi-sub ${m.incDeltaPct >= 0 ? 'kpi-sub--pos' : 'kpi-sub--neg'}">
            T12 so với T11: ${m.incDeltaPct >= 0 ? '+' : ''}${m.incDeltaPct}%
          </div>
        </article>

        <article class="kpi-card">
          <div class="kpi-label">Tổng chi tiêu (${periodLabelMap[overviewPeriod]})</div>
          <div class="kpi-value" style="color:#C4B5FD;">${formatVND(m.periodExpense)}</div>
          <div class="kpi-sub ${m.expDeltaPct <= 0 ? 'kpi-sub--pos' : 'kpi-sub--warn'}">
            T12 so với T11: ${m.expDeltaPct >= 0 ? '+' : ''}${m.expDeltaPct}%
          </div>
        </article>

        <article class="kpi-card">
          <div class="kpi-label">Dòng tiền ròng (${periodLabelMap[overviewPeriod]})</div>
          <div class="kpi-value" style="color:${m.netFlow >= 0 ? '#4ADE80' : '#F87171'};">
            ${m.netFlow >= 0 ? '+' : ''}${formatVND(m.netFlow)}
          </div>
          <div class="kpi-sub ${m.savingsRate >= 20 ? 'kpi-sub--pos' : 'kpi-sub--warn'}">
            Tỷ lệ tiết kiệm: ${m.savingsRate}% thu nhập
          </div>
        </article>
      </section>

      <!-- Basic Analytics Summary (Available to BOTH Free & Partner per PRD #9) -->
      <section class="basic-insights-grid">
        <div class="basic-insight-card">
          <div class="label">Danh mục chi tiêu nhiều nhất</div>
          <div class="val" style="color:#C4B5FD;">${catEntries[0] ? esc(catEntries[0][0]) : 'Chưa có'}</div>
          <div class="meta">${catEntries[0] ? `${formatVND(catEntries[0][1])} (${catTotal > 0 ? Math.round((catEntries[0][1] / catTotal) * 100) : 0}% tổng chi)` : 'Hãy thêm giao dịch chi tiêu'}</div>
        </div>
        <div class="basic-insight-card">
          <div class="label">Nguồn thu đóng góp lớn nhất</div>
          <div class="val" style="color:#7DD3FC;">${incEntries[0] ? esc(incEntries[0][0]) : 'Chưa có'}</div>
          <div class="meta">${incEntries[0] ? formatVND(incEntries[0][1]) : 'Hãy thêm giao dịch thu nhập'}</div>
        </div>
        <div class="basic-insight-card">
          <div class="label">Cơ cấu độ ổn định nguồn thu</div>
          <div class="val" style="color:${m.stableSharePct >= 50 ? '#4ADE80' : '#FBBF24'};">${m.stableSharePct}% ổn định / ${m.variableSharePct}% biến động</div>
          <div class="meta">${userData.incomeSources.length} nguồn thu đang khai báo</div>
        </div>
      </section>

      <!-- Row 2: Gridlined Bar Chart + SVG Donut Chart -->
      <section class="dash-two-col">
        <article class="dash-panel">
          <div class="dash-panel-head">
            <div>
              <h2 class="dash-panel-title">Xu hướng Thu nhập &amp; Chi tiêu (${chartCount} tháng)</h2>
              <p class="dash-panel-sub">Di chuột vào từng cột để xem số liệu chính xác theo tháng</p>
            </div>
            <div class="chart-legend">
              <span><i class="legend-dot" style="background:#38BDF8;"></i>Thu nhập</span>
              <span><i class="legend-dot" style="background:#6366F1;"></i>Chi tiêu</span>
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
              <div class="bar-chart">${barsHTML}</div>
            </div>
          </div>
        </article>

        <article class="dash-panel">
          <div class="dash-panel-head">
            <div>
              <h2 class="dash-panel-title">Cơ cấu chi tiêu theo danh mục</h2>
              <p class="dash-panel-sub">${periodLabelMap[overviewPeriod]}</p>
            </div>
          </div>
          <div class="donut-layout">
            ${buildDonutSVG(catEntries, catTotal)}
            <div class="donut-legend">${donutLegendHTML}</div>
          </div>
        </article>
      </section>

      <!-- Row 3: Financial Health Score & Breakdown (PREMIUM GATED) -->
      <section class="dash-panel locked-wrapper" style="margin-bottom:1.35rem;">
        <div class="${prem ? '' : 'locked-blur'}">
          <div class="dash-panel-head">
            <div>
              <h2 class="dash-panel-title">Financial Health Score &amp; Insight thông minh</h2>
              <p class="dash-panel-sub">Chấm điểm sức khỏe tài chính (0–100) kèm phân rã 4 tiêu chí &amp; đề xuất hành động</p>
            </div>
            <span class="plan-chip plan-chip--premium">★ FinFlow Partner</span>
          </div>

          <div class="health-row">
            <div class="health-gauge">
              <svg viewBox="0 0 140 140" width="140" height="140">
                <circle cx="70" cy="70" r="${radius}" fill="none" stroke="rgba(148,163,184,0.16)" stroke-width="12"/>
                <circle cx="70" cy="70" r="${radius}" fill="none" stroke="url(#healthGrad)" stroke-width="12"
                  stroke-linecap="round" stroke-dasharray="${circumference}" stroke-dashoffset="${dashOffset}"
                  transform="rotate(-90 70 70)"/>
                <defs>
                  <linearGradient id="healthGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stop-color="#6366F1"/>
                    <stop offset="100%" stop-color="#38BDF8"/>
                  </linearGradient>
                </defs>
              </svg>
              <div class="health-gauge-val">
                <strong class="gradient-text-soft">${m.healthScore}</strong>
                <span>/ 100 · ${scoreGrade}</span>
              </div>
            </div>

            <div>
              <div class="insight-list">
                <div class="insight-item">
                  <strong>Biến động tháng 12:</strong> Thu nhập ${m.incDeltaPct >= 0 ? 'tăng' : 'giảm'} <strong>${Math.abs(m.incDeltaPct)}%</strong>, chi tiêu ${m.expDeltaPct >= 0 ? 'tăng' : 'giảm'} <strong>${Math.abs(m.expDeltaPct)}%</strong> so với tháng 11.
                </div>
                <div class="insight-item ${m.variableSharePct > 50 ? 'insight-item--warn' : ''}">
                  <strong>Độ ổn định thu nhập:</strong> ${m.variableSharePct}% tổng thu đến từ nguồn biến động. ${m.variableSharePct > 50 ? 'Khuyến nghị giữ quỹ dự phòng tối thiểu ' + formatVND(userData.safetyFloor) + ' để phòng tháng thấp điểm.' : 'Cơ cấu thu nhập ổn định, rất thuận lợi để tích lũy dài hạn.'}
                </div>
                ${
                  overdueTotal > 0
                    ? `<div class="insight-item insight-item--danger"><strong>Cảnh báo công nợ Freelancer:</strong> Đang có <strong>${formatVND(overdueTotal)}</strong> hóa đơn quá hạn chưa thu. Vào mục <em>Freelancer Studio</em> để nhắc thanh toán ngay.</div>`
                    : `<div class="insight-item"><strong>Gợi ý tối ưu:</strong> Thiết lập ngưỡng cảnh báo dòng tiền trong mục <em>Dự báo &amp; What-if</em> để kiểm tra sức chịu đựng khi thu nhập giảm 20%.</div>`
                }
              </div>

              <div class="score-breakdown">
                <div class="score-bar-row">
                  <div class="progress-row-head"><span>Tỷ lệ tiết kiệm</span><strong>${m.savingsPoints}/35</strong></div>
                  <div class="progress-track"><div class="progress-fill" style="width:${Math.round((m.savingsPoints / 35) * 100)}%"></div></div>
                </div>
                <div class="score-bar-row">
                  <div class="progress-row-head"><span>Độ ổn định thu nhập</span><strong>${m.stabilityPoints}/25</strong></div>
                  <div class="progress-track"><div class="progress-fill progress-fill--warn" style="width:${Math.round((m.stabilityPoints / 25) * 100)}%"></div></div>
                </div>
                <div class="score-bar-row">
                  <div class="progress-row-head"><span>Quỹ đệm dự phòng</span><strong>${m.bufferPoints}/25</strong></div>
                  <div class="progress-track"><div class="progress-fill progress-fill--green" style="width:${Math.round((m.bufferPoints / 25) * 100)}%"></div></div>
                </div>
                <div class="score-bar-row">
                  <div class="progress-row-head"><span>Kỷ luật ngân sách</span><strong>${m.budgetPoints}/15</strong></div>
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
      <section class="dash-panel">
        <div class="dash-panel-head">
          <div>
            <h2 class="dash-panel-title">Giao dịch gần đây</h2>
            <p class="dash-panel-sub">5 giao dịch mới nhất của bạn</p>
          </div>
          <button type="button" class="btn btn-outline btn-sm" data-goto-tab="transactions">Xem tất cả →</button>
        </div>
        <div class="dash-table-wrap">
          <table class="dash-table">
            <thead>
              <tr>
                <th>Mô tả</th>
                <th>Danh mục</th>
                <th>Ví</th>
                <th>Ngày</th>
                <th style="text-align:right;">Số tiền</th>
              </tr>
            </thead>
            <tbody>${recentTxHTML}</tbody>
          </table>
        </div>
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
              <td>${t.date}</td>
              <td style="text-align:right; font-weight:700; color:${t.type === 'income' ? '#4ADE80' : '#FCA5A5'};">
                ${t.type === 'income' ? '+' : '-'}${formatVND(t.amount)}
              </td>
              <td style="text-align:right; white-space:nowrap;">
                ${
                  t.recurring
                    ? `<button type="button" class="btn btn-outline btn-sm" data-dup-tx="${t.id}" title="Tạo bản ghi lặp lại vào hôm nay" style="padding:0.32rem 0.55rem; font-size:0.74rem; margin-right:0.25rem; color:#7DD3FC;">+ Ghi nhận</button>`
                    : ''
                }
                <button type="button" class="btn btn-outline btn-sm" data-edit-tx="${t.id}" style="padding:0.32rem 0.6rem; font-size:0.74rem; margin-right:0.25rem;">Sửa</button>
                <button type="button" class="btn btn-outline btn-sm" data-del-tx="${t.id}" style="padding:0.32rem 0.6rem; font-size:0.74rem; border-color:rgba(248,113,113,0.35); color:#FCA5A5;">Xóa</button>
              </td>
            </tr>
          `
          )
          .join('')
      : `<tr><td colspan="6" class="text-center text-muted" style="padding:2rem;">Không tìm thấy giao dịch phù hợp bộ lọc.</td></tr>`;

    return `
      <section class="dash-panel">
        <div class="dash-panel-head">
          <div>
            <h2 class="dash-panel-title">Quản lý giao dịch thu/chi &amp; định kỳ</h2>
            <p class="dash-panel-sub">Không giới hạn số lượng giao dịch · Đang hiển thị <strong>${filtered.length}</strong>/${userData.transactions.length} giao dịch (Thu: <span style="color:#4ADE80;">+${formatVND(filteredIncome)}</span> · Chi: <span style="color:#FCA5A5;">-${formatVND(filteredExpense)}</span>)</p>
          </div>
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
          <div style="display:flex; gap:0.4rem; flex-wrap:wrap;">
            ${[
              ['all', 'Tất cả'],
              ['income', 'Thu nhập'],
              ['expense', 'Chi tiêu'],
              ['recurring', 'Định kỳ']
            ]
              .map(
                ([val, label]) => `
                <button type="button" class="btn ${txFilter === val ? 'btn-primary' : 'btn-outline'} btn-sm" data-tx-filter="${val}" style="padding:0.45rem 0.9rem; font-size:0.8rem;">
                  ${label}
                </button>
              `
              )
              .join('')}
          </div>
          <input type="search" id="txSearchInput" class="form-input-dark" value="${esc(txSearch)}" placeholder="Tìm theo tên, danh mục, ví..." style="max-width:250px; padding:0.5rem 0.85rem; font-size:0.84rem;" />
        </div>

        <div style="display:flex; flex-wrap:wrap; gap:0.6rem; margin-bottom:1.15rem;">
          <select id="txMonthSel" class="dash-select-sm">
            <option value="all">Mọi tháng</option>
            ${allMonths.map((mo) => `<option value="${mo}" ${txMonthFilter === mo ? 'selected' : ''}>Tháng ${mo.slice(5)}/${mo.slice(0, 4)}</option>`).join('')}
          </select>
          <select id="txCatSel" class="dash-select-sm">
            <option value="all">Mọi danh mục</option>
            ${allCats.map((c) => `<option value="${esc(c)}" ${txCategoryFilter === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
          </select>
          <select id="txWalletSel" class="dash-select-sm">
            <option value="all">Mọi ví</option>
            ${userData.wallets.map((w) => `<option value="${esc(w.name)}" ${txWalletFilter === w.name ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}
          </select>
          <select id="txSortSel" class="dash-select-sm">
            <option value="date_desc" ${txSort === 'date_desc' ? 'selected' : ''}>Sắp xếp: Mới nhất</option>
            <option value="amount_desc" ${txSort === 'amount_desc' ? 'selected' : ''}>Sắp xếp: Số tiền cao → thấp</option>
            <option value="amount_asc" ${txSort === 'amount_asc' ? 'selected' : ''}>Sắp xếp: Số tiền thấp → cao</option>
          </select>
        </div>

        <div class="dash-table-wrap">
          <table class="dash-table">
            <thead>
              <tr>
                <th>Mô tả</th>
                <th>Danh mục</th>
                <th>Ví / Tài khoản</th>
                <th>Ngày</th>
                <th style="text-align:right;">Số tiền</th>
                <th style="text-align:right;">Thao tác</th>
              </tr>
            </thead>
            <tbody>${rowsHTML}</tbody>
          </table>
        </div>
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
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.6rem;">
            <span class="badge badge--stable">${esc(w.type)}</span>
            ${
              userData.wallets.length > 1
                ? `<button type="button" data-del-wallet="${w.id}" class="text-muted" style="font-size:0.75rem;" title="Xóa ví">Xóa</button>`
                : ''
            }
          </div>
          <h3 style="font-size:1rem; font-weight:700; margin-bottom:0.35rem;">${esc(w.name)}</h3>
          <div style="font-size:1.25rem; font-weight:700; color:#7DD3FC;">${formatVND(w.balance)}</div>
        </article>
      `
      )
      .join('');

    const incomeRowsHTML = userData.incomeSources
      .map((inc) => {
        const share = Math.round((inc.monthlyAvg / m.totalAvgIncome) * 100);
        return `
          <tr>
            <td><strong>${esc(inc.name)}</strong><div style="font-size:0.76rem; color:var(--text-muted);">${esc(inc.note || '')}</div></td>
            <td>
              <button type="button" data-toggle-inc="${inc.id}" class="badge ${inc.type === 'stable' ? 'badge--stable' : 'badge--variable'}" title="Nhấn để đổi nhãn Ổn định / Biến động">
                ${inc.type === 'stable' ? 'Ổn định ⇄' : 'Biến động ⇄'}
              </button>
            </td>
            <td>${formatVND(inc.monthlyAvg)}/tháng</td>
            <td>${share}%</td>
            <td>${prem ? `±${inc.volatility}% (${inc.trend})` : '<span class="text-muted">🔒 Partner</span>'}</td>
            <td style="text-align:right;">
              ${userData.incomeSources.length > 1 ? `<button type="button" class="btn btn-outline btn-sm" data-del-inc="${inc.id}" style="padding:0.28rem 0.55rem; font-size:0.74rem; border-color:rgba(248,113,113,0.35); color:#FCA5A5;">Xóa</button>` : ''}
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
              <span>Xu hướng: <strong style="color:${String(inc.trend).startsWith('-') ? '#FCA5A5' : '#86EFAC'};">${inc.trend}</strong></span>
            </div>
          </div>
        `;
      })
      .join('');

    return `
      <!-- Wallets Section -->
      <section class="dash-panel" style="margin-bottom:1.35rem;">
        <div class="dash-panel-head">
          <div>
            <h2 class="dash-panel-title">Tài khoản &amp; Ví tiền</h2>
            <p class="dash-panel-sub">
              ${prem ? `Đang dùng ${userData.wallets.length} ví · Không giới hạn trên gói Partner` : `Đang dùng ${userData.wallets.length}/${FREE_LIMITS.wallets} ví (Giới hạn gói Free)`}
            </p>
          </div>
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
              <input type="number" id="trAmount" class="form-input-dark" min="10000" step="10000" value="1000000" required />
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
              <input type="number" id="newWalletBal" class="form-input-dark" min="0" step="10000" value="2000000" required />
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Lưu ví</button>
          </div>
          <div class="custom-cat-box" id="walletCustomTypeWrap" style="margin-top:0.85rem; margin-bottom:0;">
            <label class="form-label" for="walletCustomTypeInput" style="font-size:0.82rem; color:#7DD3FC;">Nhập loại ví tùy chỉnh</label>
            <input type="text" id="walletCustomTypeInput" class="form-input-dark" placeholder="VD: Thẻ tín dụng, Tài khoản tiết kiệm..." maxlength="40" />
            <p class="custom-cat-error" id="walletCustomTypeError"></p>
          </div>
        </form>

        <div class="mini-card-grid">${walletsHTML}</div>
      </section>

      <!-- Income Sources -->
      <section class="dash-panel" style="margin-bottom:1.35rem;">
        <div class="dash-panel-head">
          <div>
            <h2 class="dash-panel-title">Quản lý nguồn thu nhập</h2>
            <p class="dash-panel-sub">
              ${prem ? `${userData.incomeSources.length} nguồn thu · Không giới hạn trên gói Partner` : `Đang dùng ${userData.incomeSources.length}/${FREE_LIMITS.incomeSources} nguồn thu (Giới hạn gói Free)`}
              · Nhấn vào nhãn Ổn định/Biến động để đổi phân loại
            </p>
          </div>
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
              <input type="number" id="newIncAvg" class="form-input-dark" min="100000" step="100000" value="4000000" required />
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Lưu nguồn thu</button>
          </div>
        </form>

        <div class="dash-table-wrap">
          <table class="dash-table">
            <thead>
              <tr>
                <th>Nguồn thu nhập</th>
                <th>Phân loại</th>
                <th>Trung bình tháng</th>
                <th>Tỷ trọng</th>
                <th>Biến động 6 tháng</th>
                <th style="text-align:right;">Xóa</th>
              </tr>
            </thead>
            <tbody>${incomeRowsHTML}</tbody>
          </table>
        </div>
      </section>

      <!-- Income Stability Deep Analysis (PREMIUM GATED) -->
      <section class="dash-panel locked-wrapper">
        <div class="${prem ? '' : 'locked-blur'}">
          <div class="dash-panel-head">
            <div>
              <h2 class="dash-panel-title">Phân tích độ ổn định nguồn thu (Income Stability)</h2>
              <p class="dash-panel-sub">Đo lường biến động 6 tháng của từng nguồn tiền &amp; mức độ phụ thuộc rủi ro</p>
            </div>
            <span class="plan-chip plan-chip--premium">★ FinFlow Partner</span>
          </div>

          <div style="margin-bottom:1.1rem;">
            <div class="progress-row-head">
              <span>Nguồn thu ổn định: <strong style="color:#7DD3FC;">${m.stableSharePct}%</strong></span>
              <span>Nguồn thu biến động: <strong style="color:#FDE68A;">${m.variableSharePct}%</strong></span>
            </div>
            <div class="progress-track" style="height:12px; background:rgba(245,158,11,0.35);">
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

          <div class="sparkline-grid">${sparkCardsHTML}</div>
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
            ? `<span style="color:#FCA5A5;">⚠ Vượt ${formatVND(spent - b.limit)}</span>`
            : pct >= 80
            ? `<span style="color:#FDE68A;">⚡ Sắp chạm hạn mức (${pct}%)</span>`
            : `<span style="color:#86EFAC;">An toàn (${pct}%)</span>`;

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
              <span>Đã chi T12: <strong style="color:#fff;">${formatVND(spent)}</strong></span>
              <span>Hạn mức: ${formatVND(b.limit)}</span>
            </div>
            <div style="display:flex; gap:0.45rem; justify-content:flex-end;">
              <button type="button" class="btn btn-outline btn-sm" data-edit-budget="${b.id}" style="padding:0.25rem 0.55rem; font-size:0.74rem;">Sửa mức</button>
              <button type="button" class="btn btn-outline btn-sm" data-del-budget="${b.id}" style="padding:0.25rem 0.55rem; font-size:0.74rem; border-color:rgba(248,113,113,0.35); color:#FCA5A5;">Xóa</button>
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
              <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; margin-bottom:0.45rem;">
                <h3 style="font-size:1rem; font-weight:700;">${esc(g.name)}</h3>
                <div style="display:flex; align-items:center; gap:0.4rem;">
                  <span class="badge badge--stable">${pct}%</span>
                  <button type="button" data-del-goal="${g.id}" class="text-muted" style="font-size:0.74rem;" title="Xóa mục tiêu">✕</button>
                </div>
              </div>
              <div class="progress-track" style="margin-bottom:0.55rem;">
                <div class="progress-fill progress-fill--green" style="width:${pct}%"></div>
              </div>
              <div style="font-size:0.82rem; color:var(--text-muted);">
                Đã tiết kiệm <strong style="color:#fff;">${formatVND(g.saved)}</strong> / ${formatVND(g.target)}
              </div>
              <div style="font-size:0.79rem; color:var(--text-muted); margin-top:0.2rem;">
                Còn thiếu: ${formatVND(remaining)} · Góp ${formatVND(g.monthlyContribution)}/tháng
              </div>

              ${
                prem
                  ? `<div style="margin-top:0.75rem; padding:0.65rem 0.75rem; border-radius:10px; background:rgba(56,189,248,0.1); border:1px solid rgba(56,189,248,0.28); font-size:0.79rem; color:#E2E8F0; line-height:1.5;">
                      <strong style="color:#7DD3FC;">★ Dự báo Partner:</strong> Dự kiến đạt: <strong>${etaStr}</strong>.${remaining > 0 ? ` Giảm chi tiêu giải trí 20% giúp đạt sớm hơn ~<strong>${fasterMonths} tháng</strong>.` : ''}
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
      <section class="dash-panel" style="margin-bottom:1.35rem;">
        <div class="dash-panel-head">
          <div>
            <h2 class="dash-panel-title">Ngân sách theo danh mục (Tháng 12/2026)</h2>
            <p class="dash-panel-sub">
              ${prem ? `${userData.budgets.length} ngân sách đang theo dõi · Không giới hạn trên gói Partner` : `Đang dùng ${userData.budgets.length}/${FREE_LIMITS.budgets} ngân sách (Giới hạn gói Free)`}
            </p>
          </div>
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
              <input type="number" id="newBudgetLimit" class="form-input-dark" min="200000" step="100000" value="2500000" required />
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Lưu ngân sách</button>
          </div>
          <div class="custom-cat-box" id="budgetCustomCatWrap" style="margin-top:0.85rem; margin-bottom:0;">
            <label class="form-label" for="budgetCustomCatInput" style="font-size:0.82rem; color:#7DD3FC;">Nhập tên danh mục chi tiêu mới</label>
            <input type="text" id="budgetCustomCatInput" class="form-input-dark" placeholder="VD: Thú cưng, Học phí, Sức khỏe..." maxlength="40" />
            <p class="custom-cat-error" id="budgetCustomCatError"></p>
          </div>
        </form>

        <div class="dash-two-col dash-two-col--equal" style="margin-bottom:0;">${budgetsHTML}</div>
      </section>

      <section class="dash-panel">
        <div class="dash-panel-head">
          <div>
            <h2 class="dash-panel-title">Mục tiêu tài chính (Savings Goals)</h2>
            <p class="dash-panel-sub">Tạo mục tiêu mới, nạp tiền nhanh hoặc nhập số tiền tùy chỉnh</p>
          </div>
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
              <input type="number" id="newGoalTarget" class="form-input-dark" min="500000" step="500000" value="20000000" required />
            </div>
            <div>
              <label class="form-label" for="newGoalSaved">Đã tiết kiệm (VNĐ)</label>
              <input type="number" id="newGoalSaved" class="form-input-dark" min="0" step="500000" value="2000000" required />
            </div>
            <div>
              <label class="form-label" for="newGoalMonthly">Góp dự kiến/tháng</label>
              <input type="number" id="newGoalMonthly" class="form-input-dark" min="100000" step="100000" value="2000000" required />
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Lưu mục tiêu</button>
          </div>
        </form>

        <div class="mini-card-grid">${goalsHTML}</div>
      </section>
    `;
  }

  /* ========================================================================
     VIEW 5: FORECAST (30/60/90 DAYS) + SAFETY FLOOR + WHAT-IF (PREMIUM)
     ======================================================================== */
  function renderForecast() {
    const prem = isPremium();
    const m = computeMetrics();
    const safetyFloor = Number(userData.safetyFloor) || 10000000;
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
      // Simulate intra-period cash flow dip around 60-80% before salary/income arrives
      const incProgress = Math.min(1, frac * 0.88 + (i === 5 ? 0.12 : 0));
      const expProgress = frac;
      const shockHit = i >= 2 ? whatIfState.shockCost : 0;
      const val = startBal + totalProjIncome * incProgress - monthlyProjExpense * monthsFactor * expProgress - shockHit;
      return { day: `Ngày ${dayNum}`, val: Math.round(val) };
    });

    const lowestPoint = dayPoints.reduce((min, p) => (p.val < min.val ? p : min), dayPoints[0]);
    const maxVal = Math.max(...dayPoints.map((p) => p.val), safetyFloor * 1.2, 1000000);
    const minVal = Math.min(...dayPoints.map((p) => p.val), safetyFloor * 0.6, 0);
    const span = Math.max(1, maxVal - minVal);

    const chartW = 640;
    const chartH = 200;
    const padX = 36;
    const padY = 22;

    const coords = dayPoints.map((p, idx) => {
      const x = padX + (idx * (chartW - padX * 2)) / (dayPoints.length - 1);
      const y = chartH - padY - ((p.val - minVal) / span) * (chartH - padY * 2);
      return { ...p, x, y };
    });

    const safetyY = chartH - padY - ((safetyFloor - minVal) / span) * (chartH - padY * 2);
    const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    const areaPoints = `${coords[0].x},${chartH - padY} ${polylinePoints} ${coords[coords.length - 1].x},${chartH - padY}`;

    const recurringList = userData.transactions.filter((t) => t.recurring && getMonthFromTx(t) === '2026-12');
    const recRowsHTML = recurringList.length
      ? recurringList
          .map(
            (r) => `
            <tr>
              <td><strong>${esc(r.title)}</strong></td>
              <td>${esc(r.category)}</td>
              <td>${esc(r.wallet)}</td>
              <td style="text-align:right; font-weight:700; color:${r.type === 'income' ? '#4ADE80' : '#FCA5A5'};">
                ${r.type === 'income' ? '+' : '-'}${formatVND(r.amount * monthsFactor)}
              </td>
            </tr>
          `
          )
          .join('')
      : `<tr><td colspan="4" class="text-muted text-center" style="padding:1rem;">Chưa có giao dịch định kỳ nào trong tháng 12.</td></tr>`;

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
        <div style="margin-top:1rem; padding:0.75rem; border-radius:10px; background:rgba(7,11,26,0.62); border:1px solid rgba(56,189,248,0.22); font-size:0.81rem;">
          <strong>Tác động lên mục tiêu "${esc(primaryGoal.name)}":</strong>
          ${
            diff === 0
              ? `Không đổi (~${oldMonths} tháng).`
              : diff > 0
              ? `<span style="color:#FCA5A5;">Chậm hơn ~${diff} tháng</span> (từ ${oldMonths} → ${newMonths} tháng).`
              : `<span style="color:#86EFAC;">Nhanh hơn ~${Math.abs(diff)} tháng</span> (từ ${oldMonths} → ${newMonths} tháng).`
          }
        </div>
      `;
    }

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
          <input type="number" id="safetyFloorInput" class="form-input-dark" value="${safetyFloor}" min="1000000" step="1000000" style="width:150px; padding:0.45rem 0.7rem; font-size:0.84rem;" />
          <button type="submit" class="btn btn-outline btn-sm" style="padding:0.45rem 0.85rem;">Lưu ngưỡng</button>
        </form>
      </div>

      <!-- Top Forecast KPIs -->
      <section class="dash-kpi-grid" style="margin-bottom:1.25rem;">
        <article class="kpi-card">
          <div class="kpi-label">Thu dự kiến (${forecastDays} ngày)</div>
          <div class="kpi-value" style="color:#7DD3FC;">${formatVND(totalProjIncome)}</div>
          <div class="kpi-sub">Biến động giả lập: ${whatIfState.incomeDeltaPct >= 0 ? '+' : ''}${whatIfState.incomeDeltaPct}%</div>
        </article>
        <article class="kpi-card">
          <div class="kpi-label">Chi dự kiến (${forecastDays} ngày)</div>
          <div class="kpi-value" style="color:#C4B5FD;">${formatVND(totalProjExpense)}</div>
          <div class="kpi-sub">Cắt giảm ${whatIfState.expenseCutPct}% · Phát sinh ${formatVND(whatIfState.shockCost)}</div>
        </article>
        <article class="kpi-card kpi-card--highlight">
          <div class="kpi-label">Số dư cuối kỳ dự kiến</div>
          <div class="kpi-value" style="color:${isRisk ? '#F87171' : '#4ADE80'};">${formatVND(projectedEndBalance)}</div>
          <div class="kpi-sub">Ngưỡng an toàn: ${formatVND(safetyFloor)}</div>
        </article>
        <article class="kpi-card">
          <div class="kpi-label">Điểm trũng dòng tiền</div>
          <div class="kpi-value" style="color:${lowestPoint.val < safetyFloor ? '#FBBF24' : '#7DD3FC'};">${formatVND(lowestPoint.val)}</div>
          <div class="kpi-sub">Dự kiến vào <strong>${lowestPoint.day}</strong></div>
        </article>
      </section>

      <div class="dash-two-col">
        <!-- SVG Cash Flow Forecast Chart -->
        <article class="dash-panel">
          <div class="dash-panel-head">
            <div>
              <h2 class="dash-panel-title">Dự báo dòng tiền ${forecastDays} ngày (Cash Flow Forecast)</h2>
              <p class="dash-panel-sub">Đường nét đứt màu vàng biểu thị mức số dư an toàn (${formatVND(safetyFloor)})</p>
            </div>
            <span class="badge ${isRisk ? 'badge--overdue' : isWarning ? 'badge--pending' : 'badge--paid'}">
              ${isRisk ? '⚠ Nguy cơ thiếu hụt' : isWarning ? '⚡ Sát ngưỡng an toàn' : '✓ Dòng tiền an toàn'}
            </span>
          </div>

          <div style="width:100%; overflow-x:auto;">
            <svg viewBox="0 0 ${chartW} ${chartH + 20}" style="width:100%; min-width:440px; height:auto;">
              <defs>
                <linearGradient id="forecastArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.35"/>
                  <stop offset="100%" stop-color="#38BDF8" stop-opacity="0"/>
                </linearGradient>
              </defs>

              <line x1="${padX}" y1="${safetyY.toFixed(1)}" x2="${chartW - padX}" y2="${safetyY.toFixed(1)}"
                    stroke="#F59E0B" stroke-width="1.5" stroke-dasharray="6 5" opacity="0.85"/>
              <text x="${chartW - padX}" y="${Math.max(14, safetyY - 6).toFixed(1)}" text-anchor="end" fill="#FDE68A" font-size="11">
                Mức an toàn: ${formatVND(safetyFloor)}
              </text>

              <polygon points="${areaPoints}" fill="url(#forecastArea)"/>
              <polyline points="${polylinePoints}" fill="none" stroke="#38BDF8" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>

              ${coords
                .map(
                  (c) => `
                  <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="5" fill="${c.val < safetyFloor ? '#EF4444' : '#38BDF8'}" stroke="#070B1A" stroke-width="2"/>
                  <text x="${c.x.toFixed(1)}" y="${chartH + 8}" text-anchor="middle" fill="#94A3B8" font-size="11">${c.day}</text>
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
        </article>

        <!-- Interactive What-if Simulator -->
        <article class="dash-panel">
          <div class="dash-panel-head">
            <div>
              <h2 class="dash-panel-title">Mô phỏng kịch bản (What-if Scenario)</h2>
              <p class="dash-panel-sub">Kéo thanh trượt để kiểm tra tác động tức thì</p>
            </div>
          </div>

          <div class="slider-group">
            <div class="slider-head">
              <span>Biến động thu nhập tháng tới</span>
              <strong style="color:${whatIfState.incomeDeltaPct < 0 ? '#FCA5A5' : '#86EFAC'};">${whatIfState.incomeDeltaPct >= 0 ? '+' : ''}${whatIfState.incomeDeltaPct}%</strong>
            </div>
            <input type="range" class="range-input" id="whatIfIncome" min="-50" max="50" step="5" value="${whatIfState.incomeDeltaPct}" />
          </div>

          <div class="slider-group">
            <div class="slider-head">
              <span>Cắt giảm chi tiêu không thiết yếu</span>
              <strong style="color:#7DD3FC;">-${whatIfState.expenseCutPct}%</strong>
            </div>
            <input type="range" class="range-input" id="whatIfExpense" min="0" max="40" step="5" value="${whatIfState.expenseCutPct}" />
          </div>

          <div class="slider-group">
            <div class="slider-head">
              <span>Khoản chi phát sinh đột xuất</span>
              <strong style="color:#FDE68A;">${formatVND(whatIfState.shockCost)}</strong>
            </div>
            <input type="range" class="range-input" id="whatIfShock" min="0" max="15000000" step="1000000" value="${whatIfState.shockCost}" />
          </div>

          <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" data-preset="drop20" style="font-size:0.78rem; padding:0.42rem 0.72rem;">Thu giảm 20%</button>
            <button type="button" class="btn btn-outline btn-sm" data-preset="shock" style="font-size:0.78rem; padding:0.42rem 0.72rem;">Chi đột xuất 10tr</button>
            <button type="button" class="btn btn-outline btn-sm" data-preset="optimize" style="font-size:0.78rem; padding:0.42rem 0.72rem;">Tối ưu tiết kiệm</button>
            <button type="button" class="btn btn-outline btn-sm" data-preset="reset" style="font-size:0.78rem; padding:0.42rem 0.72rem;">Mặc định</button>
          </div>

          ${goalImpactHTML}
        </article>
      </div>

      <!-- Recurring Cashflow Basis Table -->
      <section class="dash-panel">
        <div class="dash-panel-head">
          <div>
            <h2 class="dash-panel-title">Các khoản thu/chi định kỳ tính vào dự báo (${forecastDays} ngày)</h2>
            <p class="dash-panel-sub">Minh bạch nguồn dữ liệu cấu thành đường dự báo dòng tiền của bạn</p>
          </div>
        </div>
        <div class="dash-table-wrap">
          <table class="dash-table">
            <thead>
              <tr>
                <th>Khoản định kỳ</th>
                <th>Danh mục</th>
                <th>Ví</th>
                <th style="text-align:right;">Tổng dự kiến (${forecastDays} ngày)</th>
              </tr>
            </thead>
            <tbody>${recRowsHTML}</tbody>
          </table>
        </div>
      </section>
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
        </tr>
      `
      )
      .join('');

    const projectRows = projects
      .map((p) => {
        const profit = p.contractValue - p.cost;
        const margin = p.contractValue > 0 ? Math.round((profit / p.contractValue) * 100) : 0;
        return `
          <tr>
            <td><strong>${esc(p.name)}</strong></td>
            <td>${esc(p.client)}</td>
            <td>${formatVND(p.contractValue)}</td>
            <td style="color:#FCA5A5;">${formatVND(p.cost)}</td>
            <td style="color:#4ADE80; font-weight:700;">${formatVND(profit)} (${margin}%)</td>
            <td>
              <select class="dash-select-sm" data-proj-status="${p.id}">
                ${['Đang thực hiện', 'Đã bàn giao', 'Hoàn tất']
                  .map((st) => `<option value="${st}" ${p.status === st ? 'selected' : ''}>${st}</option>`)
                  .join('')}
              </select>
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
            <td><code>${esc(inv.id)}</code></td>
            <td>
              <strong>${esc(inv.client)}</strong>
              <div style="font-size:0.76rem; color:var(--text-muted);">${esc(inv.title)}${inv.remindedAt ? ` · <span style="color:#7DD3FC;">Đã nhắc ${inv.remindedAt}</span>` : ''}</div>
            </td>
            <td>${inv.dueDate}</td>
            <td style="font-weight:700;">${formatVND(inv.amount)}</td>
            <td><span class="badge ${badgeCls}">${statusText}</span></td>
            <td style="text-align:right; white-space:nowrap;">
              <button type="button" class="btn btn-outline btn-sm" data-view-inv="${inv.id}" style="padding:0.32rem 0.58rem; font-size:0.74rem; margin-right:0.25rem;">Xem / In</button>
              ${
                inv.status !== 'paid'
                  ? `<button type="button" class="btn btn-outline btn-sm" data-remind-inv="${inv.id}" style="padding:0.32rem 0.58rem; font-size:0.74rem; margin-right:0.25rem;">Nhắc nợ</button>
                     <button type="button" class="btn btn-primary btn-sm" data-pay-inv="${inv.id}" style="padding:0.32rem 0.65rem; font-size:0.74rem;">Đã thu</button>`
                  : ''
              }
            </td>
          </tr>
        `;
      })
      .join('');

    const contentHTML = `
      <section class="dash-kpi-grid" style="grid-template-columns:repeat(3, minmax(0, 1fr));">
        <article class="kpi-card">
          <div class="kpi-label">Tổng giá trị dự án (${projects.length} dự án)</div>
          <div class="kpi-value" style="color:#7DD3FC;">${formatVND(totalContract)}</div>
          <div class="kpi-sub">${clients.length} khách hàng đang quản lý</div>
        </article>
        <article class="kpi-card kpi-card--highlight">
          <div class="kpi-label">Tổng lợi nhuận ròng dự án</div>
          <div class="kpi-value" style="color:#4ADE80;">${formatVND(totalProfit)}</div>
          <div class="kpi-sub">Biên lợi nhuận TB: ${totalContract > 0 ? Math.round((totalProfit / totalContract) * 100) : 0}%</div>
        </article>
        <article class="kpi-card">
          <div class="kpi-label">Công nợ chưa thu (Receivables)</div>
          <div class="kpi-value" style="color:${overdueCount > 0 ? '#F87171' : '#FDE68A'};">${formatVND(unpaidAmount)}</div>
          <div class="kpi-sub ${overdueCount > 0 ? 'kpi-sub--neg' : ''}">${overdueCount} hóa đơn quá hạn cần nhắc</div>
        </article>
      </section>

      <!-- Invoices & Receivables -->
      <section class="dash-panel" style="margin-bottom:1.35rem;">
        <div class="dash-panel-head">
          <div>
            <h2 class="dash-panel-title">Invoice &amp; Công nợ khách hàng</h2>
            <p class="dash-panel-sub">Tạo hóa đơn mới, xem/in PDF, gửi nhắc nợ và ghi nhận thu tiền tự động vào ví</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="toggleAddInvBtn">+ Tạo Invoice</button>
        </div>

        <form id="addInvForm" class="inline-form-box">
          <div class="inline-form-grid">
            <div>
              <label class="form-label" for="newInvClient">Khách hàng</label>
              <select id="newInvClient" class="form-input-dark">
                ${clients.map((c) => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="form-label" for="newInvTitle">Nội dung hóa đơn</label>
              <input type="text" id="newInvTitle" class="form-input-dark" placeholder="VD: Thiết kế Landing Page" required />
            </div>
            <div>
              <label class="form-label" for="newInvAmount">Số tiền (VNĐ)</label>
              <input type="number" id="newInvAmount" class="form-input-dark" min="100000" step="100000" value="8000000" required />
            </div>
            <div>
              <label class="form-label" for="newInvDue">Hạn thanh toán</label>
              <input type="date" id="newInvDue" class="form-input-dark" value="2027-01-10" required />
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Xuất Invoice</button>
          </div>
        </form>

        <div class="dash-table-wrap">
          <table class="dash-table">
            <thead>
              <tr>
                <th>Mã HĐ</th>
                <th>Khách hàng &amp; Hạng mục</th>
                <th>Hạn thanh toán</th>
                <th>Số tiền</th>
                <th>Trạng thái</th>
                <th style="text-align:right;">Hành động</th>
              </tr>
            </thead>
            <tbody>${invoiceRows}</tbody>
          </table>
        </div>
      </section>

      <!-- Projects & Profitability -->
      <section class="dash-panel" style="margin-bottom:1.35rem;">
        <div class="dash-panel-head">
          <div>
            <h2 class="dash-panel-title">Quản lý dự án &amp; Lợi nhuận</h2>
            <p class="dash-panel-sub">Tự động tính lợi nhuận ròng (Giá trị hợp đồng − Chi phí phát sinh)</p>
          </div>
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
              <select id="newProjClient" class="form-input-dark">
                ${clients.map((c) => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="form-label" for="newProjVal">Giá trị hợp đồng</label>
              <input type="number" id="newProjVal" class="form-input-dark" min="500000" step="500000" value="15000000" required />
            </div>
            <div>
              <label class="form-label" for="newProjCost">Chi phí phát sinh</label>
              <input type="number" id="newProjCost" class="form-input-dark" min="0" step="100000" value="1500000" required />
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Lưu dự án</button>
          </div>
        </form>

        <div class="dash-table-wrap">
          <table class="dash-table">
            <thead>
              <tr>
                <th>Tên dự án</th>
                <th>Khách hàng</th>
                <th>Giá trị HĐ</th>
                <th>Chi phí</th>
                <th>Lợi nhuận ròng</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>${projectRows}</tbody>
          </table>
        </div>
      </section>

      <!-- Clients Directory -->
      <section class="dash-panel">
        <div class="dash-panel-head">
          <div>
            <h2 class="dash-panel-title">Danh sách khách hàng (Clients)</h2>
            <p class="dash-panel-sub">Lưu trữ thông tin liên hệ và lịch sử hợp tác</p>
          </div>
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

        <div class="dash-table-wrap">
          <table class="dash-table">
            <thead>
              <tr>
                <th>Khách hàng</th>
                <th>Liên hệ</th>
                <th>Số dự án</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>${clientRows}</tbody>
          </table>
        </div>
      </section>
    `;

    if (!prem) {
      return `
        <div class="locked-wrapper" style="border-radius:20px;">
          <div class="locked-blur">${contentHTML}</div>
          ${lockedOverlayHTML(
            'Freelancer Studio — Khách hàng, Dự án & Invoice',
            'Bộ công cụ chuyên biệt trong gói FinFlow Partner giúp Freelancer quản lý khách hàng, tính lợi nhuận từng dự án, xuất hóa đơn Invoice và nhắc công nợ quá hạn.'
          )}
        </div>
      `;
    }

    return contentHTML;
  }

  /* ========================================================================
     RENDER ROUTER & DYNAMIC EVENTS
     ======================================================================== */
  function render() {
    currentUser = Auth.getCurrentUser();
    userData = Auth.getUserData(currentUser.email);
    renderHeaderAndSidebar();

    document.querySelectorAll('.dash-nav-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.tab === activeTab);
    });

    if (activeTab === 'overview') viewContainer.innerHTML = renderOverview();
    else if (activeTab === 'transactions') viewContainer.innerHTML = renderTransactions();
    else if (activeTab === 'wallets') viewContainer.innerHTML = renderWallets();
    else if (activeTab === 'budgets') viewContainer.innerHTML = renderBudgets();
    else if (activeTab === 'forecast') viewContainer.innerHTML = renderForecast();
    else if (activeTab === 'freelancer') viewContainer.innerHTML = renderFreelancer();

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
    // Overview period selector & print report
    viewContainer.querySelectorAll('[data-period]').forEach((btn) => {
      btn.addEventListener('click', () => {
        overviewPeriod = btn.dataset.period;
        render();
      });
    });

    const printReportBtn = document.getElementById('printReportBtn');
    if (printReportBtn) printReportBtn.addEventListener('click', () => window.print());

    viewContainer.querySelectorAll('[data-goto-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.gotoTab;
        render();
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

    viewContainer.querySelectorAll('[data-dup-tx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const orig = userData.transactions.find((t) => t.id === btn.dataset.dupTx);
        if (!orig) return;
        const copy = {
          ...orig,
          id: 't' + Date.now(),
          date: new Date().toISOString().slice(0, 10)
        };
        userData.transactions.unshift(copy);
        const wallet = userData.wallets.find((w) => w.name === copy.wallet);
        if (wallet) wallet.balance += copy.type === 'income' ? copy.amount : -copy.amount;
        persist();
        showToast(`Đã ghi nhận giao dịch định kỳ "${copy.title}" vào hôm nay.`);
        render();
      });
    });

    viewContainer.querySelectorAll('[data-del-tx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = userData.transactions.findIndex((t) => t.id === btn.dataset.delTx);
        if (idx === -1) return;
        const removed = userData.transactions.splice(idx, 1)[0];
        const wallet = userData.wallets.find((w) => w.name === removed.wallet);
        if (wallet) wallet.balance += removed.type === 'income' ? -removed.amount : removed.amount;
        persist();
        showToast(`Đã xóa giao dịch "${removed.title}".`);
        render();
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
        const balance = Number(document.getElementById('newWalletBal').value) || 0;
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
        const amt = Number(document.getElementById('trAmount').value) || 0;
        if (fromId === toId) {
          showToast('Vui lòng chọn 2 ví khác nhau để chuyển tiền.');
          return;
        }
        const fromW = userData.wallets.find((w) => w.id === fromId);
        const toW = userData.wallets.find((w) => w.id === toId);
        if (!fromW || !toW || amt <= 0) return;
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

    viewContainer.querySelectorAll('[data-del-wallet]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = userData.wallets.findIndex((w) => w.id === btn.dataset.delWallet);
        if (idx === -1 || userData.wallets.length <= 1) return;
        const removed = userData.wallets.splice(idx, 1)[0];
        persist();
        showToast(`Đã xóa ví "${removed.name}".`);
        render();
      });
    });

    // Income source forms & toggle/delete
    const addIncomeForm = toggleInlineForm('toggleAddIncomeBtn', 'addIncomeForm');
    if (addIncomeForm) {
      addIncomeForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('newIncName').value.trim();
        const type = document.getElementById('newIncType').value;
        const monthlyAvg = Number(document.getElementById('newIncAvg').value) || 0;
        if (!name) return;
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

    viewContainer.querySelectorAll('[data-del-inc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = userData.incomeSources.findIndex((i) => i.id === btn.dataset.delInc);
        if (idx === -1 || userData.incomeSources.length <= 1) return;
        const removed = userData.incomeSources.splice(idx, 1)[0];
        persist();
        showToast(`Đã xóa nguồn thu "${removed.name}".`);
        render();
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
        const limit = Number(document.getElementById('newBudgetLimit').value) || 0;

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
        const raw = window.prompt(`Nhập hạn mức mới cho "${b.category}" (VNĐ):`, String(b.limit));
        const val = Number(raw);
        if (val >= 100000) {
          b.limit = val;
          persist();
          showToast(`Đã cập nhật hạn mức "${b.category}" thành ${formatVND(val)}.`);
          render();
        }
      });
    });

    viewContainer.querySelectorAll('[data-del-budget]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = userData.budgets.findIndex((x) => x.id === btn.dataset.delBudget);
        if (idx === -1) return;
        const removed = userData.budgets.splice(idx, 1)[0];
        persist();
        showToast(`Đã xóa ngân sách "${removed.category}".`);
        render();
      });
    });

    const addGoalForm = toggleInlineForm('toggleAddGoalBtn', 'addGoalForm');
    if (addGoalForm) {
      addGoalForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('newGoalName').value.trim();
        const target = Number(document.getElementById('newGoalTarget').value) || 0;
        const saved = Number(document.getElementById('newGoalSaved').value) || 0;
        const monthlyContribution = Number(document.getElementById('newGoalMonthly').value) || 500000;
        if (!name || target <= 0) return;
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
        const raw = window.prompt(`Nhập số tiền muốn nạp vào "${goal.name}" (VNĐ):`, '1500000');
        const amt = Number(raw);
        if (amt > 0) {
          goal.saved = Math.min(goal.target, goal.saved + amt);
          persist();
          showToast(`Đã nạp +${formatVND(amt)} vào mục tiêu "${goal.name}"!`);
          render();
        }
      });
    });

    viewContainer.querySelectorAll('[data-del-goal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = userData.goals.findIndex((g) => g.id === btn.dataset.delGoal);
        if (idx === -1) return;
        const removed = userData.goals.splice(idx, 1)[0];
        persist();
        showToast(`Đã xóa mục tiêu "${removed.name}".`);
        render();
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
        const val = Number(document.getElementById('safetyFloorInput').value);
        if (val >= 500000) {
          userData.safetyFloor = val;
          persist();
          showToast(`Đã cập nhật ngưỡng số dư an toàn thành ${formatVND(val)}.`);
          render();
        }
      });
    }

    const sInc = document.getElementById('whatIfIncome');
    const sExp = document.getElementById('whatIfExpense');
    const sShock = document.getElementById('whatIfShock');
    if (sInc && sExp && sShock) {
      sInc.addEventListener('input', (e) => { whatIfState.incomeDeltaPct = Number(e.target.value); render(); });
      sExp.addEventListener('input', (e) => { whatIfState.expenseCutPct = Number(e.target.value); render(); });
      sShock.addEventListener('input', (e) => { whatIfState.shockCost = Number(e.target.value); render(); });

      viewContainer.querySelectorAll('[data-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = btn.dataset.preset;
          if (p === 'drop20') { whatIfState.incomeDeltaPct = -20; whatIfState.expenseCutPct = 0; whatIfState.shockCost = 0; }
          else if (p === 'shock') { whatIfState.incomeDeltaPct = -10; whatIfState.expenseCutPct = 5; whatIfState.shockCost = 10000000; }
          else if (p === 'optimize') { whatIfState.incomeDeltaPct = 10; whatIfState.expenseCutPct = 20; whatIfState.shockCost = 0; }
          else { whatIfState.incomeDeltaPct = 0; whatIfState.expenseCutPct = 0; whatIfState.shockCost = 0; }
          render();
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
        const amount = Number(document.getElementById('newInvAmount').value) || 0;
        const dueDate = document.getElementById('newInvDue').value;
        if (!title || amount <= 0) return;
        const seq = String((userData.invoices.length || 0) + 15).padStart(3, '0');
        userData.invoices.unshift({
          id: `INV-2026-${seq}`,
          client,
          title,
          amount,
          dueDate,
          status: 'pending',
          remindedAt: ''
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
        const contractValue = Number(document.getElementById('newProjVal').value) || 0;
        const cost = Number(document.getElementById('newProjCost').value) || 0;
        if (!name) return;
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
        invoicePreviewBody.innerHTML = `
          <div class="invoice-paper">
            <div class="invoice-paper-head">
              <div>
                <img src="assets/icons/Logo2.png" alt="Logo FinFlow" style="height:26px; margin-bottom:0.4rem;" />
                <div class="text-muted" style="font-size:0.78rem;">Người phát hành: <strong>${esc(currentUser.name)}</strong></div>
                <div class="text-muted" style="font-size:0.78rem;">Email: ${esc(currentUser.email)}</div>
              </div>
              <div style="text-align:right;">
                <div style="font-size:1.1rem; font-weight:700; color:#7DD3FC;">${esc(inv.id)}</div>
                <div class="text-muted" style="font-size:0.78rem;">Hạn thanh toán: ${inv.dueDate}</div>
              </div>
            </div>
            <div style="margin-bottom:1rem;">
              <div class="text-muted" style="font-size:0.76rem;">Khách hàng:</div>
              <div style="font-size:1rem; font-weight:700;">${esc(inv.client)}</div>
            </div>
            <table class="dash-table" style="min-width:0; margin-bottom:1rem;">
              <thead><tr><th>Hạng mục</th><th style="text-align:right;">Thành tiền</th></tr></thead>
              <tbody><tr><td>${esc(inv.title)}</td><td style="text-align:right; font-weight:700;">${formatVND(inv.amount)}</td></tr></tbody>
            </table>
            <div style="display:flex; justify-content:space-between; align-items:center; padding-top:0.75rem; border-top:1px solid rgba(148,163,184,0.2);">
              <span class="badge ${inv.status === 'paid' ? 'badge--paid' : inv.status === 'overdue' ? 'badge--overdue' : 'badge--pending'}">
                ${inv.status === 'paid' ? 'Đã thanh toán' : inv.status === 'overdue' ? 'Quá hạn' : 'Chờ thanh toán'}
              </span>
              <div style="font-size:1.15rem; font-weight:700; color:#38BDF8;">Tổng cộng: ${formatVND(inv.amount)}</div>
            </div>
          </div>
        `;
        invoiceModal.classList.add('is-open');
      });
    });

    viewContainer.querySelectorAll('[data-remind-inv]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const inv = userData.invoices.find((i) => i.id === btn.dataset.remindInv);
        if (!inv) return;
        inv.remindedAt = new Date().toLocaleDateString('vi-VN');
        persist();
        showToast(`Đã gửi nhắc thanh toán hóa đơn ${inv.id} tới ${inv.client}!`);
        render();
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
    txWalletSelect.innerHTML = userData.wallets
      .map((w) => `<option value="${esc(w.name)}" ${w.name === selectedWallet ? 'selected' : ''}>${esc(w.name)} (${formatVND(w.balance)})</option>`)
      .join('');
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
      document.getElementById('txAmount').value = existingTx.amount;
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
  document.getElementById('openAddTxModalBtn').addEventListener('click', () => openTxModal(null));
  document.getElementById('printInvoiceBtn').addEventListener('click', () => window.print());

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });
  [txModal, invoiceModal].forEach((m) => {
    m.addEventListener('click', (e) => {
      if (e.target === m) m.classList.remove('is-open');
    });
  });

  txForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const editId = txEditIdInput.value;
    const type = txTypeSelect.value;
    const title = document.getElementById('txTitle').value.trim();
    const amount = Number(document.getElementById('txAmount').value);
    const date = document.getElementById('txDate').value;
    let category = txCategorySelect.value;
    const walletName = txWalletSelect.value;
    const recurring = document.getElementById('txRecurring').checked;

    if (!title || !amount || amount <= 0) return;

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
     SIDEBAR NAVIGATION, MOBILE DRAWER & LOGOUT
     ======================================================================== */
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
  if (openSidebarBtn) {
    openSidebarBtn.addEventListener('click', () => {
      dashSidebar.classList.add('is-open');
      dashBackdrop.classList.add('is-open');
      if (closeSidebarBtn) closeSidebarBtn.style.display = 'inline-block';
    });
  }
  const closeDrawer = () => {
    dashSidebar.classList.remove('is-open');
    dashBackdrop.classList.remove('is-open');
  };
  if (closeSidebarBtn) closeSidebarBtn.addEventListener('click', closeDrawer);
  dashBackdrop.addEventListener('click', closeDrawer);

  document.getElementById('logoutBtn').addEventListener('click', () => {
    Auth.logout();
    window.location.href = 'index.html';
  });

  render();

  if (urlParams.get('action') === 'add-tx') {
    openTxModal(null);
  }
})();

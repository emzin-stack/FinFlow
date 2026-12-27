/**
 * FinFlow Logged-in Personal Home Page (home.html)
 * Distinctive Midnight Aurora Bento experience:
 * - Luminous FinFlow Virtual Member Card (Hero spotlight)
 * - 6-Month Cashflow Smooth SVG Sparkline
 * - Savings Goal Radial Ring (Free) / Health Score & Partner Spotlight (Premium)
 * - Wallets Share Stack & Editorial Activity Feed with thin-stroke SVGs
 * - Bottom Free Limits & Plan Dock (right above Footer)
 */
(function () {
  'use strict';

  const Auth = window.FinFlowAuth;
  if (!Auth) return;

  let currentUser = Auth.getCurrentUser();
  if (!currentUser) {
    window.location.replace('index.html');
    return;
  }

  let userData = Auth.getUserData(currentUser.email);

  const BASE_EXPENSE_CATEGORIES = [
    'Ăn uống',
    'Nhà ở & Hóa đơn',
    'Di chuyển',
    'Công cụ & Phần mềm',
    'Giải trí & Du lịch',
    'Mua sắm'
  ];
  const ACCENT_PALETTE = ['#38BDF8', '#6366F1', '#22C55E', '#F59E0B', '#EC4899', '#14B8A6', '#A78BFA', '#FB7185'];
  const FREE_LIMITS = { wallets: 2, incomeSources: 2, budgets: 2 };

  const memberCardEl = document.getElementById('homeMemberCard');
  const cashflowTileEl = document.getElementById('bentoCashflowTile');
  const focusTileEl = document.getElementById('bentoFocusTile');
  const walletsTileEl = document.getElementById('bentoWalletsTile');
  const activityTileEl = document.getElementById('bentoActivityTile');
  const bottomDockEl = document.getElementById('homeBottomPlanDock');
  const toastEl = document.getElementById('homeToast');

  // Modal references
  const modal = document.getElementById('homeTxModal');
  const txForm = document.getElementById('homeTxForm');
  const txType = document.getElementById('homeTxType');
  const txCategory = document.getElementById('homeTxCategory');
  const txWallet = document.getElementById('homeTxWallet');
  const customWrap = document.getElementById('homeCustomCatWrap');
  const customInput = document.getElementById('homeCustomCatInput');
  const customErr = document.getElementById('homeCustomCatError');
  const customChipsWrap = document.getElementById('homeCustomCatChipsWrap');
  const customChips = document.getElementById('homeCustomCatChips');

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 3400);
  }

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function uniqueCI(list) {
    const seen = new Set();
    const out = [];
    list.forEach((item) => {
      const clean = String(item || '').trim();
      if (!clean) return;
      const k = clean.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        out.push(clean);
      }
    });
    return out;
  }

  function getCategoryColor(catName) {
    const idx = BASE_EXPENSE_CATEGORIES.findIndex((c) => c.toLowerCase() === String(catName || '').toLowerCase());
    if (idx !== -1) return ACCENT_PALETTE[idx % ACCENT_PALETTE.length];
    let hash = 0;
    const str = String(catName || '');
    for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    return ACCENT_PALETTE[hash % ACCENT_PALETTE.length];
  }

  // Crisp thin-stroke (1.6px) SVG icon library
  const ICONS = {
    pulse: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l2.5-6 4 12 2.5-6H21"/></svg>`,
    target: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>`,
    spark: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6-5.6-1.9 5.6-1.9L12 3z"/></svg>`,
    wallet: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5.5" width="19" height="13" rx="2.5"/><path d="M16 12h5.5"/><circle cx="16.5" cy="12" r="1" fill="currentColor"/></svg>`,
    bank: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10l9-6 9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 19h18"/></svg>`,
    cash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6" width="19" height="12" rx="2.2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5h.01M18 14.5h.01"/></svg>`,
    activity: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10l5-5 5 5"/><path d="M17 14l-5 5-5-5"/></svg>`,
    arrowUpRight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7M9 7h8v8"/></svg>`,
    arrowDownRight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7l10 10M17 9v8H9"/></svg>`,
    shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7.5 3.2v5.4c0 4.6-3.1 7.9-7.5 9.4-4.4-1.5-7.5-4.8-7.5-9.4V6.2L12 3z"/><path d="M9.2 12.1l2 2 3.8-4"/></svg>`,
    contactless: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M8.5 8.5a5 5 0 0 1 0 7"/><path d="M12 6a8.5 8.5 0 0 1 0 12"/><path d="M15.5 3.5a12 12 0 0 1 0 17"/></svg>`,
    food: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11h16v1a7 7 0 0 1-7 7h-2a7 7 0 0 1-7-7v-1z"/><path d="M8 7V5M12 7V4M16 7V5"/></svg>`,
    home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/></svg>`,
    move: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2.3 5.2-5.2 2.3 2.3-5.2 5.2-2.3z"/></svg>`,
    layers: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l9 4.5-9 4.5-9-4.5L12 3z"/><path d="M3 12l9 4.5 9-4.5"/><path d="M3 16.5L12 21l9-4.5"/></svg>`,
    bag: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8h12l1 12H5L6 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>`,
    income: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6.5 10.5L12 5l5.5 5.5"/></svg>`
  };

  function getTxIcon(tx) {
    if (tx.type === 'income') return ICONS.income;
    const c = String(tx.category || '').toLowerCase();
    if (c.includes('ăn')) return ICONS.food;
    if (c.includes('nhà') || c.includes('hóa đơn')) return ICONS.home;
    if (c.includes('di chuyển')) return ICONS.move;
    if (c.includes('công cụ') || c.includes('phần mềm')) return ICONS.layers;
    if (c.includes('mua')) return ICONS.bag;
    return ICONS.spark;
  }

  function getWalletIcon(walletType) {
    const t = String(walletType || '').toLowerCase();
    if (t.includes('ngân')) return ICONS.bank;
    if (t.includes('tiền mặt')) return ICONS.cash;
    return ICONS.wallet;
  }

  function formatCompactVND(val) {
    const abs = Math.abs(val);
    if (abs >= 1000000) return `${(val / 1000000).toFixed(1).replace('.0', '')}tr`;
    if (abs >= 1000) return `${Math.round(val / 1000)}k`;
    return `${val}đ`;
  }

  function computeSummary() {
    const totalBalance = userData.wallets.reduce((s, w) => s + Number(w.balance || 0), 0);
    const decTx = userData.transactions.filter((t) => (t.date || '').slice(0, 7) === '2026-12');
    const decIncome = decTx.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0);
    const decExpense = decTx.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0);
    const netFlow = decIncome - decExpense;
    const savingsRate = decIncome > 0 ? Math.max(0, Math.round((netFlow / decIncome) * 100)) : 0;

    const history = (userData.monthlyHistory || []).slice(-6);
    const prevMonth = history.length >= 2 ? history[history.length - 2] : { income: decIncome, expense: decExpense };
    const incDeltaPct = prevMonth.income > 0 ? Math.round(((decIncome - prevMonth.income) / prevMonth.income) * 100) : 0;
    const expDeltaPct = prevMonth.expense > 0 ? Math.round(((decExpense - prevMonth.expense) / prevMonth.expense) * 100) : 0;

    // Sync latest month in sparkline with live December numbers
    const sparkHistory = history.map((item, idx) =>
      idx === history.length - 1 ? { ...item, income: decIncome, expense: decExpense } : item
    );

    const hasFinancialData =
      userData.wallets.length > 0 ||
      userData.transactions.length > 0 ||
      userData.incomeSources.length > 0;

    const totalAvgIncome = userData.incomeSources.reduce((s, i) => s + Number(i.monthlyAvg || 0), 0);
    const stableAvg = userData.incomeSources
      .filter((i) => i.type === 'stable')
      .reduce((s, i) => s + Number(i.monthlyAvg || 0), 0);
    const stableSharePct = totalAvgIncome > 0 ? Math.round((stableAvg / totalAvgIncome) * 100) : 0;
    const variableSharePct = totalAvgIncome > 0 ? 100 - stableSharePct : 0;

    const decExpenseByCat = {};
    decTx.filter((t) => t.type === 'expense').forEach((t) => {
      decExpenseByCat[t.category] = (decExpenseByCat[t.category] || 0) + Number(t.amount || 0);
    });
    const budgetOk = userData.budgets.filter((b) => (decExpenseByCat[b.category] || 0) <= b.limit).length;
    const bufferMonths = decExpense > 0 ? totalBalance / decExpense : totalBalance > 0 ? 3 : 0;
    const healthScore = hasFinancialData
      ? Math.max(
          0,
          Math.min(
            98,
            Math.min(35, Math.round(savingsRate * 0.78)) +
              Math.round(stableSharePct * 0.25) +
              Math.min(25, Math.round(bufferMonths * 7.5)) +
              (userData.budgets.length > 0 ? Math.round((budgetOk / userData.budgets.length) * 15) : 12)
          )
        )
      : 0;

    return {
      hasFinancialData,
      totalBalance,
      decIncome,
      decExpense,
      netFlow,
      savingsRate,
      incDeltaPct,
      expDeltaPct,
      sparkHistory,
      stableSharePct,
      variableSharePct,
      bufferMonths,
      healthScore
    };
  }

  function buildSmoothPath(points) {
    if (!points.length) return '';
    if (points.length === 1) return `M${points[0].x},${points[0].y}`;
    let d = `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cx = ((p0.x + p1.x) / 2).toFixed(1);
      d += ` C${cx},${p0.y.toFixed(1)} ${cx},${p1.y.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
    }
    return d;
  }

  function renderSparklineSVG(history) {
    const hasAnyValue = Array.isArray(history) && history.some((h) => Number(h.income) > 0 || Number(h.expense) > 0);
    if (!hasAnyValue) {
      return `
        <div class="dash-empty-state dash-empty-state--compact">
          <div class="dash-empty-title">Chưa có dữ liệu dòng tiền</div>
          <p class="dash-empty-desc">Thêm giao dịch thu nhập hoặc chi tiêu đầu tiên để biểu đồ 6 tháng tự động hiển thị.</p>
          <div class="dash-empty-actions">
            <button type="button" class="btn btn-primary btn-sm" data-home-open-tx>+ Thêm giao dịch đầu tiên</button>
          </div>
        </div>
      `;
    }

    const W = 520;
    const H = 128;
    const padX = 24;
    const padTop = 14;
    const padBottom = 24;
    const plotW = W - padX * 2;
    const plotH = H - padTop - padBottom;

    const maxVal = Math.max(1, ...history.flatMap((h) => [h.income, h.expense])) * 1.12;
    const stepX = history.length > 1 ? plotW / (history.length - 1) : 0;

    const incPts = history.map((h, i) => ({
      x: padX + i * stepX,
      y: padTop + plotH - (h.income / maxVal) * plotH,
      label: h.month,
      val: h.income
    }));
    const expPts = history.map((h, i) => ({
      x: padX + i * stepX,
      y: padTop + plotH - (h.expense / maxVal) * plotH,
      label: h.month,
      val: h.expense
    }));

    const incLine = buildSmoothPath(incPts);
    const expLine = buildSmoothPath(expPts);
    const baseY = (padTop + plotH).toFixed(1);
    const incArea = `${incLine} L${incPts[incPts.length - 1].x.toFixed(1)},${baseY} L${incPts[0].x.toFixed(1)},${baseY} Z`;
    const lastInc = incPts[incPts.length - 1];
    const lastExp = expPts[expPts.length - 1];

    const labels = incPts
      .map(
        (p, idx) =>
          `<text x="${p.x.toFixed(1)}" y="${H - 6}" text-anchor="middle" fill="${idx === incPts.length - 1 ? '#E2E8F0' : '#64748B'}" font-size="11" font-weight="${idx === incPts.length - 1 ? '700' : '500'}">${esc(p.label)}</text>`
      )
      .join('');

    return `
      <svg class="bento-spark-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Biểu đồ nhịp thu nhập và chi tiêu 6 tháng gần nhất">
        <defs>
          <linearGradient id="homeSparkArea" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.34"/>
            <stop offset="100%" stop-color="#2563EB" stop-opacity="0.01"/>
          </linearGradient>
          <linearGradient id="homeSparkStroke" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#6366F1"/>
            <stop offset="55%" stop-color="#38BDF8"/>
            <stop offset="100%" stop-color="#5EEAD4"/>
          </linearGradient>
        </defs>
        <line x1="${padX}" y1="${padTop}" x2="${W - padX}" y2="${padTop}" stroke="rgba(148,163,184,0.12)" stroke-dasharray="3 4"/>
        <line x1="${padX}" y1="${padTop + plotH / 2}" x2="${W - padX}" y2="${padTop + plotH / 2}" stroke="rgba(148,163,184,0.12)" stroke-dasharray="3 4"/>
        <line x1="${padX}" y1="${baseY}" x2="${W - padX}" y2="${baseY}" stroke="rgba(148,163,184,0.18)"/>

        <path d="${incArea}" fill="url(#homeSparkArea)"/>
        <path d="${expLine}" fill="none" stroke="#818CF8" stroke-width="2" stroke-dasharray="5 4" stroke-linecap="round" opacity="0.85"/>
        <path d="${incLine}" fill="none" stroke="url(#homeSparkStroke)" stroke-width="2.6" stroke-linecap="round"/>

        <circle cx="${lastExp.x.toFixed(1)}" cy="${lastExp.y.toFixed(1)}" r="4" fill="#818CF8" stroke="#070B1A" stroke-width="2"/>
        <circle cx="${lastInc.x.toFixed(1)}" cy="${lastInc.y.toFixed(1)}" r="8" fill="rgba(56,189,248,0.22)"/>
        <circle cx="${lastInc.x.toFixed(1)}" cy="${lastInc.y.toFixed(1)}" r="4.5" fill="#5EEAD4" stroke="#070B1A" stroke-width="2"/>
        ${labels}
      </svg>
    `;
  }

  function renderHome() {
    currentUser = Auth.getCurrentUser();
    if (!currentUser) {
      window.location.replace('index.html');
      return;
    }
    userData = Auth.getUserData(currentUser.email);
    const isPrem = currentUser.plan === 'premium';
    const m = computeSummary();

    // 1. Editorial Hero Copy
    const planBadge = document.getElementById('homePlanBadge');
    planBadge.className = `plan-chip ${isPrem ? 'plan-chip--premium' : 'plan-chip--free'}`;
    planBadge.textContent = isPrem ? '★ FINFLOW PARTNER' : 'GÓI FREE';
    document.getElementById('homeRoleText').textContent = currentUser.roleLabel || '';

    const hour = new Date().getHours();
    const greetPrefix = hour < 12 ? 'Chào buổi sáng' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
    document.getElementById('homeGreeting').innerHTML = `${greetPrefix},<br /><span class="hero-title-accent">${esc(currentUser.name)}</span>`;
    document.getElementById('homeSummaryText').innerHTML = m.hasFinancialData
      ? `
      Dòng tiền ròng tháng này đạt <strong style="color:${m.netFlow >= 0 ? 'var(--ink-green)' : 'var(--ink-rose)'};">${m.netFlow >= 0 ? '+' : ''}${Auth.formatVND(m.netFlow)}</strong>
      với tỷ lệ tiết kiệm <strong>${m.savingsRate}%</strong> — mọi con số quan trọng đã sẵn sàng ngay trước mắt bạn.
    `
      : `
      Chào mừng bạn đến với FinFlow! Tài khoản của bạn đang hoàn toàn mới — hãy <strong>thêm ví đầu tiên</strong> hoặc <strong>ghi giao dịch</strong> để bắt đầu theo dõi dòng tiền thực tế.
    `;

    // 2. Signature Floating FinFlow Member / Wealth Card
    const cardHolder = String(currentUser.name || 'FINFLOW USER').toUpperCase();
    memberCardEl.innerHTML = `
      <div class="ff-member-card ${isPrem ? 'ff-member-card--premium' : ''}">
        <div class="ff-card-mesh" aria-hidden="true"></div>
        <div class="ff-card-top">
          <div class="ff-card-brand">
            <img src="assets/icons/Logo1.png" alt="" width="28" height="28" />
            <div>
              <span class="ff-card-tier">${isPrem ? 'FINFLOW PARTNER ★' : 'FINFLOW PERSONAL'}</span>
              <span class="ff-card-sub">${userData.wallets.length} ví đang hoạt động</span>
            </div>
          </div>
          <span class="ff-card-wave-icon" aria-hidden="true">${ICONS.contactless}</span>
        </div>

        <div class="ff-card-balance-block">
          <span class="ff-card-label">Tổng tài sản khả dụng</span>
          <div class="ff-card-balance">${Auth.formatVND(m.totalBalance)}</div>
        </div>

        <div class="ff-card-footer">
          <div class="ff-card-holder">
            <span>CHỦ TÀI KHOẢN</span>
            <strong>${esc(cardHolder)}</strong>
          </div>
          <div class="ff-card-runway">
            <span class="ff-card-runway-icon" aria-hidden="true">${ICONS.shield}</span>
            <div>
              <span>Quỹ dự phòng</span>
              <strong>${m.bufferMonths > 0 ? `~${m.bufferMonths.toFixed(1)} tháng` : 'Chưa có'}</strong>
            </div>
          </div>
        </div>
      </div>
    `;

    // 3. Bento Tile 1 (7 cols): 6-Month Cashflow Pulse + Sparkline
    cashflowTileEl.innerHTML = `
      <div class="bento-head">
        <div class="bento-head-left">
          <span class="bento-icon bento-icon--cyan" aria-hidden="true">${ICONS.pulse}</span>
          <div>
            <h2 class="bento-title">Nhịp dòng tiền 6 tháng</h2>
            <p class="bento-sub">Xu hướng thu nhập &amp; chi tiêu theo thời gian thực</p>
          </div>
        </div>
        <span class="bento-pill ${m.netFlow >= 0 ? 'bento-pill--mint' : 'bento-pill--danger'}">
          ${m.netFlow >= 0 ? '+' : ''}${formatCompactVND(m.netFlow)} · Tiết kiệm ${m.savingsRate}%
        </span>
      </div>

      <div class="bento-flow-metrics">
        <div class="bento-flow-stat">
          <span class="bento-flow-arrow bento-flow-arrow--in" aria-hidden="true">${ICONS.arrowUpRight}</span>
          <div>
            <span class="bento-flow-label">Thu tháng 12</span>
            <strong class="bento-flow-val">${Auth.formatVND(m.decIncome)}</strong>
          </div>
          <span class="bento-delta ${m.incDeltaPct >= 0 ? 'is-pos' : 'is-neg'}">${m.incDeltaPct >= 0 ? '+' : ''}${m.incDeltaPct}%</span>
        </div>

        <div class="bento-flow-stat">
          <span class="bento-flow-arrow bento-flow-arrow--out" aria-hidden="true">${ICONS.arrowDownRight}</span>
          <div>
            <span class="bento-flow-label">Chi tháng 12</span>
            <strong class="bento-flow-val">${Auth.formatVND(m.decExpense)}</strong>
          </div>
          <span class="bento-delta ${m.expDeltaPct <= 0 ? 'is-pos' : 'is-warn'}">${m.expDeltaPct >= 0 ? '+' : ''}${m.expDeltaPct}%</span>
        </div>
      </div>

      <div class="bento-spark-wrap">
        ${renderSparklineSVG(m.sparkHistory)}
      </div>

      <div class="bento-spark-legend">
        <span><i class="bento-dot bento-dot--cyan"></i>Thu nhập</span>
        <span><i class="bento-dot bento-dot--violet"></i>Chi tiêu</span>
        <a href="dashboard.html?tab=overview" class="bento-link">Xem báo cáo đầy đủ →</a>
      </div>
    `;

    // 4. Bento Tile 2 (5 cols): Goal Progress Ring (Free) OR Health Score & Partner Spotlight (Premium)
    if (isPrem) {
      const r = 66;
      const circ = 2 * Math.PI * r;
      const offset = circ - (m.healthScore / 100) * circ;
      const projects = userData.projects || [];
      const totalProfit = projects.reduce((s, p) => s + (p.contractValue - p.cost), 0);
      const overdueInvoices = (userData.invoices || []).filter((i) => i.status === 'overdue');
      const overdueAmt = overdueInvoices.reduce((s, i) => s + i.amount, 0);

      focusTileEl.innerHTML = `
        <div class="bento-head">
          <div class="bento-head-left">
            <span class="bento-icon bento-icon--violet" aria-hidden="true">${ICONS.spark}</span>
            <div>
              <h2 class="bento-title">Sức khỏe tài chính</h2>
              <p class="bento-sub">Đặc quyền FinFlow Partner</p>
            </div>
          </div>
          <a href="dashboard.html?tab=forecast" class="bento-link">Dự báo →</a>
        </div>

        <div class="bento-ring-stage bento-ring-stage--health">
          <div class="bento-ring-wrap">
            <svg viewBox="0 0 168 168" width="168" height="168" aria-hidden="true">
              <defs>
                <linearGradient id="partnerRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#6366F1"/>
                  <stop offset="55%" stop-color="#38BDF8"/>
                  <stop offset="100%" stop-color="#5EEAD4"/>
                </linearGradient>
              </defs>
              <circle cx="84" cy="84" r="${r}" fill="none" stroke="rgba(148,163,184,0.16)" stroke-width="11"/>
              <circle cx="84" cy="84" r="${r}" fill="none" stroke="url(#partnerRingGrad)" stroke-width="11"
                stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${offset}" transform="rotate(-90 84 84)"/>
            </svg>
            <div class="bento-ring-center">
              <strong class="gradient-text-soft">${m.healthScore}</strong>
              <span>/100 điểm</span>
            </div>
          </div>

          <div class="bento-ring-meta">
            <div class="bento-stability-label">
              <span>Ổn định <strong style="color:var(--ink-cyan);">${m.stableSharePct}%</strong></span>
              <span>Biến động <strong style="color:var(--ink-amber);">${m.variableSharePct}%</strong></span>
            </div>
            <div class="bento-split-bar" aria-hidden="true">
              <span style="width:${m.stableSharePct}%;"></span>
            </div>
          </div>
        </div>

        <div class="bento-partner-strip">
          <div>
            <span>Lợi nhuận dự án (${projects.length})</span>
            <strong style="color:var(--ink-green);">${Auth.formatVND(totalProfit)}</strong>
          </div>
          <div>
            <span>Công nợ quá hạn (${overdueInvoices.length})</span>
            <strong style="color:${overdueAmt > 0 ? 'var(--ink-rose)' : 'var(--ink-cyan)'};">${Auth.formatVND(overdueAmt)}</strong>
          </div>
        </div>
      `;
    } else {
      const goals = userData.goals || [];
      if (goals.length === 0) {
        focusTileEl.innerHTML = `
          <div class="bento-head">
            <div class="bento-head-left">
              <span class="bento-icon bento-icon--mint" aria-hidden="true">${ICONS.target}</span>
              <div>
                <h2 class="bento-title">Mục tiêu trọng tâm</h2>
                <p class="bento-sub">Tiến độ tích lũy đang theo đuổi</p>
              </div>
            </div>
            <a href="dashboard.html?tab=budgets" class="bento-link">Chi tiết →</a>
          </div>
          <div class="dash-empty-state dash-empty-state--compact">
            <span class="dash-empty-icon" aria-hidden="true">${ICONS.target}</span>
            <div class="dash-empty-title">Chưa có mục tiêu tài chính</div>
            <p class="dash-empty-desc">Đặt mục tiêu tiết kiệm đầu tiên để theo dõi tiến độ tích lũy mỗi tháng.</p>
            <div class="dash-empty-actions">
              <a href="dashboard.html?tab=budgets&action=add-goal" class="btn btn-primary btn-sm">+ Thêm mục tiêu đầu tiên</a>
            </div>
          </div>
        `;
      } else {
      const topGoal = goals[0];
      const topPct = Math.min(100, Math.round((topGoal.saved / (topGoal.target || 1)) * 100));
      const r = 48;
      const circ = 2 * Math.PI * r;
      const offset = circ - (topPct / 100) * circ;
      const secondGoal = goals[1];
      const secPct = secondGoal ? Math.min(100, Math.round((secondGoal.saved / (secondGoal.target || 1)) * 100)) : 0;

      focusTileEl.innerHTML = `
        <div class="bento-head">
          <div class="bento-head-left">
            <span class="bento-icon bento-icon--mint" aria-hidden="true">${ICONS.target}</span>
            <div>
              <h2 class="bento-title">Mục tiêu trọng tâm</h2>
              <p class="bento-sub">Tiến độ tích lũy đang theo đuổi</p>
            </div>
          </div>
          <a href="dashboard.html?tab=budgets" class="bento-link">Chi tiết →</a>
        </div>

        <div class="bento-ring-stage">
          <div class="bento-ring-wrap">
            <svg viewBox="0 0 120 120" width="124" height="124" aria-hidden="true">
              <defs>
                <linearGradient id="goalRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#6366F1"/>
                  <stop offset="52%" stop-color="#38BDF8"/>
                  <stop offset="100%" stop-color="#5EEAD4"/>
                </linearGradient>
              </defs>
              <circle cx="60" cy="60" r="${r}" fill="none" stroke="rgba(148,163,184,0.14)" stroke-width="9"/>
              <circle cx="60" cy="60" r="${r}" fill="none" stroke="url(#goalRingGrad)" stroke-width="9"
                stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${offset}" transform="rotate(-90 60 60)"/>
            </svg>
            <div class="bento-ring-center">
              <strong class="gradient-text-soft">${topPct}%</strong>
              <span>hoàn thành</span>
            </div>
          </div>

          <div class="bento-ring-meta">
            <strong class="bento-goal-name">${esc(topGoal.name)}</strong>
            <div class="bento-goal-nums">
              <span>${Auth.formatVND(topGoal.saved)}</span>
              <span class="text-muted">/ ${Auth.formatVND(topGoal.target)}</span>
            </div>
            <p class="bento-ring-note">Còn cần ${Auth.formatVND(Math.max(0, topGoal.target - topGoal.saved))} để cán đích.</p>
          </div>
        </div>

        ${
          secondGoal
            ? `
            <div class="bento-secondary-goal">
              <div class="bento-secondary-head">
                <span>${esc(secondGoal.name)}</span>
                <strong>${secPct}%</strong>
              </div>
              <div class="progress-track">
                <div class="progress-fill" style="width:${secPct}%"></div>
              </div>
            </div>`
            : ''
        }
      `;
      }
    }

    // 5. Bento Tile 3 (5 cols): Wallets & Balance Allocation
    const positiveTotal = userData.wallets.reduce((s, w) => s + Math.max(0, Number(w.balance || 0)), 0) || 1;
    const walletsHTML = userData.wallets
      .slice(0, 4)
      .map((w, idx) => {
        const share = Math.max(4, Math.round((Math.max(0, Number(w.balance || 0)) / positiveTotal) * 100));
        const accent = ACCENT_PALETTE[idx % ACCENT_PALETTE.length];
        return `
          <div class="bento-wallet-item">
            <div class="bento-wallet-row">
              <span class="bento-wallet-icon" style="color:${accent}; background:${accent}1F;" aria-hidden="true">${getWalletIcon(w.type)}</span>
              <div class="bento-wallet-info">
                <strong>${esc(w.name)}</strong>
                <span>${esc(w.type)} · ${share}% tổng số dư</span>
              </div>
              <div class="bento-wallet-bal">${Auth.formatVND(w.balance)}</div>
            </div>
            <div class="bento-wallet-bar">
              <span style="width:${share}%; background:${accent};"></span>
            </div>
          </div>
        `;
      })
      .join('');

    walletsTileEl.innerHTML = `
      <div class="bento-head">
        <div class="bento-head-left">
          <span class="bento-icon bento-icon--blue" aria-hidden="true">${ICONS.wallet}</span>
          <div>
            <h2 class="bento-title">Ví &amp; phân bổ số dư</h2>
            <p class="bento-sub">${userData.wallets.length} tài khoản đang theo dõi</p>
          </div>
        </div>
        <a href="dashboard.html?tab=wallets" class="bento-link">Quản lý →</a>
      </div>
      <div class="bento-wallet-list">
        ${
          walletsHTML ||
          `<div class="dash-empty-state dash-empty-state--compact">
            <span class="dash-empty-icon" aria-hidden="true">${ICONS.wallet}</span>
            <div class="dash-empty-title">Chưa có ví nào</div>
            <p class="dash-empty-desc">Thêm tài khoản ngân hàng, ví điện tử hoặc tiền mặt để theo dõi số dư.</p>
            <div class="dash-empty-actions">
              <a href="dashboard.html?tab=wallets&action=add-wallet" class="btn btn-primary btn-sm">+ Thêm ví đầu tiên</a>
            </div>
          </div>`
        }
      </div>
    `;

    // 6. Bento Tile 4 (7 cols): Editorial Recent Activity Feed (replaces dense table)
    const recent = userData.transactions.slice(0, 5);
    const feedHTML = recent.length
      ? recent
          .map((t) => {
            const accent = t.type === 'income' ? '#22C55E' : getCategoryColor(t.category);
            return `
              <div class="bento-feed-item">
                <span class="bento-feed-icon" style="color:${accent}; background:${accent}1F;" aria-hidden="true">${getTxIcon(t)}</span>
                <div class="bento-feed-main">
                  <div class="bento-feed-title">
                    <strong>${esc(t.title)}</strong>
                    ${t.recurring ? '<span class="badge badge--recurring">Định kỳ</span>' : ''}
                  </div>
                  <div class="bento-feed-meta">
                    <span>${esc(t.category)}</span>
                    <span>·</span>
                    <span>${esc(t.wallet)}</span>
                    <span>·</span>
                    <span>${esc(t.date)}</span>
                  </div>
                </div>
                <div class="bento-feed-amt ${t.type === 'income' ? 'is-in' : 'is-out'}">
                  ${t.type === 'income' ? '+' : '-'}${Auth.formatVND(t.amount)}
                </div>
              </div>
            `;
          })
          .join('')
      : `<div class="dash-empty-state dash-empty-state--compact">
          <span class="dash-empty-icon" aria-hidden="true">${ICONS.activity}</span>
          <div class="dash-empty-title">Chưa có giao dịch nào</div>
          <p class="dash-empty-desc">Mọi khoản thu chi mới ghi nhận sẽ xuất hiện tại đây.</p>
          <div class="dash-empty-actions">
            <button type="button" class="btn btn-primary btn-sm" data-home-open-tx>+ Thêm giao dịch đầu tiên</button>
          </div>
        </div>`;

    activityTileEl.innerHTML = `
      <div class="bento-head">
        <div class="bento-head-left">
          <span class="bento-icon bento-icon--cyan" aria-hidden="true">${ICONS.activity}</span>
          <div>
            <h2 class="bento-title">Hoạt động gần đây</h2>
            <p class="bento-sub">${recent.length ? '5 biến động tài chính mới nhất' : 'Chưa có biến động nào'}</p>
          </div>
        </div>
        <a href="dashboard.html?tab=transactions" class="bento-link">Xem tất cả giao dịch →</a>
      </div>
      <div class="bento-feed-list">${feedHTML}</div>
    `;

    document.querySelectorAll('[data-home-open-tx]').forEach((btn) => {
      btn.addEventListener('click', openTxModal);
    });

    // 7. Bottom Plan & Free Limits Dock (calmly placed at the VERY BOTTOM right above Footer)
    if (isPrem) {
      bottomDockEl.innerHTML = `
        <div class="container">
          <div class="plan-dock plan-dock--premium">
            <div class="plan-dock-left">
              <span class="plan-chip plan-chip--premium">★ FINFLOW PARTNER · ĐANG HOẠT ĐỘNG</span>
              <h3>Toàn bộ công cụ phân tích &amp; dự báo chuyên sâu đã mở khóa</h3>
              <p class="text-muted">Không giới hạn ví, nguồn thu, ngân sách, mô phỏng What-if 30–90 ngày và Freelancer Studio.</p>
            </div>
            <div class="plan-dock-actions">
              <a href="dashboard.html?tab=forecast" class="btn btn-outline btn-sm">Dự báo &amp; What-if</a>
              <a href="dashboard.html?tab=freelancer" class="btn btn-primary btn-sm">Freelancer Studio ↗</a>
            </div>
          </div>
        </div>
      `;
    } else {
      const wPct = Math.min(100, Math.round((userData.wallets.length / FREE_LIMITS.wallets) * 100));
      const iPct = Math.min(100, Math.round((userData.incomeSources.length / FREE_LIMITS.incomeSources) * 100));
      const bPct = Math.min(100, Math.round((userData.budgets.length / FREE_LIMITS.budgets) * 100));

      bottomDockEl.innerHTML = `
        <div class="container">
          <div class="plan-dock plan-dock--free">
            <div class="plan-dock-limits">
              <div class="plan-dock-head">
                <span class="plan-chip plan-chip--free">GÓI FREE · TRẠNG THÁI HẠN MỨC</span>
                <h3>Hạn mức tài khoản hiện tại</h3>
              </div>
              <div class="plan-dock-meters">
                <div class="plan-meter">
                  <div class="progress-row-head"><span>Tài khoản / Ví</span><strong>${userData.wallets.length} / ${FREE_LIMITS.wallets}</strong></div>
                  <div class="progress-track"><div class="progress-fill ${wPct >= 100 ? 'progress-fill--warn' : ''}" style="width:${wPct}%"></div></div>
                </div>
                <div class="plan-meter">
                  <div class="progress-row-head"><span>Nguồn thu nhập</span><strong>${userData.incomeSources.length} / ${FREE_LIMITS.incomeSources}</strong></div>
                  <div class="progress-track"><div class="progress-fill ${iPct >= 100 ? 'progress-fill--warn' : ''}" style="width:${iPct}%"></div></div>
                </div>
                <div class="plan-meter">
                  <div class="progress-row-head"><span>Ngân sách tháng</span><strong>${userData.budgets.length} / ${FREE_LIMITS.budgets}</strong></div>
                  <div class="progress-track"><div class="progress-fill ${bPct >= 100 ? 'progress-fill--warn' : ''}" style="width:${bPct}%"></div></div>
                </div>
              </div>
            </div>

            <div class="plan-dock-upgrade">
              <div class="plan-dock-upgrade-head">
                <img src="assets/icons/Logo1.png" alt="" width="24" height="24" />
                <strong class="gradient-text-soft">Nâng cấp FinFlow Partner</strong>
              </div>
              <p class="text-muted">
                Mở rộng không giới hạn ví, ngân sách, <strong>Dự báo dòng tiền 30–90 ngày</strong>, <strong>What-if</strong> và <strong>Health Score</strong> chỉ từ 49.000đ/tháng.
              </p>
              <a href="upgrade.html" class="btn btn-primary btn-sm btn-block">Nâng cấp ngay (Thanh toán QR) ★</a>
            </div>
          </div>
        </div>
      `;
    }
  }

  /* ========================================================================
     QUICK ADD TRANSACTION MODAL WITH CUSTOM "KHÁC" CATEGORY
     ======================================================================== */
  function isOtherVal(v) {
    return v === 'Khác' || v === 'Thu nhập khác';
  }

  function syncCustomUI(shouldFocus) {
    const isOther = isOtherVal(txCategory.value);
    customWrap.classList.toggle('is-visible', isOther);
    customErr.classList.remove('is-visible');
    if (isOther && shouldFocus) customInput.focus();
    if (!isOther) customInput.value = '';
  }

  function renderCustomChips() {
    const group = txType.value === 'income' ? 'income' : 'expense';
    const list = Auth.getCustomCategories(currentUser.email)[group] || [];
    if (list.length === 0) {
      customChipsWrap.style.display = 'none';
      customChips.innerHTML = '';
      return;
    }
    customChipsWrap.style.display = 'block';
    customChips.innerHTML = list
      .map(
        (name) => `
        <span class="custom-cat-chip">
          <button type="button" class="custom-cat-chip-pick" data-pick-cat="${esc(name)}">${esc(name)}</button>
          <button type="button" class="custom-cat-chip-del" data-del-cat="${esc(name)}" title="Xóa danh mục tùy chỉnh">×</button>
        </span>
      `
      )
      .join('');

    customChips.querySelectorAll('[data-pick-cat]').forEach((b) => {
      b.addEventListener('click', () => {
        txCategory.value = b.dataset.pickCat;
        syncCustomUI(false);
      });
    });
    customChips.querySelectorAll('[data-del-cat]').forEach((b) => {
      b.addEventListener('click', () => {
        Auth.removeCustomCategory(currentUser.email, group, b.dataset.delCat);
        populateTxModal();
        showToast(`Đã xóa danh mục tùy chỉnh "${b.dataset.delCat}".`);
      });
    });
  }

  function populateTxModal() {
    const type = txType.value;
    const custom = Auth.getCustomCategories(currentUser.email);
    const cats =
      type === 'income'
        ? [...uniqueCI([...userData.incomeSources.map((s) => s.name), ...custom.income]), 'Thu nhập khác']
        : [...uniqueCI([...BASE_EXPENSE_CATEGORIES, ...custom.expense]), 'Khác'];

    txCategory.innerHTML = cats.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    txWallet.innerHTML = userData.wallets.length
      ? userData.wallets
          .map((w) => `<option value="${esc(w.name)}">${esc(w.name)} (${Auth.formatVND(w.balance)})</option>`)
          .join('')
      : '<option value="Chưa gán ví">Chưa có ví (ghi nhận chung)</option>';
    renderCustomChips();
    syncCustomUI(false);
  }

  function openTxModal() {
    txForm.reset();
    txType.value = 'expense';
    document.getElementById('homeTxDate').value = '2026-12-25';
    customInput.value = '';
    customErr.classList.remove('is-visible');
    populateTxModal();
    modal.classList.add('is-open');
  }

  function closeTxModal() {
    modal.classList.remove('is-open');
  }

  const homeAddTxBtn = document.getElementById('homeAddTxBtn');
  homeAddTxBtn.addEventListener('click', openTxModal);
  document.getElementById('closeHomeTxModal').addEventListener('click', closeTxModal);
  document.getElementById('cancelHomeTxModal').addEventListener('click', closeTxModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeTxModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('is-open')) {
      closeTxModal();
      if (homeAddTxBtn) homeAddTxBtn.focus();
    }
  });
  txType.addEventListener('change', populateTxModal);
  txCategory.addEventListener('change', () => syncCustomUI(true));

  const homeTxAmountInput = document.getElementById('homeTxAmount');
  if (homeTxAmountInput) Auth.bindMoneyInput(homeTxAmountInput);

  txForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const type = txType.value;
    const title = document.getElementById('homeTxTitle').value.trim();
    const amount = Auth.parseMoneyInput(homeTxAmountInput ? homeTxAmountInput.value : 0);
    const date = document.getElementById('homeTxDate').value;
    let category = txCategory.value;
    const walletName = txWallet.value;
    const recurring = document.getElementById('homeTxRecurring').checked;
    if (!title || !amount || amount < 1000) {
      showToast('Vui lòng nhập mô tả và số tiền hợp lệ (tối thiểu 1.000đ).');
      return;
    }

    if (isOtherVal(category)) {
      const group = type === 'income' ? 'income' : 'expense';
      const baseList = type === 'income' ? userData.incomeSources.map((s) => s.name) : BASE_EXPENSE_CATEGORIES;
      const res = Auth.addCustomCategory(currentUser.email, group, customInput.value, baseList);
      if (!res.ok) {
        customErr.textContent = res.message;
        customErr.classList.add('is-visible');
        customInput.focus();
        return;
      }
      category = res.value;
    }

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

    Auth.saveUserData(currentUser.email, userData);
    closeTxModal();
    showToast(`Đã ghi nhận ${type === 'income' ? 'thu nhập' : 'chi tiêu'} ${Auth.formatVND(amount)} — ${category}!`);
    renderHome();
  });

  renderHome();
})();

/**
 * FinFlow Logged-in Personal Home Page (home.html)
 * Renders personalized greeting, KPI overview cards, Quick Actions,
 * 5 recent transactions (with custom categories), Free/Premium status panel,
 * and Quick Add Transaction modal with custom "Khác" category persistence.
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
  const DONUT_COLORS = ['#38BDF8', '#6366F1', '#22C55E', '#F59E0B', '#EC4899', '#14B8A6', '#A78BFA', '#FB7185'];
  const FREE_LIMITS = { wallets: 2, incomeSources: 2, budgets: 2 };

  const kpiGrid = document.getElementById('homeKpiGrid');
  const recentTxBody = document.getElementById('homeRecentTxBody');
  const planPanel = document.getElementById('homePlanPanel');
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
    if (idx !== -1) return DONUT_COLORS[idx % DONUT_COLORS.length];
    let hash = 0;
    const str = String(catName || '');
    for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    return DONUT_COLORS[hash % DONUT_COLORS.length];
  }

  function computeSummary() {
    const totalBalance = userData.wallets.reduce((s, w) => s + Number(w.balance || 0), 0);
    const decTx = userData.transactions.filter((t) => (t.date || '').slice(0, 7) === '2026-12');
    const decIncome = decTx.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0);
    const decExpense = decTx.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0);
    const netFlow = decIncome - decExpense;
    const savingsRate = decIncome > 0 ? Math.max(0, Math.round((netFlow / decIncome) * 100)) : 0;

    const prevMonth = userData.monthlyHistory[userData.monthlyHistory.length - 2] || { income: decIncome, expense: decExpense };
    const incDeltaPct = prevMonth.income > 0 ? Math.round(((decIncome - prevMonth.income) / prevMonth.income) * 100) : 0;
    const expDeltaPct = prevMonth.expense > 0 ? Math.round(((decExpense - prevMonth.expense) / prevMonth.expense) * 100) : 0;

    const totalAvgIncome = userData.incomeSources.reduce((s, i) => s + Number(i.monthlyAvg || 0), 0) || 1;
    const stableAvg = userData.incomeSources
      .filter((i) => i.type === 'stable')
      .reduce((s, i) => s + Number(i.monthlyAvg || 0), 0);
    const stableSharePct = Math.round((stableAvg / totalAvgIncome) * 100);
    const variableSharePct = 100 - stableSharePct;

    const decExpenseByCat = {};
    decTx.filter((t) => t.type === 'expense').forEach((t) => {
      decExpenseByCat[t.category] = (decExpenseByCat[t.category] || 0) + Number(t.amount || 0);
    });
    const budgetOk = userData.budgets.filter((b) => (decExpenseByCat[b.category] || 0) <= b.limit).length;
    const bufferMonths = decExpense > 0 ? totalBalance / decExpense : 3;
    const healthScore = Math.max(
      20,
      Math.min(
        98,
        Math.min(35, Math.round(savingsRate * 0.78)) +
          Math.round(stableSharePct * 0.25) +
          Math.min(25, Math.round(bufferMonths * 7.5)) +
          (userData.budgets.length > 0 ? Math.round((budgetOk / userData.budgets.length) * 15) : 12)
      )
    );

    return {
      totalBalance,
      decIncome,
      decExpense,
      netFlow,
      savingsRate,
      incDeltaPct,
      expDeltaPct,
      stableSharePct,
      variableSharePct,
      bufferMonths,
      healthScore
    };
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

    // Welcome Banner
    const planBadge = document.getElementById('homePlanBadge');
    planBadge.className = `plan-chip ${isPrem ? 'plan-chip--premium' : 'plan-chip--free'}`;
    planBadge.textContent = isPrem ? '★ FINFLOW PARTNER' : 'GÓI FREE (CƠ BẢN)';
    document.getElementById('homeRoleText').textContent = currentUser.roleLabel || '';

    const hour = new Date().getHours();
    const greetPrefix = hour < 12 ? 'Chào buổi sáng' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
    document.getElementById('homeGreeting').innerHTML = `${greetPrefix}, <span class="hero-title-accent">${esc(currentUser.name)}</span>`;
    document.getElementById('homeSummaryText').innerHTML = `
      Tháng 12/2026 bạn đang có dòng tiền ròng <strong style="color:${m.netFlow >= 0 ? '#4ADE80' : '#FCA5A5'};">${m.netFlow >= 0 ? '+' : ''}${Auth.formatVND(m.netFlow)}</strong>
      (tỷ lệ tiết kiệm <strong>${m.savingsRate}%</strong>) và quỹ dự phòng đủ cho khoảng <strong>${m.bufferMonths.toFixed(1)} tháng</strong> chi tiêu.
    `;

    // 4 KPI Cards
    kpiGrid.innerHTML = `
      <article class="kpi-card kpi-card--highlight">
        <div class="kpi-label">Tổng số dư (${userData.wallets.length} ví)</div>
        <div class="kpi-value">${Auth.formatVND(m.totalBalance)}</div>
        <div class="kpi-sub kpi-sub--pos">Quỹ đệm ~${m.bufferMonths.toFixed(1)} tháng chi tiêu</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Tổng thu tháng 12</div>
        <div class="kpi-value" style="color:#7DD3FC;">${Auth.formatVND(m.decIncome)}</div>
        <div class="kpi-sub ${m.incDeltaPct >= 0 ? 'kpi-sub--pos' : 'kpi-sub--neg'}">So với tháng 11: ${m.incDeltaPct >= 0 ? '+' : ''}${m.incDeltaPct}%</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Tổng chi tháng 12</div>
        <div class="kpi-value" style="color:#C4B5FD;">${Auth.formatVND(m.decExpense)}</div>
        <div class="kpi-sub ${m.expDeltaPct <= 0 ? 'kpi-sub--pos' : 'kpi-sub--warn'}">So với tháng 11: ${m.expDeltaPct >= 0 ? '+' : ''}${m.expDeltaPct}%</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">Tiết kiệm / Dòng tiền ròng</div>
        <div class="kpi-value" style="color:${m.netFlow >= 0 ? '#4ADE80' : '#F87171'};">${m.netFlow >= 0 ? '+' : ''}${Auth.formatVND(m.netFlow)}</div>
        <div class="kpi-sub ${m.savingsRate >= 20 ? 'kpi-sub--pos' : 'kpi-sub--warn'}">Tỷ lệ tiết kiệm: ${m.savingsRate}% thu nhập</div>
      </article>
    `;

    // Recent 5 Transactions
    const recent = userData.transactions.slice(0, 5);
    recentTxBody.innerHTML = recent.length
      ? recent
          .map((t) => {
            const dotColor = t.type === 'income' ? '#22C55E' : getCategoryColor(t.category);
            return `
              <tr>
                <td>
                  <strong>${esc(t.title)}</strong>
                  ${t.recurring ? ' <span class="badge badge--recurring">Định kỳ</span>' : ''}
                  <div class="text-muted" style="font-size:0.75rem;">${esc(t.wallet)}</div>
                </td>
                <td>
                  <span style="display:inline-flex; align-items:center; gap:0.35rem; font-size:0.82rem;">
                    <i class="donut-dot" style="background:${dotColor}; margin-right:0;"></i>
                    ${esc(t.category)}
                  </span>
                </td>
                <td class="text-muted" style="font-size:0.82rem;">${t.date}</td>
                <td style="text-align:right; font-weight:700; color:${t.type === 'income' ? '#4ADE80' : '#FCA5A5'};">
                  ${t.type === 'income' ? '+' : '-'}${Auth.formatVND(t.amount)}
                </td>
              </tr>
            `;
          })
          .join('')
      : `<tr><td colspan="4" class="text-center text-muted" style="padding:1.5rem;">Chưa có giao dịch nào. Hãy bấm "+ Thêm giao dịch" để bắt đầu!</td></tr>`;

    // Plan Status Panel (Free vs Premium)
    if (isPrem) {
      const r = 42;
      const circ = 2 * Math.PI * r;
      const offset = circ - (m.healthScore / 100) * circ;
      const projects = userData.projects || [];
      const totalProfit = projects.reduce((s, p) => s + (p.contractValue - p.cost), 0);
      const overdueInvoices = (userData.invoices || []).filter((i) => i.status === 'overdue');
      const overdueAmt = overdueInvoices.reduce((s, i) => s + i.amount, 0);

      planPanel.innerHTML = `
        <div class="dash-panel home-plan-card home-plan-card--premium">
          <div class="dash-panel-head" style="margin-bottom:1rem;">
            <div>
              <span class="plan-chip plan-chip--premium" style="margin-bottom:0.4rem;">★ FINFLOW PARTNER · ĐÃ KÍCH HOẠT</span>
              <h2 class="dash-panel-title">Thống kê nâng cao đã mở khóa</h2>
            </div>
          </div>

          <!-- Mini Health Score Widget -->
          <div class="home-premium-metric">
            <div style="position:relative; width:100px; height:100px; flex-shrink:0;">
              <svg viewBox="0 0 100 100" width="100" height="100">
                <circle cx="50" cy="50" r="${r}" fill="none" stroke="rgba(148,163,184,0.16)" stroke-width="9"/>
                <circle cx="50" cy="50" r="${r}" fill="none" stroke="#38BDF8" stroke-width="9"
                  stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${offset}" transform="rotate(-90 50 50)"/>
              </svg>
              <div style="position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center;">
                <strong class="gradient-text-soft" style="font-size:1.45rem; line-height:1;">${m.healthScore}</strong>
                <span style="font-size:0.65rem; color:var(--text-muted);">/100 điểm</span>
              </div>
            </div>
            <div>
              <strong style="font-size:0.95rem;">Financial Health Score</strong>
              <p class="text-muted" style="font-size:0.8rem; line-height:1.5; margin-top:0.25rem;">
                Nguồn thu ổn định <strong>${m.stableSharePct}%</strong> · Biến động <strong>${m.variableSharePct}%</strong>.
              </p>
              <a href="dashboard.html?tab=forecast" style="font-size:0.8rem; color:var(--accent-cyan); font-weight:600; display:inline-block; margin-top:0.35rem;">
                Mở Dự báo &amp; What-if →
              </a>
            </div>
          </div>

          <!-- Freelancer Quick Widget -->
          <div class="home-freelancer-mini">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.45rem;">
              <strong style="font-size:0.88rem;">Freelancer Studio</strong>
              <a href="dashboard.html?tab=freelancer" style="font-size:0.78rem; color:var(--accent-cyan);">Chi tiết →</a>
            </div>
            <div class="home-mini-stats">
              <div>
                <span class="text-muted">Lợi nhuận dự án (${projects.length})</span>
                <strong style="color:#4ADE80;">${Auth.formatVND(totalProfit)}</strong>
              </div>
              <div>
                <span class="text-muted">Công nợ quá hạn (${overdueInvoices.length})</span>
                <strong style="color:${overdueAmt > 0 ? '#FCA5A5' : '#7DD3FC'};">${Auth.formatVND(overdueAmt)}</strong>
              </div>
            </div>
          </div>

          <a href="dashboard.html" class="btn btn-primary btn-block btn-sm" style="margin-top:1rem;">
            Mở toàn bộ Dashboard Partner ↗
          </a>
        </div>
      `;
    } else {
      const wPct = Math.min(100, Math.round((userData.wallets.length / FREE_LIMITS.wallets) * 100));
      const iPct = Math.min(100, Math.round((userData.incomeSources.length / FREE_LIMITS.incomeSources) * 100));
      const bPct = Math.min(100, Math.round((userData.budgets.length / FREE_LIMITS.budgets) * 100));

      planPanel.innerHTML = `
        <div class="dash-panel home-plan-card home-plan-card--free">
          <div class="dash-panel-head" style="margin-bottom:0.9rem;">
            <div>
              <span class="plan-chip plan-chip--free" style="margin-bottom:0.4rem;">GÓI FREE · GIỚI HẠN CƠ BẢN</span>
              <h2 class="dash-panel-title">Hạn mức tài khoản hiện tại</h2>
            </div>
          </div>

          <div class="progress-list" style="gap:0.75rem; margin-bottom:1.25rem;">
            <div>
              <div class="progress-row-head"><span>Tài khoản / Ví</span><strong>${userData.wallets.length} / ${FREE_LIMITS.wallets}</strong></div>
              <div class="progress-track"><div class="progress-fill ${wPct >= 100 ? 'progress-fill--warn' : ''}" style="width:${wPct}%"></div></div>
            </div>
            <div>
              <div class="progress-row-head"><span>Nguồn thu nhập</span><strong>${userData.incomeSources.length} / ${FREE_LIMITS.incomeSources}</strong></div>
              <div class="progress-track"><div class="progress-fill ${iPct >= 100 ? 'progress-fill--warn' : ''}" style="width:${iPct}%"></div></div>
            </div>
            <div>
              <div class="progress-row-head"><span>Ngân sách tháng</span><strong>${userData.budgets.length} / ${FREE_LIMITS.budgets}</strong></div>
              <div class="progress-track"><div class="progress-fill ${bPct >= 100 ? 'progress-fill--warn' : ''}" style="width:${bPct}%"></div></div>
            </div>
          </div>

          <div class="home-upgrade-banner">
            <div style="display:flex; align-items:center; gap:0.55rem; margin-bottom:0.45rem;">
              <img src="assets/icons/Logo1.png" alt="" style="width:24px;" />
              <strong class="gradient-text-soft" style="font-size:1rem;">Nâng cấp FinFlow Partner</strong>
            </div>
            <p class="text-muted" style="font-size:0.82rem; line-height:1.55; margin-bottom:0.85rem;">
              Mở khóa không giới hạn ví/ngân sách, <strong>Dự báo dòng tiền 30–90 ngày</strong>, <strong>What-if</strong>, <strong>Health Score</strong> và <strong>Freelancer Studio</strong> chỉ từ <strong>49.000đ/tháng</strong> (tiết kiệm 20% gói năm).
            </p>
            <a href="upgrade.html" class="btn btn-primary btn-block btn-sm">
              Nâng cấp ngay (Thanh toán QR) ★
            </a>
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
    txWallet.innerHTML = userData.wallets
      .map((w) => `<option value="${esc(w.name)}">${esc(w.name)} (${Auth.formatVND(w.balance)})</option>`)
      .join('');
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

  document.getElementById('homeAddTxBtn').addEventListener('click', openTxModal);
  document.getElementById('qaAddTxBtn').addEventListener('click', openTxModal);
  document.getElementById('closeHomeTxModal').addEventListener('click', closeTxModal);
  document.getElementById('cancelHomeTxModal').addEventListener('click', closeTxModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeTxModal();
  });
  txType.addEventListener('change', populateTxModal);
  txCategory.addEventListener('change', () => syncCustomUI(true));

  txForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const type = txType.value;
    const title = document.getElementById('homeTxTitle').value.trim();
    const amount = Number(document.getElementById('homeTxAmount').value);
    const date = document.getElementById('homeTxDate').value;
    let category = txCategory.value;
    const walletName = txWallet.value;
    const recurring = document.getElementById('homeTxRecurring').checked;
    if (!title || !amount || amount <= 0) return;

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

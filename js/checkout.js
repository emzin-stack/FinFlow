/**
 * FinFlow Multi-Step QR Checkout Wizard (upgrade.html)
 * Step 1: Select billing cycle (Monthly / Yearly -20%) & summary
 * Step 2: Select payment method (VietQR / MoMo / ZaloPay) & confirmation info
 * Step 3: Crisp vector SVG QR code, transfer details, quick copy & 15:00 countdown
 * Step 4: 2.5s verification spinner -> success receipt & activate Premium for session
 */
(function () {
  'use strict';

  const Auth = window.FinFlowAuth;
  if (!Auth) return;

  const container = document.getElementById('checkoutWizardContainer');
  const summaryBox = document.getElementById('orderSummaryBox');
  if (!container) return;

  const PLANS = {
    monthly: {
      key: 'monthly',
      name: 'FinFlow Partner — Gói Tháng',
      shortLabel: 'Theo tháng',
      cycleLabel: '1 tháng (tự gia hạn mô phỏng)',
      originalAmount: 49000,
      amount: 49000,
      discount: 0,
      perMonthText: '49.000đ / tháng'
    },
    yearly: {
      key: 'yearly',
      name: 'FinFlow Partner — Gói Năm',
      shortLabel: 'Theo năm',
      cycleLabel: '12 tháng (tiết kiệm 20%)',
      originalAmount: 588000,
      amount: 470000,
      discount: 118000,
      perMonthText: '39.167đ / tháng'
    }
  };

  const METHODS = {
    vietqr: {
      key: 'vietqr',
      label: 'Chuyển khoản ngân hàng (VietQR)',
      shortLabel: 'VietQR 24/7',
      provider: 'MB Bank (Ngân hàng Quân đội)',
      accountLabel: 'Số tài khoản',
      accountNo: '0336868999',
      accountName: 'FINFLOW VIET NAM',
      accent: '#2563EB',
      note: 'Mở ứng dụng ngân hàng bất kỳ, chọn Quét QR để điền tự động số tiền và nội dung.'
    },
    momo: {
      key: 'momo',
      label: 'Ví điện tử MoMo',
      shortLabel: 'Ví MoMo',
      provider: 'MoMo Business',
      accountLabel: 'Số ví MoMo',
      accountNo: '0336868999',
      accountName: 'TRAN THANH TUNG - FINFLOW',
      accent: '#C026D3',
      note: 'Mở ứng dụng MoMo → chọn Quét mã hoặc chuyển tiền tới số ví bên cạnh.'
    },
    zalopay: {
      key: 'zalopay',
      label: 'Ví điện tử ZaloPay',
      shortLabel: 'Ví ZaloPay',
      provider: 'ZaloPay Merchant',
      accountLabel: 'Số ví ZaloPay',
      accountNo: '0336868999',
      accountName: 'FINFLOW PARTNER',
      accent: '#0284C7',
      note: 'Mở ứng dụng ZaloPay → chọn Quét mã QR, kiểm tra số tiền và xác nhận.'
    }
  };

  const TOTAL_COUNTDOWN_SEC = 15 * 60;

  let currentUser = Auth.getCurrentUser();
  let state = {
    step: 1, // 1 | 2 | 3 | 4
    phase: 'verifying', // 'verifying' | 'success'
    cycle: 'yearly',
    method: 'vietqr',
    payerName: currentUser ? currentUser.name : '',
    payerEmail: currentUser ? currentUser.email : '',
    payerPhone: '',
    agreed: true,
    orderCode: '',
    secondsLeft: TOTAL_COUNTDOWN_SEC,
    expired: false,
    activatedAtStr: ''
  };

  let timerId = null;
  let verifyTimers = [];

  function stopTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function clearVerifyTimers() {
    verifyTimers.forEach((id) => clearTimeout(id));
    verifyTimers = [];
  }

  function generateOrderCode() {
    const rnd = Math.floor(10000000 + Math.random() * 89999999);
    return 'FFP' + String(rnd);
  }

  function formatMMSS(sec) {
    const s = Math.max(0, sec);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * Build a crisp deterministic 25x25 vector QR SVG (illustrative payment QR).
   */
  function buildQRCodeSVG(seedText, accentColor) {
    const size = 25;
    const grid = Array.from({ length: size }, () => Array(size).fill(false));
    const reserved = Array.from({ length: size }, () => Array(size).fill(false));

    function drawFinder(r0, c0) {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr;
          const c = c0 + dc;
          if (r < 0 || c < 0 || r >= size || c >= size) continue;
          reserved[r][c] = true;
          const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const inInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          grid[r][c] = inOuter && (onBorder || inInner);
        }
      }
    }

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Alignment pattern at (18, 18)
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const r = 18 + dr;
        const c = 18 + dc;
        reserved[r][c] = true;
        grid[r][c] = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      reserved[6][i] = true;
      reserved[i][6] = true;
      grid[6][i] = i % 2 === 0;
      grid[i][6] = i % 2 === 0;
    }

    // Reserve clean center space for brand mark
    for (let r = 10; r <= 14; r++) {
      for (let c = 10; c <= 14; c++) {
        reserved[r][c] = true;
        grid[r][c] = false;
      }
    }

    // Deterministic pseudo-random fill from seed
    let h = 2166136261;
    for (let i = 0; i < seedText.length; i++) {
      h ^= seedText.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (reserved[r][c]) continue;
        h ^= (r * 31 + c * 17) ^ 0x9e3779b9;
        h = Math.imul(h, 2246822507);
        grid[r][c] = ((h >>> 0) % 100) < 51;
      }
    }

    const rects = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!grid[r][c]) continue;
        const isFinderEye =
          (r >= 2 && r <= 4 && c >= 2 && c <= 4) ||
          (r >= 2 && r <= 4 && c >= size - 5 && c <= size - 3) ||
          (r >= size - 5 && r <= size - 3 && c >= 2 && c <= 4);
        rects.push(
          `<rect x="${c + 1}" y="${r + 1}" width="0.96" height="0.96" rx="0.2" fill="${isFinderEye ? accentColor : '#070B1A'}"/>`
        );
      }
    }

    return `
      <svg viewBox="0 0 ${size + 2} ${size + 2}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Mã QR thanh toán FinFlow Partner">
        <rect width="${size + 2}" height="${size + 2}" fill="#FFFFFF"/>
        ${rects.join('')}
        <rect x="10.7" y="10.7" width="5.6" height="5.6" rx="1.1" fill="#FFFFFF" stroke="${accentColor}" stroke-width="0.45"/>
        <text x="13.5" y="14.3" text-anchor="middle" font-family="Inter, sans-serif" font-size="2.35" font-weight="800" fill="${accentColor}">FF</text>
      </svg>
    `;
  }

  function copyText(text, btn) {
    const done = () => {
      const old = btn.textContent;
      btn.textContent = '✓ Đã chép';
      btn.classList.add('is-copied');
      setTimeout(() => {
        btn.textContent = old;
        btn.classList.remove('is-copied');
      }, 2000);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, cb) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (_) {}
    ta.remove();
    cb();
  }

  function renderOrderSummary() {
    if (!summaryBox) return;
    const plan = PLANS[state.cycle];
    const method = METHODS[state.method];
    summaryBox.innerHTML = `
      <div style="display:flex; align-items:center; gap:0.7rem; margin-bottom:1.1rem;">
        <img src="assets/icons/Logo1.png" alt="Logo FinFlow" style="width:36px;" />
        <div>
          <h3 style="font-size:1.05rem; font-weight:700;" class="gradient-text-soft">Tóm tắt đơn hàng</h3>
          <p class="text-muted" style="font-size:0.78rem;">FinFlow Partner — Kích hoạt tức thì</p>
        </div>
      </div>

      <div class="summary-row">
        <span class="text-muted">Gói dịch vụ</span>
        <strong>${plan.shortLabel}</strong>
      </div>
      <div class="summary-row">
        <span class="text-muted">Thời hạn</span>
        <span>${plan.cycleLabel}</span>
      </div>
      <div class="summary-row">
        <span class="text-muted">Giá gốc</span>
        <span>${Auth.formatVND(plan.originalAmount)}</span>
      </div>
      ${
        plan.discount > 0
          ? `<div class="summary-row"><span class="text-muted">Ưu đãi gói năm (-20%)</span><strong style="color:var(--ink-green);">-${Auth.formatVND(plan.discount)}</strong></div>`
          : ''
      }
      <div class="summary-row">
        <span class="text-muted">Phương thức</span>
        <span>${method.shortLabel}</span>
      </div>

      <div class="summary-total">
        <span style="font-weight:600;">Tổng thanh toán</span>
        <strong style="font-size:1.5rem; color:var(--ink-cyan);">${Auth.formatVND(plan.amount)}</strong>
      </div>

      <ul class="pricing-list" style="padding:0; gap:0.72rem; margin-bottom:0; font-size:0.84rem;">
        <li><svg class="pricing-check" viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="8.5" stroke="currentColor" stroke-width="1.5"/><path d="M6.5 10.2L8.8 12.5L13.5 7.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Không giới hạn ví, nguồn thu &amp; ngân sách</span></li>
        <li><svg class="pricing-check" viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="8.5" stroke="currentColor" stroke-width="1.5"/><path d="M6.5 10.2L8.8 12.5L13.5 7.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Dự báo dòng tiền 30/60/90 ngày &amp; What-if</span></li>
        <li><svg class="pricing-check" viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="8.5" stroke="currentColor" stroke-width="1.5"/><path d="M6.5 10.2L8.8 12.5L13.5 7.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Financial Health Score &amp; Income Stability</span></li>
        <li><svg class="pricing-check" viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="8.5" stroke="currentColor" stroke-width="1.5"/><path d="M6.5 10.2L8.8 12.5L13.5 7.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Freelancer Studio &amp; xuất CSV/PDF</span></li>
      </ul>
    `;
  }

  function renderStepperHTML() {
    const labels = ['Chọn chu kỳ', 'Thanh toán', 'Quét mã QR', 'Xác nhận'];
    return `
      <div class="checkout-stepper" aria-label="Tiến trình nâng cấp gói">
        ${labels
          .map((lbl, idx) => {
            const n = idx + 1;
            const cls =
              state.step > n || (state.step === 4 && state.phase === 'success')
                ? 'is-done'
                : state.step === n
                ? 'is-active'
                : '';
            const symbol = cls === 'is-done' ? '✓' : String(n);
            return `
              <div class="step-node ${cls}">
                <span class="step-circle">${symbol}</span>
                <span>${lbl}</span>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  }

  function startCountdown() {
    stopTimer();
    timerId = setInterval(() => {
      if (state.step !== 3) {
        stopTimer();
        return;
      }
      state.secondsLeft = Math.max(0, state.secondsLeft - 1);
      const pill = document.getElementById('qrCountdownText');
      const bar = document.getElementById('qrCountdownBar');
      if (pill) pill.textContent = formatMMSS(state.secondsLeft);
      if (bar) bar.style.width = `${(state.secondsLeft / TOTAL_COUNTDOWN_SEC) * 100}%`;
      if (state.secondsLeft === 0) {
        stopTimer();
        state.expired = true;
        renderWizard();
      }
    }, 1000);
  }

  function refreshHeaderPill() {
    const area = document.getElementById('headerAuthArea');
    const user = Auth.getCurrentUser();
    if (!area || !user) return;
    const initials = (user.name || 'FF')
      .split(' ')
      .filter(Boolean)
      .slice(-2)
      .map((w) => w[0].toUpperCase())
      .join('');
    const isPrem = user.plan === 'premium';
    area.innerHTML = `
      <a href="dashboard.html" class="header-user-pill" title="Mở Dashboard FinFlow">
        <span class="header-user-avatar">${initials}</span>
        <span>${esc(user.name)}</span>
        <span class="plan-chip ${isPrem ? 'plan-chip--premium' : 'plan-chip--free'}">
          ${isPrem ? '★ Premium' : 'Free'}
        </span>
      </a>
      <button type="button" class="header-logout-btn" id="headerLogoutBtn">Đăng xuất</button>
    `;
    const logoutBtn = document.getElementById('headerLogoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        Auth.logout();
        window.location.href = 'index.html';
      });
    }
  }

  function renderWizard() {
    currentUser = Auth.getCurrentUser();
    renderOrderSummary();

    // Case 1: Not logged in
    if (!currentUser) {
      container.innerHTML = `
        <div class="checkout-card text-center" style="padding:3rem 2rem;">
          <img src="assets/icons/Logo1.png" alt="Logo FinFlow" style="width:52px; margin:0 auto 1.1rem;" />
          <h2 class="checkout-step-title">Đăng nhập để nâng cấp FinFlow Partner</h2>
          <p class="checkout-step-sub" style="max-width:460px; margin:0 auto 1.6rem;">
            Bạn cần đăng nhập tài khoản FinFlow trước khi thực hiện quy trình nâng cấp 4 bước và quét mã QR thanh toán.
          </p>
          <a href="login.html" class="btn btn-primary btn-lg">Đăng nhập ngay ↗</a>
        </div>
      `;
      return;
    }

    // Case 2: Already active Premium (not in step 4 success flow)
    if (currentUser.plan === 'premium' && !(state.step === 4 && state.phase === 'success')) {
      const cycleName = currentUser.billingCycle === 'yearly' ? 'Gói Năm (470.000đ/năm)' : 'Gói Tháng (49.000đ/tháng)';
      container.innerHTML = `
        <div class="checkout-card">
          <div class="success-badge">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4L19 7"/></svg>
          </div>
          <div class="text-center">
            <span class="plan-chip plan-chip--premium" style="margin-bottom:0.75rem;">★ ĐANG HOẠT ĐỘNG</span>
            <h2 class="checkout-step-title">Tài khoản đã kích hoạt FinFlow Partner</h2>
            <p class="checkout-step-sub">
              Xin chào <strong>${esc(currentUser.name)}</strong> (${esc(currentUser.email)}). Toàn bộ 20 tính năng phân tích, dự báo dòng tiền và Freelancer Studio đã sẵn sàng.
            </p>
          </div>

          <div class="receipt-box">
            <div class="receipt-line"><span class="text-muted">Trạng thái</span><strong style="color:var(--ink-green);">Đã kích hoạt</strong></div>
            <div class="receipt-line"><span class="text-muted">Chu kỳ gói</span><strong>${cycleName}</strong></div>
            ${currentUser.activatedAt ? `<div class="receipt-line"><span class="text-muted">Ngày kích hoạt</span><span>${esc(currentUser.activatedAt)}</span></div>` : ''}
            ${currentUser.paymentMethod ? `<div class="receipt-line"><span class="text-muted">Phương thức</span><span>${esc(currentUser.paymentMethod)}</span></div>` : ''}
            ${currentUser.orderCode ? `<div class="receipt-line"><span class="text-muted">Mã đơn hàng</span><code>${esc(currentUser.orderCode)}</code></div>` : ''}
          </div>

          <div style="display:flex; gap:0.75rem; justify-content:center; flex-wrap:wrap;">
            <a href="home.html" class="btn btn-outline">Về Trang chủ cá nhân</a>
            <a href="dashboard.html" class="btn btn-primary btn-lg">Vào Dashboard FinFlow Partner ↗</a>
          </div>
        </div>
      `;
      return;
    }

    // Case 3: Active 4-step Checkout Wizard
    const plan = PLANS[state.cycle];
    const method = METHODS[state.method];
    let stepHTML = '';

    if (state.step === 1) {
      stepHTML = `
        <h2 class="checkout-step-title">Bước 1: Chọn chu kỳ gói FinFlow Partner</h2>
        <p class="checkout-step-sub">Tài khoản hiện tại: <strong>${esc(currentUser.name)}</strong> (<span class="badge badge--variable" style="font-size:0.72rem;">Gói Free — Chưa kích hoạt</span>). Chọn chu kỳ thanh toán phù hợp:</p>

        <div class="cycle-grid">
          <button type="button" class="cycle-card ${state.cycle === 'monthly' ? 'is-selected' : ''}" data-cycle="monthly">
            <strong style="font-size:1rem;">Gói Tháng</strong>
            <div class="cycle-price">49.000đ</div>
            <span class="cycle-meta">/ tháng · Linh hoạt từng tháng</span>
          </button>

          <button type="button" class="cycle-card ${state.cycle === 'yearly' ? 'is-selected' : ''}" data-cycle="yearly">
            <span class="cycle-badge">Tiết kiệm 20%</span>
            <strong style="font-size:1rem;">Gói Năm</strong>
            <div class="cycle-price">470.000đ</div>
            <span class="cycle-meta">/ năm (~39.167đ/tháng · Tiết kiệm 118.000đ)</span>
          </button>
        </div>

        <div style="padding:1rem 1.15rem; border-radius:14px; background:rgba(14,165,233,0.1); border:1px solid rgba(14,165,233,0.28); font-size:0.85rem; color:var(--ink-body); line-height:1.6;">
          Toàn bộ dữ liệu thu chi, ví, ngân sách và mục tiêu bạn đã nhập ở gói <strong>Free</strong> sẽ được giữ nguyên 100% sau khi nâng cấp.
        </div>

        <div class="checkout-actions" style="justify-content:flex-end;">
          <button type="button" class="btn btn-primary btn-lg" id="toStep2Btn">Tiếp tục chọn phương thức →</button>
        </div>
      `;
    } else if (state.step === 2) {
      stepHTML = `
        <h2 class="checkout-step-title">Bước 2: Phương thức &amp; thông tin xác nhận</h2>
        <p class="checkout-step-sub">Chọn cổng thanh toán tiện lợi nhất và kiểm tra thông tin nhận biên lai.</p>

        <p class="form-label">Chọn phương thức thanh toán</p>
        <div class="pay-method-grid">
          <button type="button" class="pay-method-card ${state.method === 'vietqr' ? 'is-selected' : ''}" data-method="vietqr">
            <span class="pay-method-icon" style="background:rgba(37,99,235,0.22); color:#60A5FA;">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M3 10l9-6 9 6"/><path d="M5 10v8M9 10v8M15 10v8M19 10v8M3 19h18"/></svg>
            </span>
            <span>VietQR<br /><span style="font-size:0.72rem; font-weight:400; color:var(--text-muted);">Chuyển khoản 24/7</span></span>
          </button>

          <button type="button" class="pay-method-card ${state.method === 'momo' ? 'is-selected' : ''}" data-method="momo">
            <span class="pay-method-icon" style="background:rgba(192,38,211,0.22); color:#E879F9;">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="6" width="18" height="12" rx="3"/><circle cx="12" cy="12" r="2.5"/></svg>
            </span>
            <span>Ví MoMo<br /><span style="font-size:0.72rem; font-weight:400; color:var(--text-muted);">Quét mã tức thì</span></span>
          </button>

          <button type="button" class="pay-method-card ${state.method === 'zalopay' ? 'is-selected' : ''}" data-method="zalopay">
            <span class="pay-method-icon" style="background:rgba(2,132,199,0.24); color:#38BDF8;">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 3l8 4v6c0 5-3.5 7.5-8 8-4.5-.5-8-3-8-8V7l8-4z"/><path d="M9 12l2 2 4-4"/></svg>
            </span>
            <span>ZaloPay<br /><span style="font-size:0.72rem; font-weight:400; color:var(--text-muted);">Miễn phí giao dịch</span></span>
          </button>
        </div>

        <form id="step2Form" novalidate>
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:0.9rem;">
            <div class="form-group">
              <label class="form-label" for="coName">Họ và tên người thanh toán</label>
              <input type="text" id="coName" class="form-input-dark" value="${esc(state.payerName)}" placeholder="Nguyễn Văn A" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="coPhone">Số điện thoại (tùy chọn)</label>
              <input type="tel" id="coPhone" class="form-input-dark" value="${esc(state.payerPhone)}" placeholder="09xx xxx xxx" />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="coEmail">Email nhận xác nhận &amp; biên lai</label>
            <input type="email" id="coEmail" class="form-input-dark" value="${esc(state.payerEmail)}" placeholder="email@example.com" required />
          </div>

          <label class="checkout-checkbox">
            <input type="checkbox" id="coAgree" ${state.agreed ? 'checked' : ''} />
            <span>Tôi đã kiểm tra gói <strong>${plan.shortLabel} (${Auth.formatVND(plan.amount)})</strong> và đồng ý với <a href="policy.html#terms" target="_blank" style="color:var(--accent-cyan); text-decoration:underline;">Điều khoản sử dụng</a> của FinFlow.</span>
          </label>

          <div class="checkout-error" id="step2Error"></div>

          <div class="checkout-actions">
            <button type="button" class="btn btn-outline" id="backToStep1Btn">← Quay lại</button>
            <button type="submit" class="btn btn-primary btn-lg">Tạo mã QR thanh toán →</button>
          </div>
        </form>
      `;
    } else if (state.step === 3) {
      const qrSeed = `${state.orderCode}|${method.key}|${plan.amount}|${method.accountNo}`;
      const pct = Math.max(0, (state.secondsLeft / TOTAL_COUNTDOWN_SEC) * 100);
      stepHTML = `
        <h2 class="checkout-step-title">Bước 3: Quét mã QR thanh toán</h2>
        <p class="checkout-step-sub">${method.note}</p>

        <div class="qr-stage">
          <div class="qr-column">
            <div class="qr-box">
              ${buildQRCodeSVG(qrSeed, method.accent)}
              ${!state.expired ? '<div class="qr-scan-line"></div>' : ''}
              ${
                state.expired
                  ? `<div class="qr-expired-overlay">
                      <strong style="color:var(--ink-rose); font-size:0.9rem;">Mã QR đã hết hạn</strong>
                      <p class="text-muted" style="font-size:0.76rem;">Vui lòng tạo mã mới để tiếp tục thanh toán an toàn.</p>
                      <button type="button" class="btn btn-primary btn-sm" id="regenQrBtn">Tạo mã QR mới</button>
                    </div>`
                  : ''
              }
            </div>

            <div class="countdown-pill ${state.expired ? 'is-expired' : ''}">
              <span>⏱</span>
              <span>${state.expired ? 'Hết thời gian' : 'Hết hạn sau:'}</span>
              <span id="qrCountdownText">${formatMMSS(state.secondsLeft)}</span>
            </div>
            <div class="countdown-bar">
              <div class="countdown-bar-fill" id="qrCountdownBar" style="width:${pct}%;"></div>
            </div>
          </div>

          <div class="copy-rows">
            <div class="copy-row">
              <div>
                <span class="copy-row-label">Ngân hàng / Ví nhận</span>
                <span class="copy-row-val">${esc(method.provider)}</span>
              </div>
            </div>

            <div class="copy-row">
              <div>
                <span class="copy-row-label">${esc(method.accountLabel)}</span>
                <span class="copy-row-val" style="font-family:ui-monospace, Menlo, monospace;">${esc(method.accountNo)}</span>
              </div>
              <button type="button" class="copy-btn" data-copy="${esc(method.accountNo)}">Sao chép</button>
            </div>

            <div class="copy-row">
              <div>
                <span class="copy-row-label">Chủ tài khoản</span>
                <span class="copy-row-val">${esc(method.accountName)}</span>
              </div>
            </div>

            <div class="copy-row">
              <div>
                <span class="copy-row-label">Số tiền chính xác</span>
                <span class="copy-row-val" style="color:var(--ink-cyan);">${Auth.formatVND(plan.amount)}</span>
              </div>
              <button type="button" class="copy-btn" data-copy="${plan.amount}">Sao chép</button>
            </div>

            <div class="copy-row" style="border-color:rgba(56,189,248,0.4);">
              <div>
                <span class="copy-row-label">Nội dung chuyển khoản (bắt buộc)</span>
                <span class="copy-row-val" style="color:var(--ink-amber); font-family:ui-monospace, Menlo, monospace;">${esc(state.orderCode)}</span>
              </div>
              <button type="button" class="copy-btn" data-copy="${esc(state.orderCode)}">Sao chép</button>
            </div>
          </div>
        </div>

        <p class="text-muted" style="font-size:0.78rem; margin-top:1.15rem;">
          <em>Lưu ý: Đây là mã QR minh họa cho giao diện FinFlow. Sau khi kiểm tra thông tin, hãy bấm nút <strong>"Tôi đã thanh toán"</strong> để hệ thống mô phỏng bước xác minh giao dịch.</em>
        </p>

        <div class="checkout-actions">
          <button type="button" class="btn btn-outline" id="backToStep2Btn">← Đổi phương thức</button>
          <button type="button" class="btn btn-primary btn-lg" id="confirmPaidBtn" ${state.expired ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : ''}>
            Tôi đã thanh toán ✓
          </button>
        </div>
      `;
    } else if (state.step === 4 && state.phase === 'verifying') {
      stepHTML = `
        <div class="verify-stage">
          <div class="verify-spinner" aria-hidden="true"></div>
          <h2 class="checkout-step-title">Đang xác minh giao dịch...</h2>
          <p id="verifyStatusText" style="color:var(--ink-cyan); font-weight:600; font-size:0.95rem; margin-bottom:0.55rem;">
            Đang kết nối cổng thanh toán ${esc(method.shortLabel)}...
          </p>
          <p class="text-muted" style="font-size:0.84rem;">
            Mã đơn hàng: <code>${esc(state.orderCode)}</code> · Vui lòng không đóng trình duyệt trong giây lát.
          </p>
        </div>
      `;
    } else if (state.step === 4 && state.phase === 'success') {
      const isFreeDemo = currentUser.email === Auth.FREE_DEMO_EMAIL;
      stepHTML = `
        <div class="success-stage">
          <div class="success-badge">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4L19 7"/></svg>
          </div>
          <span class="plan-chip plan-chip--premium" style="margin-bottom:0.65rem;">★ KÍCH HOẠT THÀNH CÔNG</span>
          <h2 class="checkout-step-title">Chào mừng bạn đến với FinFlow Partner!</h2>
          <p class="checkout-step-sub" style="max-width:480px; margin:0 auto;">
            Thanh toán đã được xác nhận. Toàn bộ quyền lợi Premium đã được mở khóa cho <strong>phiên đăng nhập hiện tại</strong>.
          </p>

          <div class="receipt-box">
            <div class="receipt-line"><span class="text-muted">Mã giao dịch</span><code>${esc(state.orderCode)}</code></div>
            <div class="receipt-line"><span class="text-muted">Gói dịch vụ</span><strong>${plan.name}</strong></div>
            <div class="receipt-line"><span class="text-muted">Phương thức</span><span>${esc(method.label)}</span></div>
            <div class="receipt-line"><span class="text-muted">Số tiền</span><strong style="color:var(--ink-cyan);">${Auth.formatVND(plan.amount)}</strong></div>
            <div class="receipt-line"><span class="text-muted">Thời gian kích hoạt</span><span>${esc(state.activatedAtStr)}</span></div>
            <div class="receipt-line"><span class="text-muted">Biên lai gửi tới</span><span>${esc(state.payerEmail)}</span></div>
          </div>

          ${
            isFreeDemo
              ? `<p class="text-muted" style="font-size:0.79rem; max-width:460px; margin:0 auto 1.35rem; padding:0.7rem 0.9rem; border-radius:10px; background:rgba(245,158,11,0.12); border:1px solid rgba(245,158,11,0.3); color:var(--ink-amber);">
                  Lưu ý minh họa: Bạn đang test nâng cấp trên tài khoản mẫu Free. Khi bấm <strong>Đăng xuất</strong>, tài khoản này sẽ tự động reset về trạng thái Free ban đầu.
                </p>`
              : ''
          }

          <div style="display:flex; gap:0.75rem; justify-content:center; flex-wrap:wrap;">
            <a href="home.html" class="btn btn-outline">Về Trang chủ cá nhân</a>
            <a href="dashboard.html" class="btn btn-primary btn-lg">Vào Dashboard FinFlow Partner ↗</a>
          </div>
        </div>
      `;
    }

    container.innerHTML = `<div class="checkout-card">${renderStepperHTML()}${stepHTML}</div>`;
    bindWizardEvents();
  }

  function bindWizardEvents() {
    // Step 1
    container.querySelectorAll('[data-cycle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.cycle = btn.dataset.cycle;
        renderWizard();
      });
    });
    const toStep2Btn = document.getElementById('toStep2Btn');
    if (toStep2Btn) {
      toStep2Btn.addEventListener('click', () => {
        state.step = 2;
        renderWizard();
      });
    }

    // Step 2
    container.querySelectorAll('[data-method]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.method = btn.dataset.method;
        renderWizard();
      });
    });
    const back1 = document.getElementById('backToStep1Btn');
    if (back1) {
      back1.addEventListener('click', () => {
        state.step = 1;
        renderWizard();
      });
    }
    const step2Form = document.getElementById('step2Form');
    if (step2Form) {
      step2Form.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('coName').value.trim();
        const phone = document.getElementById('coPhone').value.trim();
        const email = document.getElementById('coEmail').value.trim();
        const agreed = document.getElementById('coAgree').checked;
        const errBox = document.getElementById('step2Error');

        state.payerName = name;
        state.payerPhone = phone;
        state.payerEmail = email;
        state.agreed = agreed;

        if (name.length < 2) {
          errBox.textContent = 'Vui lòng nhập họ và tên người thanh toán (ít nhất 2 ký tự).';
          errBox.classList.add('is-visible');
          return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          errBox.textContent = 'Vui lòng nhập địa chỉ email hợp lệ để nhận biên lai.';
          errBox.classList.add('is-visible');
          return;
        }
        if (phone && !/^\d{9,11}$/.test(phone.replace(/\s+/g, ''))) {
          errBox.textContent = 'Số điện thoại chưa hợp lệ (9–11 chữ số).';
          errBox.classList.add('is-visible');
          return;
        }
        if (!agreed) {
          errBox.textContent = 'Vui lòng đồng ý với Điều khoản sử dụng trước khi tạo mã QR.';
          errBox.classList.add('is-visible');
          return;
        }

        state.orderCode = generateOrderCode();
        state.secondsLeft = TOTAL_COUNTDOWN_SEC;
        state.expired = false;
        state.step = 3;
        renderWizard();
        startCountdown();
      });
    }

    // Step 3
    container.querySelectorAll('[data-copy]').forEach((btn) => {
      btn.addEventListener('click', () => copyText(btn.dataset.copy, btn));
    });
    const back2 = document.getElementById('backToStep2Btn');
    if (back2) {
      back2.addEventListener('click', () => {
        stopTimer();
        state.step = 2;
        renderWizard();
      });
    }
    const regenBtn = document.getElementById('regenQrBtn');
    if (regenBtn) {
      regenBtn.addEventListener('click', () => {
        state.orderCode = generateOrderCode();
        state.secondsLeft = TOTAL_COUNTDOWN_SEC;
        state.expired = false;
        renderWizard();
        startCountdown();
      });
    }
    const confirmPaidBtn = document.getElementById('confirmPaidBtn');
    if (confirmPaidBtn) {
      confirmPaidBtn.addEventListener('click', () => {
        if (state.expired) return;
        stopTimer();
        clearVerifyTimers();
        state.step = 4;
        state.phase = 'verifying';
        renderWizard();

        verifyTimers.push(
          setTimeout(() => {
            const el = document.getElementById('verifyStatusText');
            if (el) el.textContent = `Đang đối soát nội dung chuyển khoản "${state.orderCode}"...`;
          }, 850)
        );
        verifyTimers.push(
          setTimeout(() => {
            const el = document.getElementById('verifyStatusText');
            if (el) el.textContent = 'Đang kích hoạt quyền lợi FinFlow Partner...';
          }, 1700)
        );
        verifyTimers.push(
          setTimeout(() => {
            state.activatedAtStr = new Date().toLocaleString('vi-VN');
            Auth.setPlan(currentUser.email, 'premium', {
              billingCycle: state.cycle,
              paymentMethod: METHODS[state.method].label,
              orderCode: state.orderCode
            });
            state.phase = 'success';
            refreshHeaderPill();
            renderWizard();
          }, 2500)
        );
      });
    }
  }

  window.addEventListener('beforeunload', () => {
    stopTimer();
    clearVerifyTimers();
  });

  renderWizard();
})();

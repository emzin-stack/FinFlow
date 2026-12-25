/**
 * FinFlow Public Pages Interactions (Minimal JS)
 * Handles: Mobile navigation toggle, header scroll state, active user pill,
 * FAQ accordion + live search + toggle-all, and Contact form validation + ticket history.
 */
(function () {
  'use strict';

  const SESSION_KEY = 'finflow_current_user';
  const USERS_KEY = 'finflow_users_v1';
  const TICKETS_KEY = 'finflow_support_tickets_v1';
  const CUSTOM_CATS_PREFIX = 'finflow_custom_cats_v1_';

  // 1. Header scroll visual feedback
  const header = document.getElementById('siteHeader');
  if (header) {
    const onScroll = () => {
      header.classList.toggle('scrolled', window.scrollY > 24);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // 2. Mobile menu toggle
  const mobileToggle = document.getElementById('mobileToggle');
  const navWrap = document.getElementById('navWrap');
  if (mobileToggle && navWrap) {
    mobileToggle.addEventListener('click', () => {
      const isOpen = navWrap.classList.toggle('is-open');
      mobileToggle.setAttribute('aria-expanded', String(isOpen));
    });

    navWrap.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        navWrap.classList.remove('is-open');
        mobileToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // 3. Universal Auth-Aware Logo, Navbar, Redirect & Logout
  function getActiveUser() {
    if (window.FinFlowAuth && typeof window.FinFlowAuth.getCurrentUser === 'function') {
      return window.FinFlowAuth.getCurrentUser();
    }
    try {
      const email = localStorage.getItem(SESSION_KEY);
      const users = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
      return email ? users.find((u) => u.email === email) || null : null;
    } catch (_) {
      return null;
    }
  }

  function performLogout() {
    if (window.FinFlowAuth && typeof window.FinFlowAuth.logout === 'function') {
      window.FinFlowAuth.logout();
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
    window.location.href = 'index.html';
  }

  const currentPath = (window.location.pathname || '').split('/').pop().toLowerCase() || 'index.html';
  const activeUser = getActiveUser();

  // If already logged in and visiting the public marketing landing page, go straight to personal home
  if (activeUser && (currentPath === 'index.html' || currentPath === '')) {
    window.location.replace('home.html');
    return;
  }

  // Dynamically point all brand logos (header & footer) based on login state
  document.querySelectorAll('a.brand-logo').forEach((logoLink) => {
    logoLink.setAttribute('href', activeUser ? 'home.html' : 'index.html');
    logoLink.setAttribute('aria-label', activeUser ? 'FinFlow Trang chủ cá nhân' : 'FinFlow Trang chủ');
  });

  if (activeUser) {
    // Update footer "Trang chủ" links to personal home when logged in
    document.querySelectorAll('.site-footer a[href="index.html"]').forEach((a) => {
      a.setAttribute('href', 'home.html');
    });

    // Sync top navbar links to Logged-in App Navigation across all pages
    const navLinksEl = document.querySelector('.site-header .nav-links');
    if (navLinksEl) {
      const appNav = [
        { href: 'home.html', label: 'Tổng quan', match: currentPath === 'home.html' },
        { href: 'dashboard.html?tab=transactions', label: 'Giao dịch', match: false },
        { href: 'dashboard.html?tab=overview', label: 'Báo cáo', match: false },
        { href: 'upgrade.html', label: 'Gói dịch vụ', match: currentPath === 'upgrade.html' },
        { href: 'contact.html', label: 'Hỗ trợ', match: currentPath === 'contact.html' }
      ];
      navLinksEl.innerHTML = appNav
        .map(
          (item) =>
            `<li><a href="${item.href}" class="nav-link${item.match ? ' active' : ''}">${item.label}</a></li>`
        )
        .join('');
    }

    const headerAuthArea = document.getElementById('headerAuthArea');
    if (headerAuthArea) {
      const initials = (activeUser.name || 'FF')
        .split(' ')
        .filter(Boolean)
        .slice(-2)
        .map((w) => w[0].toUpperCase())
        .join('');
      const isPremium = activeUser.plan === 'premium';
      headerAuthArea.innerHTML = `
        <a href="dashboard.html" class="header-user-pill" title="Mở Dashboard FinFlow">
          <span class="header-user-avatar">${initials}</span>
          <span>${activeUser.name}</span>
          <span class="plan-chip ${isPremium ? 'plan-chip--premium' : 'plan-chip--free'}">
            ${isPremium ? '★ Premium' : 'Free'}
          </span>
        </a>
        <button type="button" class="header-logout-btn" id="headerLogoutBtn">Đăng xuất</button>
      `;
      const logoutBtn = document.getElementById('headerLogoutBtn');
      if (logoutBtn) logoutBtn.addEventListener('click', performLogout);
    }
  }

  // 4. FAQ Accordion + Search + Collapse/Expand All (contact.html)
  const faqItems = Array.from(document.querySelectorAll('.faq-item'));
  const faqSearch = document.getElementById('faqSearch');
  const faqToggleAll = document.getElementById('faqToggleAll');
  const faqEmpty = document.getElementById('faqEmpty');

  if (faqItems.length > 0) {
    const syncToggleBtn = () => {
      if (!faqToggleAll) return;
      const visible = faqItems.filter((i) => i.style.display !== 'none');
      const allOpen = visible.length > 0 && visible.every((i) => i.classList.contains('is-open'));
      faqToggleAll.textContent = allOpen ? 'Thu gọn tất cả' : 'Mở rộng tất cả';
    };

    faqItems.forEach((item) => {
      const btn = item.querySelector('.faq-question');
      if (!btn) return;
      btn.addEventListener('click', () => {
        const open = item.classList.toggle('is-open');
        btn.setAttribute('aria-expanded', String(open));
        syncToggleBtn();
      });
    });

    if (faqToggleAll) {
      faqToggleAll.addEventListener('click', () => {
        const visible = faqItems.filter((i) => i.style.display !== 'none');
        const allOpen = visible.length > 0 && visible.every((i) => i.classList.contains('is-open'));
        visible.forEach((item) => {
          item.classList.toggle('is-open', !allOpen);
          const btn = item.querySelector('.faq-question');
          if (btn) btn.setAttribute('aria-expanded', String(!allOpen));
        });
        syncToggleBtn();
      });
    }

    if (faqSearch) {
      faqSearch.addEventListener('input', () => {
        const q = faqSearch.value.trim().toLowerCase();
        let shown = 0;
        faqItems.forEach((item) => {
          const text = item.textContent.toLowerCase();
          const match = !q || text.includes(q);
          item.style.display = match ? '' : 'none';
          if (match) {
            shown++;
            if (q) {
              item.classList.add('is-open');
              const btn = item.querySelector('.faq-question');
              if (btn) btn.setAttribute('aria-expanded', 'true');
            }
          }
        });
        if (faqEmpty) faqEmpty.style.display = shown === 0 ? 'block' : 'none';
        syncToggleBtn();
      });
    }

    syncToggleBtn();
  }

  // 5. Contact Form Topic Selection, Validation & Ticket History (contact.html)
  const contactForm = document.getElementById('contactForm');
  const ticketHistoryBox = document.getElementById('ticketHistory');
  const ticketHistoryList = document.getElementById('ticketHistoryList');
  const clearTicketsBtn = document.getElementById('clearTicketsBtn');

  function loadTickets() {
    try {
      return JSON.parse(localStorage.getItem(TICKETS_KEY) || '[]');
    } catch (_) {
      return [];
    }
  }

  function escapeHTML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderTickets() {
    if (!ticketHistoryBox || !ticketHistoryList) return;
    const tickets = loadTickets();
    if (tickets.length === 0) {
      ticketHistoryBox.style.display = 'none';
      return;
    }
    ticketHistoryBox.style.display = 'block';
    ticketHistoryList.innerHTML = tickets
      .slice(0, 5)
      .map(
        (tk) => `
          <div class="ticket-item">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; flex-wrap:wrap; margin-bottom:0.35rem;">
              <strong style="color:#7DD3FC;">${escapeHTML(tk.code)} · ${escapeHTML(tk.topic)}</strong>
              <span class="text-muted" style="font-size:0.76rem;">${escapeHTML(tk.createdAt)}</span>
            </div>
            <p style="color:#E2E8F0; line-height:1.5; margin-bottom:0.25rem;">${escapeHTML(tk.message)}</p>
            <div class="text-muted" style="font-size:0.76rem;">Gửi từ: ${escapeHTML(tk.name)} (${escapeHTML(tk.email)}) · <span style="color:#86EFAC;">Đã tiếp nhận</span></div>
          </div>
        `
      )
      .join('');
  }

  if (clearTicketsBtn) {
    clearTicketsBtn.addEventListener('click', () => {
      localStorage.removeItem(TICKETS_KEY);
      renderTickets();
    });
  }

  if (contactForm) {
    const topicInput = document.getElementById('contactTopic');
    const topicContainer = contactForm.querySelector('.topic-pills');
    const otherTopicBtn = document.getElementById('contactOtherTopicBtn');
    const customTopicWrap = document.getElementById('contactCustomTopicWrap');
    const customTopicInput = document.getElementById('contactCustomTopic');
    const customTopicError = document.getElementById('contactCustomTopicError');
    const nameInput = document.getElementById('contactName');
    const emailInput = document.getElementById('contactEmail');
    const msgInput = document.getElementById('contactMessage');
    const successBox = document.getElementById('contactSuccess');

    const getAccountKey = () => {
      try {
        return CUSTOM_CATS_PREFIX + String(localStorage.getItem(SESSION_KEY) || 'guest').trim().toLowerCase();
      } catch (_) {
        return CUSTOM_CATS_PREFIX + 'guest';
      }
    };

    const loadCustomTopics = () => {
      try {
        const obj = JSON.parse(localStorage.getItem(getAccountKey()) || '{}');
        return Array.isArray(obj.contactTopics) ? obj.contactTopics : [];
      } catch (_) {
        return [];
      }
    };

    const saveCustomTopics = (topics) => {
      try {
        const key = getAccountKey();
        const obj = JSON.parse(localStorage.getItem(key) || '{}');
        obj.contactTopics = topics;
        localStorage.setItem(key, JSON.stringify(obj));
      } catch (_) {
        // Ignore storage errors
      }
    };

    const syncCustomTopicBox = (focusInput) => {
      const isOther = topicInput && topicInput.value === 'Câu hỏi khác';
      if (customTopicWrap) customTopicWrap.classList.toggle('is-visible', isOther);
      if (customTopicError) customTopicError.style.display = 'none';
      if (isOther && focusInput && customTopicInput) customTopicInput.focus();
      if (!isOther && customTopicInput) customTopicInput.value = '';
    };

    const selectTopicPill = (pill, focusOther) => {
      contactForm.querySelectorAll('.topic-pill').forEach((p) => p.classList.remove('is-selected'));
      pill.classList.add('is-selected');
      if (topicInput) topicInput.value = pill.dataset.topic || pill.textContent.trim();
      syncCustomTopicBox(focusOther);
    };

    const renderCustomTopicPills = () => {
      if (!topicContainer || !otherTopicBtn) return;
      topicContainer.querySelectorAll('.topic-pill--custom').forEach((el) => el.remove());
      loadCustomTopics().forEach((label) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'topic-pill topic-pill--custom';
        btn.dataset.topic = label;
        btn.innerHTML = `<span>${escapeHTML(label)}</span><span class="topic-pill-del" title="Xóa chủ đề tùy chỉnh" aria-label="Xóa chủ đề ${escapeHTML(label)}">×</span>`;
        btn.addEventListener('click', (ev) => {
          if (ev.target && ev.target.classList.contains('topic-pill-del')) {
            ev.stopPropagation();
            const remaining = loadCustomTopics().filter((t) => t.toLowerCase() !== label.toLowerCase());
            saveCustomTopics(remaining);
            const wasSelected = btn.classList.contains('is-selected');
            renderCustomTopicPills();
            if (wasSelected) {
              const first = topicContainer.querySelector('.topic-pill');
              if (first) selectTopicPill(first, false);
            }
            return;
          }
          selectTopicPill(btn, false);
        });
        topicContainer.insertBefore(btn, otherTopicBtn);
      });
    };

    contactForm.querySelectorAll('.topic-pill').forEach((pill) => {
      pill.addEventListener('click', () => selectTopicPill(pill, pill === otherTopicBtn));
    });

    renderCustomTopicPills();
    renderTickets();

    const setGroupError = (id, hasErr) => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle('has-error', hasErr);
    };

    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const nameVal = nameInput.value.trim();
      const emailVal = emailInput.value.trim();
      const msgVal = msgInput.value.trim();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      const nameErr = nameVal.length < 2;
      const emailErr = !emailRegex.test(emailVal);
      const msgErr = msgVal.length < 10;

      setGroupError('groupName', nameErr);
      setGroupError('groupEmail', emailErr);
      setGroupError('groupMessage', msgErr);

      let chosenTopic = topicInput ? topicInput.value : 'Chung';
      let customTopicErr = false;

      if (chosenTopic === 'Câu hỏi khác' && customTopicInput) {
        const cleanTopic = customTopicInput.value.trim().replace(/\s+/g, ' ');
        const allExisting = Array.from(contactForm.querySelectorAll('.topic-pill'))
          .map((p) => (p.dataset.topic || '').trim().toLowerCase());

        if (cleanTopic.length < 2) {
          customTopicErr = true;
          if (customTopicError) {
            customTopicError.textContent = 'Vui lòng nhập tên chủ đề (ít nhất 2 ký tự).';
            customTopicError.style.display = 'block';
          }
        } else if (['khác', 'câu hỏi khác'].includes(cleanTopic.toLowerCase()) || allExisting.includes(cleanTopic.toLowerCase())) {
          customTopicErr = true;
          if (customTopicError) {
            customTopicError.textContent = `Chủ đề "${cleanTopic}" đã tồn tại. Vui lòng chọn trực tiếp ở trên.`;
            customTopicError.style.display = 'block';
          }
        } else {
          const saved = loadCustomTopics();
          saved.push(cleanTopic);
          saveCustomTopics(saved);
          chosenTopic = cleanTopic;
          if (customTopicError) customTopicError.style.display = 'none';
        }
      }

      if (nameErr || emailErr || msgErr || customTopicErr) {
        successBox.classList.remove('is-visible');
        return;
      }

      const ticketCode = '#FF-' + String(Math.floor(1000 + Math.random() * 9000));
      const nowStr = new Date().toLocaleString('vi-VN');

      const tickets = loadTickets();
      tickets.unshift({
        code: ticketCode,
        name: nameVal,
        email: emailVal,
        topic: chosenTopic,
        message: msgVal,
        createdAt: nowStr
      });
      localStorage.setItem(TICKETS_KEY, JSON.stringify(tickets.slice(0, 10)));

      successBox.innerHTML = `
        <strong>Cảm ơn ${escapeHTML(nameVal)}!</strong> Yêu cầu <strong>${ticketCode}</strong> về chủ đề <em>"${escapeHTML(chosenTopic)}"</em> đã được lưu. Đội ngũ FinFlow sẽ phản hồi tới <strong>${escapeHTML(emailVal)}</strong> trong vòng 24 giờ làm việc.
      `;
      successBox.classList.add('is-visible');
      contactForm.reset();
      renderCustomTopicPills();
      const firstPill = topicContainer ? topicContainer.querySelector('.topic-pill') : null;
      if (firstPill) selectTopicPill(firstPill, false);
      renderTickets();
    });
  }
})();

/**
 * FinFlow Auth & LocalStorage Financial Data Store
 * Standard login/register/logout flow (no quick-switch shortcuts in UI).
 * Test accounts are documented in README.md only.
 */
(function (global) {
  'use strict';

  const USERS_KEY = 'finflow_users_v1';
  const SESSION_KEY = 'finflow_current_user';
  const DATA_PREFIX = 'finflow_data_v2_';
  const CUSTOM_CATS_PREFIX = 'finflow_custom_cats_v1_';
  const FREE_DEMO_EMAIL = 'free@finflow.vn';
  const PREMIUM_DEMO_EMAIL = 'partner@finflow.vn';
  const RESERVED_CUSTOM_NAMES = ['khác', 'thu nhập khác', 'câu hỏi khác'];

  const DEFAULT_USERS = [
    {
      email: 'free@finflow.vn',
      password: 'Free@2026',
      name: 'Nguyễn Minh Anh',
      age: 25,
      gender: 'Nữ',
      occupation: 'Nhân viên văn phòng',
      roleLabel: 'Nhân viên văn phòng (Thu nhập cố định)',
      incomeType: 'stable',
      plan: 'free',
      trialDaysLeft: 0,
      createdAt: '2026-11-10'
    },
    {
      email: 'partner@finflow.vn',
      password: 'Partner@2026',
      name: 'Trần Đức Huy',
      age: 27,
      gender: 'Nam',
      occupation: 'UI/UX Freelancer',
      roleLabel: 'UI/UX Freelancer (Đa nguồn thu biến động)',
      incomeType: 'variable',
      plan: 'premium',
      trialDaysLeft: 0,
      activatedAt: '2026-12-01',
      createdAt: '2026-10-15'
    }
  ];

  function createFreeSampleData() {
    return {
      wallets: [
        { id: 'w1', name: 'Vietcombank', type: 'Ngân hàng', balance: 14500000 },
        { id: 'w2', name: 'Ví tiền mặt', type: 'Tiền mặt', balance: 2350000 }
      ],
      incomeSources: [
        {
          id: 'inc1',
          name: 'Lương hành chính',
          type: 'stable',
          monthlyAvg: 15000000,
          volatility: 3,
          trend: '+2%',
          note: 'Nhận cố định ngày 05 hằng tháng',
          monthlyBreakdown: [14500000, 14500000, 15000000, 15000000, 15000000, 15000000]
        },
        {
          id: 'inc2',
          name: 'Thưởng KPI & Phụ cấp',
          type: 'variable',
          monthlyAvg: 1800000,
          volatility: 28,
          trend: '-8%',
          note: 'Thay đổi theo hiệu suất quý',
          monthlyBreakdown: [1700000, 1300000, 1500000, 2100000, 1400000, 1800000]
        }
      ],
      budgets: [
        { id: 'b1', category: 'Ăn uống', limit: 4500000 },
        { id: 'b2', category: 'Nhà ở & Hóa đơn', limit: 5000000 }
      ],
      goals: [
        {
          id: 'g1',
          name: 'Quỹ dự phòng 3 tháng',
          saved: 12000000,
          target: 30000000,
          monthlyContribution: 2500000
        },
        {
          id: 'g2',
          name: 'Mua xe máy mới',
          saved: 9500000,
          target: 40000000,
          monthlyContribution: 1800000
        }
      ],
      transactions: [
        // Tháng 12/2026
        { id: 't1', date: '2026-12-22', title: 'Siêu thị WinMart', category: 'Ăn uống', wallet: 'Vietcombank', type: 'expense', amount: 860000, recurring: false },
        { id: 't2', date: '2026-12-20', title: 'Đóng tiền thuê phòng T12', category: 'Nhà ở & Hóa đơn', wallet: 'Vietcombank', type: 'expense', amount: 4200000, recurring: true },
        { id: 't3', date: '2026-12-18', title: 'Hóa đơn điện & Internet', category: 'Nhà ở & Hóa đơn', wallet: 'Vietcombank', type: 'expense', amount: 680000, recurring: true },
        { id: 't4', date: '2026-12-15', title: 'Ăn trưa & Cà phê tuần 3', category: 'Ăn uống', wallet: 'Ví tiền mặt', type: 'expense', amount: 1450000, recurring: false },
        { id: 't5', date: '2026-12-12', title: 'Đổ xăng & Gửi xe', category: 'Di chuyển', wallet: 'Ví tiền mặt', type: 'expense', amount: 520000, recurring: false },
        { id: 't6', date: '2026-12-10', title: 'Thưởng KPI tháng 12', category: 'Thưởng KPI & Phụ cấp', wallet: 'Vietcombank', type: 'income', amount: 1800000, recurring: false },
        { id: 't7', date: '2026-12-08', title: 'Ăn uống cùng bạn bè', category: 'Ăn uống', wallet: 'Vietcombank', type: 'expense', amount: 1720000, recurring: false },
        { id: 't8', date: '2026-12-05', title: 'Lương tháng 12', category: 'Lương hành chính', wallet: 'Vietcombank', type: 'income', amount: 15000000, recurring: true },
        // Tháng 11/2026
        { id: 't9', date: '2026-11-24', title: 'Mua sắm quần áo mùa đông', category: 'Mua sắm', wallet: 'Vietcombank', type: 'expense', amount: 2150000, recurring: false },
        { id: 't10', date: '2026-11-20', title: 'Đóng tiền thuê phòng T11', category: 'Nhà ở & Hóa đơn', wallet: 'Vietcombank', type: 'expense', amount: 4200000, recurring: true },
        { id: 't11', date: '2026-11-16', title: 'Chi phí ăn uống T11', category: 'Ăn uống', wallet: 'Ví tiền mặt', type: 'expense', amount: 3850000, recurring: false },
        { id: 't12', date: '2026-11-10', title: 'Thưởng KPI tháng 11', category: 'Thưởng KPI & Phụ cấp', wallet: 'Vietcombank', type: 'income', amount: 1400000, recurring: false },
        { id: 't13', date: '2026-11-05', title: 'Lương tháng 11', category: 'Lương hành chính', wallet: 'Vietcombank', type: 'income', amount: 15000000, recurring: true },
        // Tháng 10/2026
        { id: 't14', date: '2026-10-25', title: 'Du lịch cuối tuần Đà Lạt', category: 'Giải trí & Du lịch', wallet: 'Vietcombank', type: 'expense', amount: 3200000, recurring: false },
        { id: 't15', date: '2026-10-20', title: 'Đóng tiền thuê phòng T10', category: 'Nhà ở & Hóa đơn', wallet: 'Vietcombank', type: 'expense', amount: 4200000, recurring: true },
        { id: 't16', date: '2026-10-14', title: 'Chi phí ăn uống T10', category: 'Ăn uống', wallet: 'Ví tiền mặt', type: 'expense', amount: 4100000, recurring: false },
        { id: 't17', date: '2026-10-08', title: 'Thưởng KPI tháng 10', category: 'Thưởng KPI & Phụ cấp', wallet: 'Vietcombank', type: 'income', amount: 2100000, recurring: false },
        { id: 't18', date: '2026-10-05', title: 'Lương tháng 10', category: 'Lương hành chính', wallet: 'Vietcombank', type: 'income', amount: 15000000, recurring: true }
      ],
      monthlyHistory: [
        { month: 'T1', income: 15200000, expense: 11200000 },
        { month: 'T2', income: 16800000, expense: 13400000 },
        { month: 'T3', income: 15400000, expense: 10900000 },
        { month: 'T4', income: 15900000, expense: 11500000 },
        { month: 'T5', income: 16100000, expense: 12000000 },
        { month: 'T6', income: 15600000, expense: 11300000 },
        { month: 'T7', income: 16200000, expense: 11800000 },
        { month: 'T8', income: 15800000, expense: 12100000 },
        { month: 'T9', income: 16500000, expense: 11400000 },
        { month: 'T10', income: 17100000, expense: 11500000 },
        { month: 'T11', income: 16400000, expense: 10200000 },
        { month: 'T12', income: 16800000, expense: 9430000 }
      ],
      monthlyHistoryByYear: {
        2025: [
          { month: 'T1', income: 13800000, expense: 10900000 },
          { month: 'T2', income: 15400000, expense: 12600000 },
          { month: 'T3', income: 14100000, expense: 10400000 },
          { month: 'T4', income: 14400000, expense: 10800000 },
          { month: 'T5', income: 14600000, expense: 11200000 },
          { month: 'T6', income: 14200000, expense: 10700000 },
          { month: 'T7', income: 14900000, expense: 11100000 },
          { month: 'T8', income: 14700000, expense: 11400000 },
          { month: 'T9', income: 15100000, expense: 10900000 },
          { month: 'T10', income: 15500000, expense: 11200000 },
          { month: 'T11', income: 15000000, expense: 10500000 },
          { month: 'T12', income: 15800000, expense: 11300000 }
        ]
      },
      safetyFloor: 5000000,
      clients: [],
      projects: [],
      invoices: []
    };
  }

  function createPremiumSampleData() {
    return {
      wallets: [
        { id: 'w1', name: 'Techcombank', type: 'Ngân hàng', balance: 28400000 },
        { id: 'w2', name: 'Vietcombank', type: 'Ngân hàng', balance: 12600000 },
        { id: 'w3', name: 'Ví MoMo', type: 'Ví điện tử', balance: 3250000 },
        { id: 'w4', name: 'Tiền mặt', type: 'Tiền mặt', balance: 1800000 }
      ],
      incomeSources: [
        {
          id: 'inc1',
          name: 'Retainer UI/UX (NexTech)',
          type: 'stable',
          monthlyAvg: 14000000,
          volatility: 4,
          trend: '+5%',
          note: 'Hợp đồng dài hạn thanh toán mùng 5',
          monthlyBreakdown: [13500000, 13500000, 14000000, 14000000, 14000000, 14000000]
        },
        {
          id: 'inc2',
          name: 'Dự án Freelance Web/App',
          type: 'variable',
          monthlyAvg: 13500000,
          volatility: 42,
          trend: '-14%',
          note: 'Phụ thuộc tiến độ nghiệm thu khách hàng',
          monthlyBreakdown: [11000000, 18500000, 6200000, 19800000, 12000000, 11500000]
        },
        {
          id: 'inc3',
          name: 'Bán UI Kit & Template',
          type: 'variable',
          monthlyAvg: 5800000,
          volatility: 19,
          trend: '+22%',
          note: 'Thu nhập thụ động tăng đều qua các tháng',
          monthlyBreakdown: [4200000, 4800000, 5100000, 5600000, 5400000, 6200000]
        },
        {
          id: 'inc4',
          name: 'Tư vấn UX theo giờ',
          type: 'variable',
          monthlyAvg: 3400000,
          volatility: 36,
          trend: '+9%',
          note: 'Phát sinh theo lịch mentor & audit',
          monthlyBreakdown: [2800000, 2400000, 2100000, 3400000, 2200000, 3500000]
        }
      ],
      budgets: [
        { id: 'b1', category: 'Ăn uống', limit: 5000000 },
        { id: 'b2', category: 'Nhà ở & Hóa đơn', limit: 6500000 },
        { id: 'b3', category: 'Công cụ & Phần mềm', limit: 2500000 },
        { id: 'b4', category: 'Giải trí & Du lịch', limit: 3000000 }
      ],
      goals: [
        {
          id: 'g1',
          name: 'Quỹ dự phòng 6 tháng',
          saved: 42000000,
          target: 75000000,
          monthlyContribution: 6500000
        },
        {
          id: 'g2',
          name: 'Nâng cấp MacBook Pro M4',
          saved: 26000000,
          target: 48000000,
          monthlyContribution: 4500000
        },
        {
          id: 'g3',
          name: 'Du lịch Nhật Bản 2027',
          saved: 16500000,
          target: 35000000,
          monthlyContribution: 3000000
        }
      ],
      transactions: [
        // Tháng 12/2026
        { id: 't1', date: '2026-12-23', title: 'Đặt cọc dự án Sora Coffee App', category: 'Dự án Freelance Web/App', wallet: 'Techcombank', type: 'income', amount: 11500000, recurring: false },
        { id: 't2', date: '2026-12-21', title: 'Figma Pro, Adobe CC & Hosting', category: 'Công cụ & Phần mềm', wallet: 'Techcombank', type: 'expense', amount: 1950000, recurring: true },
        { id: 't3', date: '2026-12-19', title: 'Thuê căn hộ Studio + Quản lý', category: 'Nhà ở & Hóa đơn', wallet: 'Vietcombank', type: 'expense', amount: 6100000, recurring: true },
        { id: 't4', date: '2026-12-17', title: 'Doanh thu bán UI Kit T12', category: 'Bán UI Kit & Template', wallet: 'Techcombank', type: 'income', amount: 6200000, recurring: false },
        { id: 't5', date: '2026-12-15', title: 'Ăn uống & Cà phê làm việc', category: 'Ăn uống', wallet: 'Ví MoMo', type: 'expense', amount: 2850000, recurring: false },
        { id: 't6', date: '2026-12-13', title: 'Vé xem phim & Cafe cuối tuần', category: 'Giải trí & Du lịch', wallet: 'Ví MoMo', type: 'expense', amount: 2450000, recurring: false },
        { id: 't7', date: '2026-12-11', title: 'Audit UX cho VinaCraft', category: 'Tư vấn UX theo giờ', wallet: 'Vietcombank', type: 'income', amount: 3500000, recurring: false },
        { id: 't8', date: '2026-12-09', title: 'Thực phẩm & Giao đồ ăn', category: 'Ăn uống', wallet: 'Tiền mặt', type: 'expense', amount: 1420000, recurring: false },
        { id: 't9', date: '2026-12-06', title: 'Grab & Di chuyển gặp khách hàng', category: 'Di chuyển', wallet: 'Ví MoMo', type: 'expense', amount: 890000, recurring: false },
        { id: 't10', date: '2026-12-05', title: 'Retainer tháng 12 — NexTech', category: 'Retainer UI/UX (NexTech)', wallet: 'Techcombank', type: 'income', amount: 14000000, recurring: true },
        // Tháng 11/2026
        { id: 't11', date: '2026-11-26', title: 'Thanh toán đợt 1 Kido Logistics', category: 'Dự án Freelance Web/App', wallet: 'Techcombank', type: 'income', amount: 12000000, recurring: false },
        { id: 't12', date: '2026-11-21', title: 'Figma Pro, Adobe CC & Hosting', category: 'Công cụ & Phần mềm', wallet: 'Techcombank', type: 'expense', amount: 1950000, recurring: true },
        { id: 't13', date: '2026-11-19', title: 'Thuê căn hộ Studio + Quản lý', category: 'Nhà ở & Hóa đơn', wallet: 'Vietcombank', type: 'expense', amount: 6100000, recurring: true },
        { id: 't14', date: '2026-11-16', title: 'Doanh thu bán UI Kit T11', category: 'Bán UI Kit & Template', wallet: 'Techcombank', type: 'income', amount: 5400000, recurring: false },
        { id: 't15', date: '2026-11-14', title: 'Chi phí ăn uống T11', category: 'Ăn uống', wallet: 'Ví MoMo', type: 'expense', amount: 4850000, recurring: false },
        { id: 't16', date: '2026-11-12', title: 'Tư vấn UX cho startup FinEd', category: 'Tư vấn UX theo giờ', wallet: 'Vietcombank', type: 'income', amount: 2200000, recurring: false },
        { id: 't17', date: '2026-11-08', title: 'Mua ghế công thái học', category: 'Mua sắm', wallet: 'Techcombank', type: 'expense', amount: 4600000, recurring: false },
        { id: 't18', date: '2026-11-05', title: 'Retainer tháng 11 — NexTech', category: 'Retainer UI/UX (NexTech)', wallet: 'Techcombank', type: 'income', amount: 14000000, recurring: true },
        // Tháng 10/2026
        { id: 't19', date: '2026-10-27', title: 'Bàn giao Redesign EduSpark', category: 'Dự án Freelance Web/App', wallet: 'Techcombank', type: 'income', amount: 19800000, recurring: false },
        { id: 't20', date: '2026-10-21', title: 'Figma Pro, Adobe CC & Hosting', category: 'Công cụ & Phần mềm', wallet: 'Techcombank', type: 'expense', amount: 1950000, recurring: true },
        { id: 't21', date: '2026-10-19', title: 'Thuê căn hộ Studio + Quản lý', category: 'Nhà ở & Hóa đơn', wallet: 'Vietcombank', type: 'expense', amount: 6100000, recurring: true },
        { id: 't22', date: '2026-10-15', title: 'Doanh thu bán UI Kit T10', category: 'Bán UI Kit & Template', wallet: 'Techcombank', type: 'income', amount: 5600000, recurring: false },
        { id: 't23', date: '2026-10-11', title: 'Workshop UX & Mentor 1:1', category: 'Tư vấn UX theo giờ', wallet: 'Vietcombank', type: 'income', amount: 3400000, recurring: false },
        { id: 't24', date: '2026-10-10', title: 'Chi phí ăn uống T10', category: 'Ăn uống', wallet: 'Ví MoMo', type: 'expense', amount: 4650000, recurring: false },
        { id: 't25', date: '2026-10-08', title: 'Du lịch Phú Quốc cùng nhóm', category: 'Giải trí & Du lịch', wallet: 'Techcombank', type: 'expense', amount: 4200000, recurring: false },
        { id: 't26', date: '2026-10-05', title: 'Retainer tháng 10 — NexTech', category: 'Retainer UI/UX (NexTech)', wallet: 'Techcombank', type: 'income', amount: 14000000, recurring: true }
      ],
      monthlyHistory: [
        { month: 'T1', income: 29400000, expense: 16100000 },
        { month: 'T2', income: 34200000, expense: 18400000 },
        { month: 'T3', income: 26800000, expense: 15800000 },
        { month: 'T4', income: 37600000, expense: 17200000 },
        { month: 'T5', income: 31900000, expense: 16500000 },
        { month: 'T6', income: 35100000, expense: 17100000 },
        { month: 'T7', income: 31500000, expense: 16200000 },
        { month: 'T8', income: 39200000, expense: 17800000 },
        { month: 'T9', income: 27400000, expense: 18400000 },
        { month: 'T10', income: 42800000, expense: 16900000 },
        { month: 'T11', income: 33600000, expense: 17500000 },
        { month: 'T12', income: 35200000, expense: 15660000 }
      ],
      monthlyHistoryByYear: {
        2025: [
          { month: 'T1', income: 24200000, expense: 14800000 },
          { month: 'T2', income: 28600000, expense: 16900000 },
          { month: 'T3', income: 23500000, expense: 14500000 },
          { month: 'T4', income: 30400000, expense: 15600000 },
          { month: 'T5', income: 27800000, expense: 15200000 },
          { month: 'T6', income: 29900000, expense: 15900000 },
          { month: 'T7', income: 26400000, expense: 14900000 },
          { month: 'T8', income: 32800000, expense: 16400000 },
          { month: 'T9', income: 24900000, expense: 16100000 },
          { month: 'T10', income: 34500000, expense: 15800000 },
          { month: 'T11', income: 29200000, expense: 16200000 },
          { month: 'T12', income: 31800000, expense: 15400000 }
        ]
      },
      safetyFloor: 15000000,
      clients: [
        { id: 'c1', name: 'NexTech Solutions', contact: 'linh.tran@nextech.vn', projectsCount: 3, status: 'Đang hợp tác' },
        { id: 'c2', name: 'Sora Coffee Roasters', contact: 'founder@soracoffee.vn', projectsCount: 1, status: 'Đang triển khai' },
        { id: 'c3', name: 'Kido Logistics', contact: 'pm@kidologistics.vn', projectsCount: 2, status: 'Chờ thanh toán' },
        { id: 'c4', name: 'VinaCraft Studio', contact: 'hello@vinacraft.vn', projectsCount: 1, status: 'Hoàn tất' }
      ],
      projects: [
        { id: 'p1', name: 'Thiết kế hệ thống Design System', client: 'NexTech Solutions', contractValue: 28000000, cost: 3200000, status: 'Đang thực hiện' },
        { id: 'p2', name: 'App đặt đồ uống & Loyalty', client: 'Sora Coffee Roasters', contractValue: 23000000, cost: 2800000, status: 'Đang thực hiện' },
        { id: 'p3', name: 'Dashboard theo dõi đơn hàng', client: 'Kido Logistics', contractValue: 18500000, cost: 2100000, status: 'Hoàn tất' }
      ],
      invoices: [
        { id: 'INV-2026-014', client: 'NexTech Solutions', title: 'Retainer thiết kế T12', amount: 14000000, dueDate: '2026-12-05', status: 'paid', remindedAt: '' },
        { id: 'INV-2026-015', client: 'Kido Logistics', title: 'Nghiệm thu đợt cuối Dashboard', amount: 12500000, dueDate: '2026-12-20', status: 'overdue', remindedAt: '' },
        { id: 'INV-2026-016', client: 'Sora Coffee Roasters', title: 'Đợt 2 — Prototype hoàn chỉnh', amount: 11500000, dueDate: '2026-12-30', status: 'pending', remindedAt: '' },
        { id: 'INV-2026-017', client: 'VinaCraft Studio', title: 'Bổ sung màn hình Checkout', amount: 4500000, dueDate: '2026-12-22', status: 'overdue', remindedAt: '' }
      ]
    };
  }

  function createEmptyMonthlyHistory() {
    return Array.from({ length: 12 }, (_, idx) => ({
      month: `T${idx + 1}`,
      income: 0,
      expense: 0
    }));
  }

  function createEmptyUserData() {
    const emptyMonths = createEmptyMonthlyHistory();
    return {
      wallets: [],
      incomeSources: [],
      budgets: [],
      goals: [],
      transactions: [],
      monthlyHistory: emptyMonths,
      monthlyHistoryByYear: {
        2026: emptyMonths
      },
      safetyFloor: 0,
      clients: [],
      projects: [],
      invoices: []
    };
  }

  function isDemoEmail(email) {
    const clean = String(email || '').trim().toLowerCase();
    return clean === FREE_DEMO_EMAIL || clean === PREMIUM_DEMO_EMAIL;
  }

  function resetFreeDemoAccount() {
    let users = [];
    try {
      users = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
    } catch (_) {
      users = [];
    }
    const idx = users.findIndex((u) => u.email === FREE_DEMO_EMAIL);
    if (idx !== -1) {
      const seedFree = DEFAULT_USERS.find((u) => u.email === FREE_DEMO_EMAIL);
      users[idx] = { ...seedFree };
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
    }
    localStorage.setItem(DATA_PREFIX + FREE_DEMO_EMAIL, JSON.stringify(createFreeSampleData()));
  }

  function ensureSeeded() {
    let users = [];
    try {
      users = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
    } catch (_) {
      users = [];
    }

    let changed = false;
    DEFAULT_USERS.forEach((seedUser) => {
      if (!users.some((u) => u.email === seedUser.email)) {
        users.push({ ...seedUser });
        changed = true;
      }
    });

    // Backfill profile fields on demo accounts only (leave newly registered blank profiles clean)
    users.forEach((u) => {
      const seedMatch = DEFAULT_USERS.find((s) => s.email === u.email);
      if (!seedMatch) return;
      if (u.age === undefined || u.age === null || u.age === '') {
        u.age = seedMatch.age;
        changed = true;
      }
      if (!u.gender) {
        u.gender = seedMatch.gender;
        changed = true;
      }
      if (!u.occupation) {
        u.occupation = seedMatch.occupation;
        changed = true;
      }
    });

    // Always keep the Premium demo account locked as active Premium
    const premIdx = users.findIndex((u) => u.email === PREMIUM_DEMO_EMAIL);
    if (premIdx !== -1 && users[premIdx].plan !== 'premium') {
      users[premIdx].plan = 'premium';
      users[premIdx].activatedAt = users[premIdx].activatedAt || '2026-12-01';
      changed = true;
    }

    if (changed || !localStorage.getItem(USERS_KEY)) {
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
    }

    // If Free demo account is not currently in an active session, ensure it is reset to Free
    const activeSession = localStorage.getItem(SESSION_KEY);
    if (activeSession !== FREE_DEMO_EMAIL) {
      const freeUser = users.find((u) => u.email === FREE_DEMO_EMAIL);
      if (freeUser && (freeUser.plan !== 'free' || freeUser.tempUpgraded)) {
        resetFreeDemoAccount();
      }
    }

    if (!localStorage.getItem(DATA_PREFIX + FREE_DEMO_EMAIL)) {
      localStorage.setItem(DATA_PREFIX + FREE_DEMO_EMAIL, JSON.stringify(createFreeSampleData()));
    }
    if (!localStorage.getItem(DATA_PREFIX + PREMIUM_DEMO_EMAIL)) {
      localStorage.setItem(DATA_PREFIX + PREMIUM_DEMO_EMAIL, JSON.stringify(createPremiumSampleData()));
    }
  }

  function getUsers() {
    ensureSeeded();
    try {
      return JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
    } catch (_) {
      return [...DEFAULT_USERS];
    }
  }

  function saveUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  function getCurrentUser() {
    ensureSeeded();
    const email = localStorage.getItem(SESSION_KEY);
    if (!email) return null;
    return getUsers().find((u) => u.email === email) || null;
  }

  function login(email, password) {
    ensureSeeded();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const user = getUsers().find((u) => u.email.toLowerCase() === cleanEmail);
    if (!user) {
      return { ok: false, message: 'Không tìm thấy tài khoản với email này.' };
    }
    if (user.password !== password) {
      return { ok: false, message: 'Mật khẩu không chính xác. Vui lòng thử lại.' };
    }
    // Always start the Free demo account cleanly in Free state on fresh login
    if (user.email === FREE_DEMO_EMAIL) {
      resetFreeDemoAccount();
    } else if (user.email === PREMIUM_DEMO_EMAIL) {
      const users = getUsers();
      const idx = users.findIndex((u) => u.email === PREMIUM_DEMO_EMAIL);
      if (idx !== -1 && users[idx].plan !== 'premium') {
        users[idx].plan = 'premium';
        saveUsers(users);
      }
    }
    localStorage.setItem(SESSION_KEY, user.email);
    return { ok: true, user: getCurrentUser() };
  }

  function register({ name, email, password, incomeType }) {
    ensureSeeded();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const users = getUsers();
    if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      return { ok: false, message: 'Email này đã được đăng ký. Vui lòng đăng nhập.' };
    }

    const newUser = {
      email: cleanEmail,
      password,
      name: name.trim(),
      age: '',
      gender: '',
      occupation: '',
      roleLabel: incomeType === 'variable' ? 'Thu nhập biến động / nhiều nguồn thu' : 'Thu nhập cố định / định kỳ hằng tháng',
      incomeType: incomeType || 'stable',
      plan: 'free',
      trialDaysLeft: 7,
      createdAt: new Date().toISOString().slice(0, 10)
    };
    users.push(newUser);
    saveUsers(users);

    // Newly registered accounts start 100% blank under their own email-scoped storage key
    localStorage.setItem(DATA_PREFIX + cleanEmail, JSON.stringify(createEmptyUserData()));
    localStorage.setItem(SESSION_KEY, cleanEmail);
    return { ok: true, user: newUser };
  }

  function updateProfile(currentEmail, updates) {
    ensureSeeded();
    const oldEmail = String(currentEmail || '').trim().toLowerCase();
    const users = getUsers();
    const idx = users.findIndex((u) => u.email.toLowerCase() === oldEmail);
    if (idx === -1) {
      return { ok: false, message: 'Không tìm thấy tài khoản để cập nhật.' };
    }

    const cleanName = String(updates.name || '').trim().replace(/\s+/g, ' ');
    const cleanAge = Math.round(Number(updates.age));
    const cleanGender = ['Nam', 'Nữ', 'Khác'].includes(updates.gender) ? updates.gender : 'Khác';
    const cleanOccupation = String(updates.occupation || '').trim().replace(/\s+/g, ' ');
    const cleanIncomeType = updates.incomeType === 'variable' ? 'variable' : 'stable';
    const cleanEmail = String(updates.email || '').trim().toLowerCase();

    if (cleanName.length < 2) {
      return { ok: false, message: 'Họ tên cần tối thiểu 2 ký tự.' };
    }
    if (!Number.isFinite(cleanAge) || cleanAge < 15 || cleanAge > 100) {
      return { ok: false, message: 'Độ tuổi hợp lệ nằm trong khoảng 15 đến 100.' };
    }
    if (cleanOccupation.length < 2) {
      return { ok: false, message: 'Vui lòng nhập nghề nghiệp hợp lệ (tối thiểu 2 ký tự).' };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, message: 'Địa chỉ email không đúng định dạng.' };
    }
    if (cleanEmail !== oldEmail && users.some((u, i) => i !== idx && u.email.toLowerCase() === cleanEmail)) {
      return { ok: false, message: 'Email này đã được sử dụng bởi một tài khoản khác.' };
    }

    const incomeSuffix = cleanIncomeType === 'variable' ? 'Đa nguồn thu biến động' : 'Thu nhập cố định';
    const updatedUser = {
      ...users[idx],
      name: cleanName,
      age: cleanAge,
      gender: cleanGender,
      occupation: cleanOccupation,
      incomeType: cleanIncomeType,
      roleLabel: `${cleanOccupation} (${incomeSuffix})`,
      email: cleanEmail
    };
    users[idx] = updatedUser;
    saveUsers(users);

    if (cleanEmail !== oldEmail) {
      const existingData = localStorage.getItem(DATA_PREFIX + oldEmail);
      if (existingData && !localStorage.getItem(DATA_PREFIX + cleanEmail)) {
        localStorage.setItem(DATA_PREFIX + cleanEmail, existingData);
      }
      const existingCats = localStorage.getItem(CUSTOM_CATS_PREFIX + oldEmail);
      if (existingCats && !localStorage.getItem(CUSTOM_CATS_PREFIX + cleanEmail)) {
        localStorage.setItem(CUSTOM_CATS_PREFIX + cleanEmail, existingCats);
      }
      if (localStorage.getItem(SESSION_KEY) === oldEmail) {
        localStorage.setItem(SESSION_KEY, cleanEmail);
      }
    }

    return { ok: true, user: updatedUser };
  }

  function logout() {
    const currentEmail = localStorage.getItem(SESSION_KEY);
    localStorage.removeItem(SESSION_KEY);
    // Auto-reset Free demo account back to initial Free state on logout
    const users = getUsers();
    const freeUser = users.find((u) => u.email === FREE_DEMO_EMAIL);
    if (currentEmail === FREE_DEMO_EMAIL || (freeUser && (freeUser.plan !== 'free' || freeUser.tempUpgraded))) {
      resetFreeDemoAccount();
    }
  }

  function setPlan(email, newPlan, meta) {
    const info = meta || {};
    const users = getUsers();
    const idx = users.findIndex((u) => u.email === email);
    if (idx === -1) return null;

    if (email === PREMIUM_DEMO_EMAIL) {
      // Keep the Premium demo account permanently active
      users[idx].plan = 'premium';
      users[idx].activatedAt = users[idx].activatedAt || new Date().toISOString().slice(0, 10);
      saveUsers(users);
      return users[idx];
    }

    users[idx].plan = newPlan === 'premium' ? 'premium' : 'free';
    if (newPlan === 'premium') {
      users[idx].activatedAt = new Date().toISOString().slice(0, 10);
      users[idx].billingCycle = info.billingCycle || 'monthly';
      users[idx].paymentMethod = info.paymentMethod || 'Chuyển khoản ngân hàng';
      users[idx].orderCode = info.orderCode || '';
      if (email === FREE_DEMO_EMAIL) {
        users[idx].tempUpgraded = true;
        const currentData = getUserData(email);
        if (currentData && (!currentData.projects || currentData.projects.length === 0)) {
          const premSample = createPremiumSampleData();
          currentData.clients = premSample.clients;
          currentData.projects = premSample.projects;
          currentData.invoices = premSample.invoices;
          saveUserData(email, currentData);
        }
      }
    } else {
      delete users[idx].activatedAt;
      delete users[idx].billingCycle;
      delete users[idx].paymentMethod;
      delete users[idx].orderCode;
      delete users[idx].tempUpgraded;
    }
    saveUsers(users);
    return users[idx];
  }

  function normalizeData(data) {
    const d = data || {};
    let migrated = false;
    d.wallets = Array.isArray(d.wallets) ? d.wallets : [];
    d.incomeSources = Array.isArray(d.incomeSources) ? d.incomeSources : [];
    d.budgets = Array.isArray(d.budgets) ? d.budgets : [];
    d.goals = Array.isArray(d.goals) ? d.goals : [];
    d.transactions = Array.isArray(d.transactions) ? d.transactions : [];
    d.monthlyHistory = Array.isArray(d.monthlyHistory) && d.monthlyHistory.length === 12
      ? d.monthlyHistory
      : createEmptyMonthlyHistory();
    const hasHistoryValues = d.monthlyHistory.some((h) => Number(h.income) > 0 || Number(h.expense) > 0);
    if (!d.monthlyHistoryByYear || typeof d.monthlyHistoryByYear !== 'object') {
      d.monthlyHistoryByYear = hasHistoryValues
        ? {
            2025: d.monthlyHistory.map((h, i) => ({
              month: h.month,
              income: Math.round((h.income || 0) * (0.84 + ((i % 3) * 0.03))),
              expense: Math.round((h.expense || 0) * (0.91 + ((i % 2) * 0.03)))
            }))
          }
        : {};
    }
    d.monthlyHistoryByYear['2026'] = d.monthlyHistory;
    d.safetyFloor = Number.isFinite(Number(d.safetyFloor)) ? Math.max(0, Number(d.safetyFloor)) : 0;
    d.clients = Array.isArray(d.clients) ? d.clients : [];
    d.projects = Array.isArray(d.projects) ? d.projects : [];
    d.projects.forEach((p) => {
      if (p && p.status === 'Đã bàn giao') {
        p.status = 'Hoàn tất';
        migrated = true;
      }
    });
    d.invoices = Array.isArray(d.invoices) ? d.invoices : [];
    d.incomeSources.forEach((inc) => {
      if (!Array.isArray(inc.monthlyBreakdown) || inc.monthlyBreakdown.length !== 6) {
        const avg = Number(inc.monthlyAvg) || 0;
        const v = (Number(inc.volatility) || 15) / 100;
        inc.monthlyBreakdown = [0.92, 1.08, 0.86, 1.12, 0.96, 1.04].map((f) =>
          Math.round(avg * (1 + (f - 1) * Math.max(0.4, v * 2)))
        );
      }
    });
    d.__migrated = migrated;
    return d;
  }

  function getUserData(email) {
    ensureSeeded();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const key = DATA_PREFIX + cleanEmail;
    const raw = localStorage.getItem(key);
    if (!raw) {
      const fallback =
        cleanEmail === PREMIUM_DEMO_EMAIL
          ? createPremiumSampleData()
          : cleanEmail === FREE_DEMO_EMAIL
          ? createFreeSampleData()
          : createEmptyUserData();
      localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    try {
      const normalized = normalizeData(JSON.parse(raw));
      if (normalized.__migrated) {
        delete normalized.__migrated;
        localStorage.setItem(key, JSON.stringify(normalized));
      } else {
        delete normalized.__migrated;
      }
      return normalized;
    } catch (_) {
      return isDemoEmail(cleanEmail)
        ? cleanEmail === PREMIUM_DEMO_EMAIL
          ? createPremiumSampleData()
          : createFreeSampleData()
        : createEmptyUserData();
    }
  }

  function saveUserData(email, data) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    localStorage.setItem(DATA_PREFIX + cleanEmail, JSON.stringify(data));
  }

  function formatVND(amount) {
    const num = Math.round(Number(amount) || 0);
    return num.toLocaleString('vi-VN') + 'đ';
  }

  function normalizeCustomCats(raw) {
    const obj = raw && typeof raw === 'object' ? raw : {};
    return {
      expense: Array.isArray(obj.expense) ? obj.expense : [],
      income: Array.isArray(obj.income) ? obj.income : [],
      walletTypes: Array.isArray(obj.walletTypes) ? obj.walletTypes : [],
      contactTopics: Array.isArray(obj.contactTopics) ? obj.contactTopics : []
    };
  }

  function getCustomCategories(email) {
    const key = CUSTOM_CATS_PREFIX + String(email || 'guest').trim().toLowerCase();
    try {
      return normalizeCustomCats(JSON.parse(localStorage.getItem(key) || '{}'));
    } catch (_) {
      return normalizeCustomCats({});
    }
  }

  function saveCustomCategories(email, cats) {
    const key = CUSTOM_CATS_PREFIX + String(email || 'guest').trim().toLowerCase();
    localStorage.setItem(key, JSON.stringify(normalizeCustomCats(cats)));
  }

  function addCustomCategory(email, group, rawName, existingList) {
    const clean = String(rawName || '').trim().replace(/\s+/g, ' ');
    if (clean.length < 2) {
      return { ok: false, message: 'Vui lòng nhập tên danh mục (tối thiểu 2 ký tự).' };
    }
    if (clean.length > 40) {
      return { ok: false, message: 'Tên danh mục quá dài (tối đa 40 ký tự).' };
    }
    const lower = clean.toLowerCase();
    if (RESERVED_CUSTOM_NAMES.includes(lower)) {
      return { ok: false, message: 'Vui lòng đặt tên cụ thể thay vì "' + clean + '".' };
    }

    const cats = getCustomCategories(email);
    const list = Array.isArray(cats[group]) ? cats[group] : [];
    const combined = (Array.isArray(existingList) ? existingList : []).concat(list);
    if (combined.some((item) => String(item || '').trim().toLowerCase() === lower)) {
      return { ok: false, message: 'Danh mục "' + clean + '" đã tồn tại. Vui lòng chọn trực tiếp trong danh sách.' };
    }

    cats[group] = [...list, clean];
    saveCustomCategories(email, cats);
    return { ok: true, value: clean, categories: cats };
  }

  function removeCustomCategory(email, group, name) {
    const lower = String(name || '').trim().toLowerCase();
    const cats = getCustomCategories(email);
    if (!Array.isArray(cats[group])) return cats;
    cats[group] = cats[group].filter((item) => String(item || '').trim().toLowerCase() !== lower);
    saveCustomCategories(email, cats);
    return cats;
  }

  function formatMoneyInputValue(raw) {
    if (raw === null || raw === undefined) return '';
    const digits = String(raw).replace(/[^\d]/g, '');
    if (!digits) return '';
    const normalized = digits.replace(/^0+(?=\d)/, '');
    return normalized.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function parseMoneyInput(raw) {
    if (typeof raw === 'number') return Number.isFinite(raw) ? Math.round(raw) : 0;
    const digits = String(raw || '').replace(/[^\d]/g, '');
    if (!digits) return 0;
    const num = Number(digits);
    return Number.isFinite(num) ? num : 0;
  }

  function bindMoneyInput(input) {
    if (!input || input.dataset.moneyBound === '1') return;
    input.dataset.moneyBound = '1';
    input.setAttribute('inputmode', 'numeric');
    input.setAttribute('autocomplete', 'off');
    if (input.value !== '') {
      input.value = formatMoneyInputValue(input.value);
    }

    input.addEventListener('input', () => {
      const val = input.value;
      const selStart = typeof input.selectionStart === 'number' ? input.selectionStart : val.length;
      const digitsBeforeCaret = val.slice(0, selStart).replace(/[^\d]/g, '').length;
      const formatted = formatMoneyInputValue(val);
      input.value = formatted;

      if (typeof input.setSelectionRange === 'function') {
        let pos = 0;
        let seenDigits = 0;
        while (pos < formatted.length && seenDigits < digitsBeforeCaret) {
          if (/\d/.test(formatted[pos])) seenDigits++;
          pos++;
        }
        try {
          input.setSelectionRange(pos, pos);
        } catch (_) {}
      }
    });
  }

  function bindAllMoneyInputs(root) {
    const scope = root || document;
    scope.querySelectorAll('[data-money-input]').forEach(bindMoneyInput);
  }

  ensureSeeded();

  global.FinFlowAuth = {
    FREE_DEMO_EMAIL,
    PREMIUM_DEMO_EMAIL,
    ensureSeeded,
    getUsers,
    getCurrentUser,
    login,
    register,
    updateProfile,
    logout,
    setPlan,
    getUserData,
    saveUserData,
    getCustomCategories,
    addCustomCategory,
    removeCustomCategory,
    formatVND,
    formatMoneyInputValue,
    parseMoneyInput,
    bindMoneyInput,
    bindAllMoneyInputs
  };
})(window);

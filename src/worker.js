const SESSION_COOKIE = 'welmox_sid';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const PBKDF2_ITERATIONS = 100000;

function getCurrentMonthKey() {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function createBlankState() {
  const monthKey = getCurrentMonthKey();
  return {
    meta: {
      company: 'Welmox International',
      motto: 'From today onwards, every rupee and every order will be tracked.',
      currency: 'INR',
      updatedAt: new Date().toISOString(),
    },
    financialPosition: [
      { id: 'cash', label: 'Cash in Hand', group: 'asset', amount: 0, note: 'Physical petty & office cash' },
      { id: 'bank', label: 'Bank & UPI Balance', group: 'asset', amount: 0, note: 'Current account & UPI wallets' },
      { id: 'receivables', label: 'Client Receivables', group: 'asset', amount: 0, note: 'Pending collections from clients' },
      { id: 'payables', label: 'Supplier Payables', group: 'liability', amount: 0, note: 'Pending vendor & material bills' },
      { id: 'rent_salaries_due', label: 'Office Rent & Salaries Due', group: 'liability', amount: 0, note: 'Immediate payroll & rent dues' },
      { id: 'loans', label: 'Loans / Debts', group: 'liability', amount: 0, note: 'Business loans & credit liabilities' },
      { id: 'directors_investment', label: "Directors' Investment", group: 'equity', amount: 0, note: 'Capital infused by directors' },
    ],
    transactions: [],
    orders: [],
    expenseMonths: {
      [monthKey]: [
        { id: 'exp_rent', category: 'Office Rent', budgeted: 0, actual: 0, status: 'Pending', paidDate: '', mode: 'Bank / UPI', notes: '' },
        { id: 'exp_salaries', category: 'Salaries', budgeted: 0, actual: 0, status: 'Pending', paidDate: '', mode: 'Bank / UPI', notes: '' },
        { id: 'exp_electricity', category: 'Electricity', budgeted: 0, actual: 0, status: 'Pending', paidDate: '', mode: 'Bank / UPI', notes: '' },
        { id: 'exp_internet', category: 'Internet', budgeted: 0, actual: 0, status: 'Pending', paidDate: '', mode: 'Bank / UPI', notes: '' },
        { id: 'exp_petrol', category: 'Petrol', budgeted: 0, actual: 0, status: 'Pending', paidDate: '', mode: 'Cash', notes: '' },
        { id: 'exp_food', category: 'Food', budgeted: 0, actual: 0, status: 'Pending', paidDate: '', mode: 'Cash', notes: '' },
        { id: 'exp_other', category: 'Other Expenses', budgeted: 0, actual: 0, status: 'Pending', paidDate: '', mode: 'Bank / UPI', notes: '' },
      ],
    },
    activeMonth: monthKey,
    problems: [],
  };
}

function createDemoState() {
  const monthKey = getCurrentMonthKey();
  const today = new Date().toISOString().slice(0, 10);
  return {
    meta: {
      company: 'Welmox International',
      motto: 'From today onwards, every rupee and every order will be tracked.',
      currency: 'INR',
      updatedAt: new Date().toISOString(),
    },
    financialPosition: [
      { id: 'cash', label: 'Cash in Hand', group: 'asset', amount: 42500, note: 'Office safe & petty cash register' },
      { id: 'bank', label: 'Bank & UPI Balance', group: 'asset', amount: 385000, note: 'HDFC Current A/c & Business UPI' },
      { id: 'receivables', label: 'Client Receivables', group: 'asset', amount: 465000, note: 'Across 4 active client orders' },
      { id: 'payables', label: 'Supplier Payables', group: 'liability', amount: 178000, note: 'Raw material & packaging suppliers' },
      { id: 'rent_salaries_due', label: 'Office Rent & Salaries Due', group: 'liability', amount: 145000, note: 'Due for current month cycle' },
      { id: 'loans', label: 'Loans / Debts', group: 'liability', amount: 250000, note: 'Working capital term facility' },
      { id: 'directors_investment', label: "Directors' Investment", group: 'equity', amount: 800000, note: 'Initial & working capital infusion' },
    ],
    transactions: [
      {
        id: 'tx_1',
        date: today,
        type: 'Inflow',
        accountId: 'bank',
        accountLabel: 'Bank & UPI Balance',
        amount: 120000,
        party: 'Apex Traders Pvt Ltd',
        note: 'Advance received for Order #WMX-101',
      },
      {
        id: 'tx_2',
        date: today,
        type: 'Outflow',
        accountId: 'cash',
        accountLabel: 'Cash in Hand',
        amount: 4500,
        party: 'Local Courier & Fuel',
        note: 'Dispatch transport & petrol voucher',
      },
    ],
    orders: [
      {
        id: 'ord_1',
        orderNo: 'WMX-101',
        clientName: 'Apex Traders Pvt Ltd',
        orderValue: 320000,
        advanceReceived: 120000,
        productionStatus: 'In Progress',
        dispatchStatus: 'Pending',
        dueDate: today,
        notes: '50% balance before dispatch',
      },
      {
        id: 'ord_2',
        orderNo: 'WMX-102',
        clientName: 'Kochi Retail Mart',
        orderValue: 185000,
        advanceReceived: 90000,
        productionStatus: 'Completed',
        dispatchStatus: 'Packed',
        dueDate: today,
        notes: 'Ready for transport pickup',
      },
      {
        id: 'ord_3',
        orderNo: 'WMX-103',
        clientName: 'Malabar Enterprises',
        orderValue: 240000,
        advanceReceived: 70000,
        productionStatus: 'Quality Check',
        dispatchStatus: 'Pending',
        dueDate: today,
        notes: 'Balance ₹1,70,000 due on delivery',
      },
    ],
    expenseMonths: {
      [monthKey]: [
        { id: 'exp_rent', category: 'Office Rent', budgeted: 35000, actual: 35000, status: 'Paid', paidDate: today, mode: 'Bank / UPI', notes: 'Monthly office lease' },
        { id: 'exp_salaries', category: 'Salaries', budgeted: 110000, actual: 110000, status: 'Pending', paidDate: '', mode: 'Bank / UPI', notes: 'Staff & operations payroll' },
        { id: 'exp_electricity', category: 'Electricity', budgeted: 8500, actual: 8200, status: 'Paid', paidDate: today, mode: 'Bank / UPI', notes: 'KSEB commercial bill' },
        { id: 'exp_internet', category: 'Internet', budgeted: 2500, actual: 2499, status: 'Paid', paidDate: today, mode: 'Bank / UPI', notes: 'Fiber broadband' },
        { id: 'exp_petrol', category: 'Petrol', budgeted: 12000, actual: 9400, status: 'Pending', paidDate: '', mode: 'Cash', notes: 'Field & delivery vehicles' },
        { id: 'exp_food', category: 'Food', budgeted: 9000, actual: 7800, status: 'Pending', paidDate: '', mode: 'Cash', notes: 'Staff tea & client hospitality' },
        { id: 'exp_other', category: 'Other Expenses', budgeted: 10000, actual: 6500, status: 'Pending', paidDate: '', mode: 'Cash', notes: 'Stationery, maintenance & misc' },
      ],
    },
    activeMonth: monthKey,
    problems: [
      {
        id: 'prob_1',
        issue: 'Unbilled & unrecorded petty cash expenses causing daily cash mismatch',
        category: 'Cash Flow',
        solution: 'Mandate same-day voucher entry in Welmox Finance for every rupee spent from petty cash',
        actionPlan: 'Reconcile physical cash box every evening at 6:00 PM against software ledger',
        owner: 'Accounts Executive',
        targetDate: today,
        priority: 'High',
        status: 'In Progress',
      },
      {
        id: 'prob_2',
        issue: 'Delayed balance collection after order dispatch from repeat clients',
        category: 'Receivables',
        solution: 'Enforce minimum 40% advance on confirmation and balance clearance before dispatch release',
        actionPlan: 'Send automated payment reminder 3 days prior to dispatch readiness',
        owner: 'Finance & Dispatch Lead',
        targetDate: today,
        priority: 'High',
        status: 'Open',
      },
      {
        id: 'prob_3',
        issue: 'No single view of upcoming supplier dues vs available bank balance',
        category: 'Payables',
        solution: 'Review Supplier Payables & Pending Orders every Monday morning using Dashboard',
        actionPlan: 'Tag each supplier invoice with due date and prioritize critical raw material vendors',
        owner: 'Managing Director',
        targetDate: today,
        priority: 'Medium',
        status: 'Open',
      },
    ],
  };
}

function toHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function randomHex(byteCount) {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

async function derivePbkdf2Hex(password, saltHex) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(String(password)),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: enc.encode(saltHex),
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return toHex(new Uint8Array(bits));
}

async function hashPassword(password) {
  const salt = randomHex(16);
  const passwordHash = await derivePbkdf2Hex(password, salt);
  return { salt, passwordHash };
}

async function verifyPassword(password, expectedSalt, expectedHash) {
  const candidateHex = await derivePbkdf2Hex(password, expectedSalt);
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(candidateHex)),
    crypto.subtle.digest('SHA-256', enc.encode(expectedHash)),
  ]);
  return crypto.subtle.timingSafeEqual(a, b);
}

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}

function parseCookies(request) {
  const header = request.headers.get('Cookie') || '';
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

function buildCookieHeader(sid, isHttps, maxAgeSec) {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(sid)}`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

async function ensureBootstrap(env) {
  const existingUser = await env.DB.prepare('SELECT id FROM users LIMIT 1').first();
  if (!existingUser) {
    const initialPw = env.INITIAL_ADMIN_PASSWORD;
    if (!initialPw || String(initialPw).length < 6) {
      throw new Error('INITIAL_ADMIN_PASSWORD secret is required to initialize the first Admin account.');
    }
    const { salt, passwordHash } = await hashPassword(initialPw);
    await env.DB.prepare(
      `INSERT OR IGNORE INTO users (id, username, name, role, salt, password_hash, must_change_password, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind('usr_admin', 'admin', 'Managing Director', 'Admin', salt, passwordHash, 1, new Date().toISOString())
      .run();
  }

  const existingState = await env.DB.prepare('SELECT id FROM app_state WHERE id = ?').bind('main').first();
  if (!existingState) {
    const blank = createBlankState();
    await env.DB.prepare(
      'INSERT OR IGNORE INTO app_state (id, payload_json, updated_at, updated_by) VALUES (?, ?, ?, ?)'
    )
      .bind('main', JSON.stringify(blank), blank.meta.updatedAt, 'system')
      .run();
  }
}

async function readAppState(env) {
  const row = await env.DB.prepare('SELECT payload_json FROM app_state WHERE id = ?').bind('main').first();
  return row ? JSON.parse(row.payload_json) : createBlankState();
}

async function saveAppState(env, incoming, updatedBy) {
  const nowIso = new Date().toISOString();
  const next = {
    ...incoming,
    meta: {
      ...(incoming.meta || {}),
      company: 'Welmox International',
      motto: 'From today onwards, every rupee and every order will be tracked.',
      currency: 'INR',
      updatedAt: nowIso,
    },
  };
  const jsonStr = JSON.stringify(next);
  const today = nowIso.slice(0, 10);

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO app_state (id, payload_json, updated_at, updated_by)
       VALUES ('main', ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at, updated_by = excluded.updated_by`
    ).bind(jsonStr, nowIso, updatedBy),
    env.DB.prepare(
      `INSERT INTO app_backups (backup_date, payload_json, created_at)
       VALUES (?, ?, ?)
       ON CONFLICT(backup_date) DO UPDATE SET payload_json = excluded.payload_json, created_at = excluded.created_at`
    ).bind(today, jsonStr, nowIso),
  ]);

  return next;
}

async function getActiveSession(request, env, ctx) {
  const cookies = parseCookies(request);
  const sid = cookies[SESSION_COOKIE];
  if (!sid) return null;

  const row = await env.DB.prepare(
    'SELECT sid, user_id, username, name, role, expires_at FROM sessions WHERE sid = ?'
  )
    .bind(sid)
    .first();

  if (!row) return null;
  const now = Date.now();
  if (now > Number(row.expires_at)) {
    ctx.waitUntil(env.DB.prepare('DELETE FROM sessions WHERE sid = ?').bind(sid).run());
    return null;
  }

  const newExpiry = now + SESSION_TTL_MS;
  ctx.waitUntil(
    env.DB.prepare('UPDATE sessions SET expires_at = ? WHERE sid = ?').bind(newExpiry, sid).run()
  );

  return row;
}

async function handleApi(request, env, ctx, url) {
  const pathname = url.pathname;
  const isHttps = url.protocol === 'https:';
  const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown';

  if (pathname === '/api/health' && request.method === 'GET') {
    return jsonResponse({ ok: true, service: 'Welmox Finance & Accounts (Cloudflare D1)' });
  }

  await ensureBootstrap(env);

  if (pathname === '/api/login' && request.method === 'POST') {
    const now = Date.now();
    const attempt = await env.DB.prepare(
      'SELECT ip, count, first_attempt, blocked_until FROM login_attempts WHERE ip = ?'
    )
      .bind(clientIp)
      .first();

    if (attempt && Number(attempt.blocked_until) > now) {
      const retrySec = Math.ceil((Number(attempt.blocked_until) - now) / 1000);
      return jsonResponse(
        { ok: false, error: `Too many failed attempts. Wait ${retrySec}s and try again.` },
        429
      );
    }

    const body = await request.json();
    const cleanUser = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');

    const user = await env.DB.prepare(
      'SELECT id, username, name, role, salt, password_hash, must_change_password FROM users WHERE LOWER(username) = ?'
    )
      .bind(cleanUser)
      .first();

    const valid = user ? await verifyPassword(password, user.salt, user.password_hash) : false;
    if (!valid) {
      const resetWindow = !attempt || now - Number(attempt.first_attempt) > 5 * 60 * 1000;
      const nextCount = resetWindow ? 1 : Number(attempt.count) + 1;
      const firstAttempt = resetWindow ? now : Number(attempt.first_attempt);
      const blockedUntil = nextCount >= 5 ? now + 60 * 1000 : 0;
      await env.DB.prepare(
        `INSERT INTO login_attempts (ip, count, first_attempt, blocked_until)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(ip) DO UPDATE SET count = excluded.count, first_attempt = excluded.first_attempt, blocked_until = excluded.blocked_until`
      )
        .bind(clientIp, blockedUntil ? 0 : nextCount, firstAttempt, blockedUntil)
        .run();

      return jsonResponse({ ok: false, error: 'Invalid Login ID or Password.' }, 401);
    }

    await env.DB.prepare('DELETE FROM login_attempts WHERE ip = ?').bind(clientIp).run();

    const sid = randomHex(32);
    const expiresAt = now + SESSION_TTL_MS;
    await env.DB.prepare(
      `INSERT INTO sessions (sid, user_id, username, name, role, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(sid, user.id, user.username, user.name, user.role, expiresAt, new Date().toISOString())
      .run();

    ctx.waitUntil(env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now).run());

    return jsonResponse(
      {
        ok: true,
        user: {
          username: user.username,
          name: user.name,
          role: user.role,
          mustChangePassword: Boolean(user.must_change_password),
        },
      },
      200,
      { 'Set-Cookie': buildCookieHeader(sid, isHttps, Math.floor(SESSION_TTL_MS / 1000)) }
    );
  }

  if (pathname === '/api/logout' && request.method === 'POST') {
    const cookies = parseCookies(request);
    const sid = cookies[SESSION_COOKIE];
    if (sid) {
      await env.DB.prepare('DELETE FROM sessions WHERE sid = ?').bind(sid).run();
    }
    return jsonResponse({ ok: true }, 200, { 'Set-Cookie': buildCookieHeader('', isHttps, 0) });
  }

  const sess = await getActiveSession(request, env, ctx);
  if (!sess) {
    return jsonResponse({ ok: false, authenticated: false, error: 'Authentication required' }, 401);
  }

  if (pathname === '/api/auth/me' && request.method === 'GET') {
    const user = await env.DB.prepare(
      'SELECT username, name, role, must_change_password FROM users WHERE id = ?'
    )
      .bind(sess.user_id)
      .first();
    if (!user) return jsonResponse({ authenticated: false }, 401);
    return jsonResponse({
      authenticated: true,
      user: {
        username: user.username,
        name: user.name,
        role: user.role,
        mustChangePassword: Boolean(user.must_change_password),
      },
    });
  }

  if (pathname === '/api/auth/change-password' && request.method === 'POST') {
    const { currentPassword, newPassword, newUsername } = await request.json();
    if (!newPassword || String(newPassword).length < 6) {
      return jsonResponse({ ok: false, error: 'New password must be at least 6 characters.' }, 400);
    }
    const user = await env.DB.prepare(
      'SELECT id, username, salt, password_hash FROM users WHERE id = ?'
    )
      .bind(sess.user_id)
      .first();

    if (!user || !(await verifyPassword(currentPassword || '', user.salt, user.password_hash))) {
      return jsonResponse({ ok: false, error: 'Current password is incorrect.' }, 400);
    }

    let finalUsername = user.username;
    if (newUsername && String(newUsername).trim()) {
      const desired = String(newUsername).trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,24}$/.test(desired)) {
        return jsonResponse(
          { ok: false, error: 'Login ID must be 3–24 characters (letters, numbers, . _ -).' },
          400
        );
      }
      const clash = await env.DB.prepare(
        'SELECT id FROM users WHERE LOWER(username) = ? AND id != ?'
      )
        .bind(desired, user.id)
        .first();
      if (clash) return jsonResponse({ ok: false, error: 'That Login ID is already in use.' }, 400);
      finalUsername = desired;
    }

    const { salt, passwordHash } = await hashPassword(newPassword);
    await env.DB.prepare(
      'UPDATE users SET username = ?, salt = ?, password_hash = ?, must_change_password = 0 WHERE id = ?'
    )
      .bind(finalUsername, salt, passwordHash, user.id)
      .run();

    await env.DB.prepare('UPDATE sessions SET username = ? WHERE user_id = ?')
      .bind(finalUsername, user.id)
      .run();

    return jsonResponse({ ok: true, username: finalUsername });
  }

  if (pathname === '/api/auth/users' && request.method === 'GET') {
    if (sess.role !== 'Admin') return jsonResponse({ ok: false, error: 'Admin access required' }, 403);
    const { results } = await env.DB.prepare(
      'SELECT id, username, name, role, created_at as createdAt FROM users ORDER BY created_at ASC'
    ).all();
    return jsonResponse({ users: results || [] });
  }

  if (pathname === '/api/auth/users' && request.method === 'POST') {
    if (sess.role !== 'Admin') return jsonResponse({ ok: false, error: 'Admin access required' }, 403);
    const { username, name, role, password } = await request.json();
    const cleanUser = String(username || '').trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,24}$/.test(cleanUser)) {
      return jsonResponse(
        { ok: false, error: 'Login ID must be 3–24 characters (letters, numbers, . _ -).' },
        400
      );
    }
    if (!password || String(password).length < 6) {
      return jsonResponse({ ok: false, error: 'Password must be at least 6 characters.' }, 400);
    }
    const existing = await env.DB.prepare('SELECT id FROM users WHERE LOWER(username) = ?')
      .bind(cleanUser)
      .first();
    if (existing) return jsonResponse({ ok: false, error: 'Login ID already exists.' }, 400);

    const allowedRoles = ['Admin', 'Accounts', 'Staff'];
    const normalizedRole = allowedRoles.includes(role) ? role : 'Staff';
    const { salt, passwordHash } = await hashPassword(password);
    await env.DB.prepare(
      `INSERT INTO users (id, username, name, role, salt, password_hash, must_change_password, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?)`
    )
      .bind(
        `usr_${crypto.randomUUID()}`,
        cleanUser,
        String(name || cleanUser).trim(),
        normalizedRole,
        salt,
        passwordHash,
        new Date().toISOString()
      )
      .run();

    return jsonResponse({ ok: true });
  }

  if (pathname.startsWith('/api/auth/users/') && request.method === 'DELETE') {
    if (sess.role !== 'Admin') return jsonResponse({ ok: false, error: 'Admin access required' }, 403);
    const targetUsername = decodeURIComponent(pathname.replace('/api/auth/users/', '')).toLowerCase();
    if (targetUsername === String(sess.username).toLowerCase()) {
      return jsonResponse({ ok: false, error: 'You cannot delete your own active login.' }, 400);
    }
    await env.DB.prepare('DELETE FROM users WHERE LOWER(username) = ?').bind(targetUsername).run();
    await env.DB.prepare('DELETE FROM sessions WHERE LOWER(username) = ?').bind(targetUsername).run();
    return jsonResponse({ ok: true });
  }

  // Dedicated Staff Operations API (allowed for Staff, Accounts, Admin; no exposure of bank/loans/equity/salaries)
  if (pathname === '/api/staff/overview' && request.method === 'GET') {
    const state = await readAppState(env);
    const orders = state.orders || [];
    const problems = state.problems || [];
    const vouchers = (state.transactions || [])
      .filter((t) => t.source === 'staff-portal' || t.submittedBy || t.accountId === 'cash')
      .slice(0, 60)
      .map((t) => ({
        id: t.id,
        date: t.date,
        type: t.type,
        accountId: t.accountId,
        accountLabel: t.accountLabel,
        amount: t.amount,
        party: t.party,
        note: t.note,
        submittedBy: t.submittedBy || '',
        submittedName: t.submittedName || '',
      }));

    return jsonResponse({
      orders,
      vouchers,
      problems,
      stats: {
        totalOrders: orders.length,
        pendingProduction: orders.filter((o) => o.productionStatus !== 'Completed').length,
        pendingDispatch: orders.filter((o) => o.dispatchStatus !== 'Delivered').length,
        openIssues: problems.filter((p) => p.status !== 'Resolved').length,
        vouchersLogged: vouchers.length,
      },
    });
  }

  if (pathname === '/api/staff/orders' && request.method === 'POST') {
    const body = await request.json();
    const clientName = String(body.clientName || '').trim();
    if (!clientName) return jsonResponse({ ok: false, error: 'Client name is required.' }, 400);
    const state = await readAppState(env);
    state.orders = state.orders || [];
    const nextNo = `WMX-${101 + state.orders.length}`;
    const order = {
      id: `ord_${Date.now()}_${randomHex(3)}`,
      orderNo: String(body.orderNo || nextNo).trim(),
      clientName,
      orderValue: Math.max(0, Number(body.orderValue) || 0),
      advanceReceived: Math.max(0, Number(body.advanceReceived) || 0),
      productionStatus: ['Not Started', 'In Progress', 'Quality Check', 'Completed'].includes(body.productionStatus)
        ? body.productionStatus
        : 'Not Started',
      dispatchStatus: ['Pending', 'Packed', 'Dispatched', 'Delivered'].includes(body.dispatchStatus)
        ? body.dispatchStatus
        : 'Pending',
      dueDate: String(body.dueDate || new Date().toISOString().slice(0, 10)),
      notes: String(body.notes || '').trim(),
      updatedBy: sess.username,
    };
    state.orders.unshift(order);
    await saveAppState(env, state, sess.username);
    return jsonResponse({ ok: true, order });
  }

  if (pathname.startsWith('/api/staff/orders/') && request.method === 'PATCH') {
    const orderId = decodeURIComponent(pathname.replace('/api/staff/orders/', ''));
    const body = await request.json();
    const state = await readAppState(env);
    const order = (state.orders || []).find((o) => o.id === orderId);
    if (!order) return jsonResponse({ ok: false, error: 'Order not found.' }, 404);

    if (body.productionStatus && ['Not Started', 'In Progress', 'Quality Check', 'Completed'].includes(body.productionStatus)) {
      order.productionStatus = body.productionStatus;
    }
    if (body.dispatchStatus && ['Pending', 'Packed', 'Dispatched', 'Delivered'].includes(body.dispatchStatus)) {
      order.dispatchStatus = body.dispatchStatus;
    }
    if (typeof body.notes === 'string') {
      order.notes = body.notes.trim();
    }
    if (body.advanceReceived !== undefined) {
      order.advanceReceived = Math.max(0, Number(body.advanceReceived) || 0);
    }
    order.updatedBy = sess.username;
    await saveAppState(env, state, sess.username);
    return jsonResponse({ ok: true, order });
  }

  if (pathname === '/api/staff/transactions' && request.method === 'POST') {
    const body = await request.json();
    const type = body.type === 'Inflow' ? 'Inflow' : 'Outflow';
    const accountId = body.accountId === 'bank' ? 'bank' : 'cash';
    const amount = Math.max(0, Number(body.amount) || 0);
    const party = String(body.party || '').trim();
    if (amount <= 0 || !party) {
      return jsonResponse({ ok: false, error: 'Valid amount and party/purpose are required.' }, 400);
    }

    const state = await readAppState(env);
    state.financialPosition = state.financialPosition || [];
    state.transactions = state.transactions || [];
    const acc = state.financialPosition.find((p) => p.id === accountId);
    if (acc) {
      acc.amount =
        type === 'Inflow'
          ? (Number(acc.amount) || 0) + amount
          : Math.max(0, (Number(acc.amount) || 0) - amount);
    }
    const entry = {
      id: `tx_${Date.now()}_${randomHex(3)}`,
      date: String(body.date || new Date().toISOString().slice(0, 10)),
      type,
      accountId,
      accountLabel: acc ? acc.label : accountId === 'bank' ? 'Bank & UPI Balance' : 'Cash in Hand',
      amount,
      party,
      note: String(body.note || '').trim(),
      submittedBy: sess.username,
      submittedName: sess.name,
      source: 'staff-portal',
    };
    state.transactions.unshift(entry);
    await saveAppState(env, state, sess.username);
    return jsonResponse({ ok: true, entry });
  }

  if (pathname === '/api/staff/problems' && request.method === 'POST') {
    const body = await request.json();
    const issue = String(body.issue || '').trim();
    if (!issue) return jsonResponse({ ok: false, error: 'Issue description is required.' }, 400);
    const state = await readAppState(env);
    state.problems = state.problems || [];
    const problem = {
      id: `prob_${Date.now()}_${randomHex(3)}`,
      issue,
      category: String(body.category || 'Operations').trim(),
      priority: ['High', 'Medium', 'Low'].includes(body.priority) ? body.priority : 'Medium',
      solution: String(body.solution || '').trim(),
      actionPlan: String(body.actionPlan || '').trim(),
      owner: String(body.owner || sess.name).trim(),
      targetDate: String(body.targetDate || new Date().toISOString().slice(0, 10)),
      status: 'Open',
      reportedBy: sess.username,
    };
    state.problems.unshift(problem);
    await saveAppState(env, state, sess.username);
    return jsonResponse({ ok: true, problem });
  }

  if (pathname.startsWith('/api/staff/problems/') && request.method === 'PATCH') {
    const probId = decodeURIComponent(pathname.replace('/api/staff/problems/', ''));
    const body = await request.json();
    const state = await readAppState(env);
    const problem = (state.problems || []).find((p) => p.id === probId);
    if (!problem) return jsonResponse({ ok: false, error: 'Issue not found.' }, 404);
    if (body.status && ['Open', 'In Progress', 'Resolved'].includes(body.status)) {
      problem.status = body.status;
    }
    if (typeof body.actionPlan === 'string') {
      problem.actionPlan = body.actionPlan.trim();
    }
    await saveAppState(env, state, sess.username);
    return jsonResponse({ ok: true, problem });
  }

  // Enforce strict Finance / Admin access below this point
  if (sess.role === 'Staff') {
    return jsonResponse({ ok: false, error: 'Finance / Admin access required. Use /staff portal.' }, 403);
  }

  if (pathname === '/api/security/status' && request.method === 'GET') {
    const countRow = await env.DB.prepare('SELECT COUNT(*) as total, MAX(backup_date) as latest FROM app_backups').first();
    return jsonResponse({
      encryption: 'Cloudflare HTTPS (TLS) + Cloudflare D1 Cloud Encryption',
      dataPath: 'Cloudflare D1 Cloud Database (welmox-finance-db)',
      backupCount: Number(countRow?.total || 0),
      latestBackup: countRow?.latest || null,
    });
  }

  if (pathname === '/api/data' && request.method === 'GET') {
    const state = await readAppState(env);
    return jsonResponse(state);
  }

  if (pathname === '/api/data' && request.method === 'PUT') {
    const incoming = await request.json();
    const next = await saveAppState(env, incoming, sess.username);
    return jsonResponse({ ok: true, updatedAt: next.meta.updatedAt });
  }

  if (pathname === '/api/reset' && request.method === 'POST') {
    if (sess.role !== 'Admin') return jsonResponse({ ok: false, error: 'Admin access required' }, 403);
    const body = await request.json().catch(() => ({}));
    const fresh = body.mode === 'demo' ? createDemoState() : createBlankState();
    const saved = await saveAppState(env, fresh, sess.username);
    return jsonResponse(saved);
  }

  if (pathname === '/api/admin/assets' && request.method === 'POST') {
    if (sess.role !== 'Admin') return jsonResponse({ ok: false, error: 'Admin access required' }, 403);
    const { path: assetPath, contentType, isBase64, body: assetBody } = await request.json();
    if (!assetPath || !String(assetPath).startsWith('/') || typeof assetBody !== 'string') {
      return jsonResponse({ ok: false, error: 'Invalid asset payload' }, 400);
    }
    await env.DB.prepare(
      `INSERT OR REPLACE INTO app_assets (path, content_type, is_base64, body) VALUES (?, ?, ?, ?)`
    )
      .bind(
        String(assetPath),
        String(contentType || 'application/octet-stream'),
        isBase64 ? 1 : 0,
        assetBody
      )
      .run();
    return jsonResponse({ ok: true, path: assetPath, length: assetBody.length });
  }

  return jsonResponse({ ok: false, error: 'Unknown API endpoint' }, 404);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith('/api/')) {
        return await handleApi(request, env, ctx, url);
      }
      if (env.ASSETS) {
        return await env.ASSETS.fetch(request);
      }
      const assetPath =
        url.pathname === '/'
          ? '/index.html'
          : url.pathname === '/staff' || url.pathname === '/staff/'
            ? '/staff.html'
            : url.pathname;
      const asset = await env.DB.prepare(
        'SELECT content_type, body, is_base64 FROM app_assets WHERE path = ?'
      )
        .bind(assetPath)
        .first();
      if (!asset) {
        return new Response('Not found', { status: 404 });
      }
      if (asset.is_base64) {
        const bin = atob(asset.body);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new Response(bytes, {
          headers: {
            'Content-Type': asset.content_type,
            'Cache-Control': 'public, max-age=86400',
          },
        });
      }
      return new Response(asset.body, {
        headers: {
          'Content-Type': asset.content_type,
          'Cache-Control': 'public, max-age=300',
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(JSON.stringify({ message: 'worker error', path: url.pathname, error: msg }));
      return jsonResponse({ ok: false, error: 'Internal server error' }, 500);
    }
  },
};

import http from 'node:http';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const DATA_FILE = path.join(DATA_DIR, 'welmox-data.json');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const KEY_FILE = path.join(DATA_DIR, '.secret.key');
const PORT = Number(process.env.PORT || 3000);
const SESSION_COOKIE = 'welmox_sid';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

const sessions = new Map();
const loginAttempts = new Map();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function getCurrentMonthKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function createBlankState() {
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

export function createDemoState() {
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

// Crypto helpers (AES-256-GCM at rest + scrypt password hashing)
async function getEncryptionKey() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const hex = (await fs.readFile(KEY_FILE, 'utf8')).trim();
    if (hex.length === 64) return Buffer.from(hex, 'hex');
  } catch {
    // create key below
  }
  const key = crypto.randomBytes(32);
  await fs.writeFile(KEY_FILE, key.toString('hex'), { encoding: 'utf8', mode: 0o600 });
  return key;
}

async function encryptPayload(obj) {
  const key = await getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = JSON.stringify(obj);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return JSON.stringify(
    {
      encrypted: true,
      alg: 'aes-256-gcm',
      iv: iv.toString('hex'),
      tag: tag.toString('hex'),
      data: encrypted.toString('hex'),
    },
    null,
    2
  );
}

async function decryptPayload(rawText) {
  const parsed = JSON.parse(rawText);
  if (parsed && parsed.encrypted === true && parsed.alg === 'aes-256-gcm') {
    const key = await getEncryptionKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(parsed.iv, 'hex'));
    decipher.setAuthTag(Buffer.from(parsed.tag, 'hex'));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(parsed.data, 'hex')),
      decipher.final(),
    ]);
    return JSON.parse(dec.toString('utf8'));
  }
  return parsed;
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return { salt, passwordHash: derived };
}

function verifyPassword(password, user) {
  const derived = crypto.scryptSync(String(password), user.salt, 64);
  const expected = Buffer.from(user.passwordHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

async function ensureUsersFile() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(USERS_FILE);
  } catch {
    const initialPw =
      process.env.WELMOX_ADMIN_PASSWORD || crypto.randomBytes(9).toString('base64url');
    const { salt, passwordHash } = hashPassword(initialPw);
    const initialUsers = {
      users: [
        {
          id: 'usr_admin',
          username: 'admin',
          name: 'Managing Director',
          role: 'Admin',
          salt,
          passwordHash,
          mustChangePassword: true,
          createdAt: new Date().toISOString(),
        },
      ],
    };
    await fs.writeFile(USERS_FILE, JSON.stringify(initialUsers, null, 2), 'utf8');
    if (!process.env.WELMOX_ADMIN_PASSWORD) {
      const setupNote = path.join(DATA_DIR, '.initial-admin-password.txt');
      await fs.writeFile(
        setupNote,
        `Initial Admin Login ID: admin\nInitial Password: ${initialPw}\nChange this inside Security & Users after signing in, then delete this file.\n`,
        'utf8'
      );
      console.log(`Initial admin password generated and saved to ${setupNote}`);
    }
  }
}

async function readUsers() {
  await ensureUsersFile();
  const raw = await fs.readFile(USERS_FILE, 'utf8');
  return JSON.parse(raw);
}

async function writeUsers(usersObj) {
  await ensureUsersFile();
  const tmpFile = path.join(DATA_DIR, `users.${Date.now()}.tmp`);
  await fs.writeFile(tmpFile, JSON.stringify(usersObj, null, 2), 'utf8');
  await fs.rename(tmpFile, USERS_FILE);
}

async function ensureDataFile() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(BACKUP_DIR, { recursive: true });
  try {
    await fs.access(DATA_FILE);
  } catch {
    const initial = createBlankState();
    const enc = await encryptPayload(initial);
    await fs.writeFile(DATA_FILE, enc, 'utf8');
  }
}

async function readData() {
  await ensureDataFile();
  const raw = await fs.readFile(DATA_FILE, 'utf8');
  return decryptPayload(raw);
}

async function writeData(payload) {
  await ensureDataFile();
  const next = {
    ...payload,
    meta: {
      ...(payload.meta || {}),
      company: 'Welmox International',
      motto: 'From today onwards, every rupee and every order will be tracked.',
      currency: 'INR',
      updatedAt: new Date().toISOString(),
    },
  };
  const encryptedContent = await encryptPayload(next);
  const tmpFile = path.join(DATA_DIR, `welmox-data.${Date.now()}.tmp`);
  await fs.writeFile(tmpFile, encryptedContent, 'utf8');
  await fs.rename(tmpFile, DATA_FILE);

  // Daily encrypted rolling backup
  const today = new Date().toISOString().slice(0, 10);
  const backupFile = path.join(BACKUP_DIR, `welmox-backup-${today}.json`);
  await fs.writeFile(backupFile, encryptedContent, 'utf8');

  return next;
}

// Auth & cookie helpers
function parseCookies(req) {
  const header = req.headers.cookie || '';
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

function getSession(req) {
  const cookies = parseCookies(req);
  const sid = cookies[SESSION_COOKIE];
  if (!sid) return null;
  const sess = sessions.get(sid);
  if (!sess) return null;
  if (Date.now() > sess.expiresAt) {
    sessions.delete(sid);
    return null;
  }
  sess.expiresAt = Date.now() + SESSION_TTL_MS;
  return { sid, ...sess };
}

function setSessionCookie(res, sid) {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${encodeURIComponent(sid)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`
  );
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`);
}

function sendJson(res, statusCode, body) {
  const json = JSON.stringify(body);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(json);
}

async function readRequestBody(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > 5 * 1024 * 1024) throw new Error('Payload too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function checkRateLimit(ip) {
  const now = Date.now();
  const rec = loginAttempts.get(ip);
  if (!rec) return { blocked: false };
  if (rec.blockedUntil && now < rec.blockedUntil) {
    return { blocked: true, retrySec: Math.ceil((rec.blockedUntil - now) / 1000) };
  }
  if (now - rec.firstAttempt > 5 * 60 * 1000) {
    loginAttempts.delete(ip);
    return { blocked: false };
  }
  return { blocked: false };
}

function recordFailedLogin(ip) {
  const now = Date.now();
  const rec = loginAttempts.get(ip) || { count: 0, firstAttempt: now, blockedUntil: 0 };
  rec.count += 1;
  if (rec.count >= 5) {
    rec.blockedUntil = now + 60 * 1000;
    rec.count = 0;
  }
  loginAttempts.set(ip, rec);
}

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url || '/', `http://localhost:${PORT}`);
    const pathname = decodeURIComponent(reqUrl.pathname);
    const clientIp = req.socket?.remoteAddress || 'local';

    if (pathname === '/api/health' && req.method === 'GET') {
      return sendJson(res, 200, { ok: true, service: 'Welmox Finance & Accounts' });
    }

    // Auth endpoints
    if (pathname === '/api/login' && req.method === 'POST') {
      const limit = checkRateLimit(clientIp);
      if (limit.blocked) {
        return sendJson(res, 429, {
          ok: false,
          error: `Too many failed attempts. Please wait ${limit.retrySec}s and try again.`,
        });
      }
      const bodyStr = await readRequestBody(req);
      const { username, password } = JSON.parse(bodyStr || '{}');
      const cleanUser = String(username || '').trim().toLowerCase();
      const usersDoc = await readUsers();
      const user = usersDoc.users.find((u) => u.username.toLowerCase() === cleanUser);

      if (!user || !verifyPassword(password || '', user)) {
        recordFailedLogin(clientIp);
        return sendJson(res, 401, { ok: false, error: 'Invalid Login ID or Password.' });
      }

      loginAttempts.delete(clientIp);
      const sid = crypto.randomBytes(32).toString('hex');
      const sessionData = {
        userId: user.id,
        username: user.username,
        name: user.name,
        role: user.role,
        mustChangePassword: Boolean(user.mustChangePassword),
        expiresAt: Date.now() + SESSION_TTL_MS,
      };
      sessions.set(sid, sessionData);
      setSessionCookie(res, sid);
      return sendJson(res, 200, {
        ok: true,
        user: {
          username: user.username,
          name: user.name,
          role: user.role,
          mustChangePassword: Boolean(user.mustChangePassword),
        },
      });
    }

    if (pathname === '/api/logout' && req.method === 'POST') {
      const sess = getSession(req);
      if (sess) sessions.delete(sess.sid);
      clearSessionCookie(res);
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === '/api/auth/me' && req.method === 'GET') {
      const sess = getSession(req);
      if (!sess) return sendJson(res, 401, { authenticated: false });
      const usersDoc = await readUsers();
      const user = usersDoc.users.find((u) => u.id === sess.userId);
      if (!user) return sendJson(res, 401, { authenticated: false });
      return sendJson(res, 200, {
        authenticated: true,
        user: {
          username: user.username,
          name: user.name,
          role: user.role,
          mustChangePassword: Boolean(user.mustChangePassword),
        },
      });
    }

    // Protected API routes
    if (pathname.startsWith('/api/')) {
      const sess = getSession(req);
      if (!sess) {
        return sendJson(res, 401, { ok: false, error: 'Authentication required' });
      }

      if (pathname === '/api/auth/change-password' && req.method === 'POST') {
        const bodyStr = await readRequestBody(req);
        const { currentPassword, newPassword, newUsername } = JSON.parse(bodyStr || '{}');
        if (!newPassword || String(newPassword).length < 6) {
          return sendJson(res, 400, { ok: false, error: 'New password must be at least 6 characters.' });
        }
        const usersDoc = await readUsers();
        const user = usersDoc.users.find((u) => u.id === sess.userId);
        if (!user || !verifyPassword(currentPassword || '', user)) {
          return sendJson(res, 400, { ok: false, error: 'Current password is incorrect.' });
        }
        if (newUsername && String(newUsername).trim()) {
          const desired = String(newUsername).trim().toLowerCase();
          if (!/^[a-z0-9._-]{3,24}$/.test(desired)) {
            return sendJson(res, 400, { ok: false, error: 'Login ID must be 3–24 characters (letters, numbers, . _ -).' });
          }
          const clash = usersDoc.users.find((u) => u.username.toLowerCase() === desired && u.id !== user.id);
          if (clash) return sendJson(res, 400, { ok: false, error: 'That Login ID is already in use.' });
          user.username = desired;
          sess.username = desired;
        }
        const { salt, passwordHash } = hashPassword(newPassword);
        user.salt = salt;
        user.passwordHash = passwordHash;
        user.mustChangePassword = false;
        await writeUsers(usersDoc);
        return sendJson(res, 200, { ok: true, username: user.username });
      }

      if (pathname === '/api/auth/users' && req.method === 'GET') {
        if (sess.role !== 'Admin') return sendJson(res, 403, { ok: false, error: 'Admin access required' });
        const usersDoc = await readUsers();
        const safeUsers = usersDoc.users.map((u) => ({
          id: u.id,
          username: u.username,
          name: u.name,
          role: u.role,
          createdAt: u.createdAt,
        }));
        return sendJson(res, 200, { users: safeUsers });
      }

      if (pathname === '/api/auth/users' && req.method === 'POST') {
        if (sess.role !== 'Admin') return sendJson(res, 403, { ok: false, error: 'Admin access required' });
        const bodyStr = await readRequestBody(req);
        const { username, name, role, password } = JSON.parse(bodyStr || '{}');
        const cleanUser = String(username || '').trim().toLowerCase();
        if (!/^[a-z0-9._-]{3,24}$/.test(cleanUser)) {
          return sendJson(res, 400, { ok: false, error: 'Login ID must be 3–24 characters (letters, numbers, . _ -).' });
        }
        if (!password || String(password).length < 6) {
          return sendJson(res, 400, { ok: false, error: 'Password must be at least 6 characters.' });
        }
        const usersDoc = await readUsers();
        if (usersDoc.users.some((u) => u.username.toLowerCase() === cleanUser)) {
          return sendJson(res, 400, { ok: false, error: 'Login ID already exists.' });
        }
        const allowedRoles = ['Admin', 'Accounts', 'Staff'];
        const normalizedRole = allowedRoles.includes(role) ? role : 'Staff';
        const { salt, passwordHash } = hashPassword(password);
        usersDoc.users.push({
          id: `usr_${Date.now()}`,
          username: cleanUser,
          name: String(name || cleanUser).trim(),
          role: normalizedRole,
          salt,
          passwordHash,
          mustChangePassword: false,
          createdAt: new Date().toISOString(),
        });
        await writeUsers(usersDoc);
        return sendJson(res, 200, { ok: true });
      }

      if (pathname.startsWith('/api/auth/users/') && req.method === 'DELETE') {
        if (sess.role !== 'Admin') return sendJson(res, 403, { ok: false, error: 'Admin access required' });
        const targetUsername = decodeURIComponent(pathname.replace('/api/auth/users/', '')).toLowerCase();
        if (targetUsername === sess.username.toLowerCase()) {
          return sendJson(res, 400, { ok: false, error: 'You cannot delete your own active login.' });
        }
        const usersDoc = await readUsers();
        usersDoc.users = usersDoc.users.filter((u) => u.username.toLowerCase() !== targetUsername);
        await writeUsers(usersDoc);
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/staff/overview' && req.method === 'GET') {
        const state = await readData();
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
        return sendJson(res, 200, {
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

      if (pathname === '/api/staff/orders' && req.method === 'POST') {
        const body = JSON.parse((await readRequestBody(req)) || '{}');
        const clientName = String(body.clientName || '').trim();
        if (!clientName) return sendJson(res, 400, { ok: false, error: 'Client name is required.' });
        const state = await readData();
        state.orders = state.orders || [];
        const nextNo = `WMX-${101 + state.orders.length}`;
        const order = {
          id: `ord_${Date.now()}`,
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
        await writeData(state);
        return sendJson(res, 200, { ok: true, order });
      }

      if (pathname.startsWith('/api/staff/orders/') && req.method === 'PATCH') {
        const orderId = decodeURIComponent(pathname.replace('/api/staff/orders/', ''));
        const body = JSON.parse((await readRequestBody(req)) || '{}');
        const state = await readData();
        const order = (state.orders || []).find((o) => o.id === orderId);
        if (!order) return sendJson(res, 404, { ok: false, error: 'Order not found.' });
        if (body.productionStatus && ['Not Started', 'In Progress', 'Quality Check', 'Completed'].includes(body.productionStatus)) {
          order.productionStatus = body.productionStatus;
        }
        if (body.dispatchStatus && ['Pending', 'Packed', 'Dispatched', 'Delivered'].includes(body.dispatchStatus)) {
          order.dispatchStatus = body.dispatchStatus;
        }
        if (typeof body.notes === 'string') order.notes = body.notes.trim();
        if (body.advanceReceived !== undefined) order.advanceReceived = Math.max(0, Number(body.advanceReceived) || 0);
        order.updatedBy = sess.username;
        await writeData(state);
        return sendJson(res, 200, { ok: true, order });
      }

      if (pathname === '/api/staff/transactions' && req.method === 'POST') {
        const body = JSON.parse((await readRequestBody(req)) || '{}');
        const type = body.type === 'Inflow' ? 'Inflow' : 'Outflow';
        const accountId = body.accountId === 'bank' ? 'bank' : 'cash';
        const amount = Math.max(0, Number(body.amount) || 0);
        const party = String(body.party || '').trim();
        if (amount <= 0 || !party) return sendJson(res, 400, { ok: false, error: 'Valid amount and party/purpose required.' });
        const state = await readData();
        state.financialPosition = state.financialPosition || [];
        state.transactions = state.transactions || [];
        const acc = state.financialPosition.find((p) => p.id === accountId);
        if (acc) {
          acc.amount = type === 'Inflow' ? (Number(acc.amount) || 0) + amount : Math.max(0, (Number(acc.amount) || 0) - amount);
        }
        const entry = {
          id: `tx_${Date.now()}`,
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
        await writeData(state);
        return sendJson(res, 200, { ok: true, entry });
      }

      if (pathname === '/api/staff/problems' && req.method === 'POST') {
        const body = JSON.parse((await readRequestBody(req)) || '{}');
        const issue = String(body.issue || '').trim();
        if (!issue) return sendJson(res, 400, { ok: false, error: 'Issue description required.' });
        const state = await readData();
        state.problems = state.problems || [];
        const problem = {
          id: `prob_${Date.now()}`,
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
        await writeData(state);
        return sendJson(res, 200, { ok: true, problem });
      }

      if (pathname.startsWith('/api/staff/problems/') && req.method === 'PATCH') {
        const probId = decodeURIComponent(pathname.replace('/api/staff/problems/', ''));
        const body = JSON.parse((await readRequestBody(req)) || '{}');
        const state = await readData();
        const problem = (state.problems || []).find((p) => p.id === probId);
        if (!problem) return sendJson(res, 404, { ok: false, error: 'Issue not found.' });
        if (body.status && ['Open', 'In Progress', 'Resolved'].includes(body.status)) problem.status = body.status;
        if (typeof body.actionPlan === 'string') problem.actionPlan = body.actionPlan.trim();
        await writeData(state);
        return sendJson(res, 200, { ok: true, problem });
      }

      if (sess.role === 'Staff') {
        return sendJson(res, 403, { ok: false, error: 'Finance / Admin access required. Use /staff portal.' });
      }

      if (pathname === '/api/security/status' && req.method === 'GET') {
        await ensureDataFile();
        const backups = (await fs.readdir(BACKUP_DIR)).filter((f) => f.endsWith('.json')).sort();
        return sendJson(res, 200, {
          encryption: 'AES-256-GCM (Encrypted on disk)',
          dataPath: DATA_FILE,
          backupDir: BACKUP_DIR,
          backupCount: backups.length,
          latestBackup: backups[backups.length - 1] || null,
        });
      }

      if (pathname === '/api/data' && req.method === 'GET') {
        const data = await readData();
        return sendJson(res, 200, data);
      }

      if (pathname === '/api/data' && req.method === 'PUT') {
        const bodyStr = await readRequestBody(req);
        const parsed = JSON.parse(bodyStr);
        const saved = await writeData(parsed);
        return sendJson(res, 200, { ok: true, updatedAt: saved.meta.updatedAt });
      }

      if (pathname === '/api/reset' && req.method === 'POST') {
        if (sess.role !== 'Admin') return sendJson(res, 403, { ok: false, error: 'Admin access required' });
        const bodyStr = await readRequestBody(req);
        const { mode } = bodyStr ? JSON.parse(bodyStr) : { mode: 'blank' };
        const fresh = mode === 'demo' ? createDemoState() : createBlankState();
        const saved = await writeData(fresh);
        return sendJson(res, 200, saved);
      }

      return sendJson(res, 404, { ok: false, error: 'Unknown API endpoint' });
    }

    // Static assets (index.html, staff.html, styles.css, app.js, staff.js, welmox-logo.jpg)
    const relativePath =
      pathname === '/'
        ? 'index.html'
        : pathname === '/staff' || pathname === '/staff/'
          ? 'staff.html'
          : pathname.replace(/^\/+/, '');
    const safePath = path.normalize(path.join(PUBLIC_DIR, relativePath));
    if (!safePath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403);
      return res.end('Forbidden');
    }

    try {
      const stat = await fs.stat(safePath);
      if (stat.isFile()) {
        const ext = path.extname(safePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';
        const fileData = await fs.readFile(safePath);
        res.writeHead(200, { 'Content-Type': contentType });
        return res.end(fileData);
      }
    } catch {
      // Fall through to 404
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  } catch (err) {
    console.error('Server error:', err);
    sendJson(res, 500, { ok: false, error: err.message || 'Internal Server Error' });
  }
});

server.listen(PORT, () => {
  console.log(`Welmox Finance & Accounts running at http://localhost:${PORT}`);
});

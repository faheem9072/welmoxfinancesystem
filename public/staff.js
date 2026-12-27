(() => {
  const VIEW_TITLES = {
    orders: 'Orders & Dispatch Queue',
    vouchers: 'Petty Cash & Daily Vouchers',
    problems: 'Assigned Tasks & Action Plan',
  };

  let staffData = null;
  let currentUser = null;
  let activeView = 'orders';

  function escapeHtml(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatINR(num) {
    const n = Number(num) || 0;
    const abs = Math.abs(n);
    const formatted = abs.toLocaleString('en-IN', { maximumFractionDigits: 0 });
    return n < 0 ? `-₹${formatted}` : `₹${formatted}`;
  }

  function todayISO() {
    return new Date().toISOString().slice(0, 10);
  }

  function toast(message) {
    const container = document.getElementById('toastContainer');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  function setSyncState(status, text) {
    const box = document.getElementById('syncStatus');
    const dot = box.querySelector('.sync-dot');
    const label = document.getElementById('syncText');
    dot.classList.toggle('saving', status === 'saving');
    label.textContent = text;
  }

  function statusBadge(text) {
    const map = {
      'Not Started': 'badge-slate',
      'In Progress': 'badge-blue',
      'Quality Check': 'badge-amber',
      Completed: 'badge-green',
      Pending: 'badge-amber',
      Packed: 'badge-blue',
      Dispatched: 'badge-blue',
      Delivered: 'badge-green',
      Open: 'badge-red',
      Resolved: 'badge-green',
      High: 'badge-red',
      Medium: 'badge-amber',
      Low: 'badge-blue',
      Inflow: 'badge-green',
      Outflow: 'badge-red',
    };
    return `<span class="badge ${map[text] || 'badge-slate'}">${escapeHtml(text)}</span>`;
  }

  function showAuthScreen(message = '') {
    staffData = null;
    currentUser = null;
    document.getElementById('appShell').classList.add('hidden');
    document.getElementById('authScreen').classList.remove('hidden');
    const errEl = document.getElementById('loginError');
    if (message) {
      errEl.textContent = message;
      errEl.classList.remove('hidden');
    } else {
      errEl.classList.add('hidden');
    }
    document.getElementById('loginPassword').value = '';
    document.getElementById('loginUsername').focus();
  }

  function showAppShell(user) {
    currentUser = user;
    document.getElementById('authScreen').classList.add('hidden');
    document.getElementById('appShell').classList.remove('hidden');
    document.getElementById('currentUserName').textContent = `${user.name} (@${user.username})`;
    document.getElementById('currentUserRole').textContent = user.role;
    const adminLink = document.getElementById('btnAdminPortalLink');
    adminLink.classList.toggle('hidden', user.role === 'Staff');
  }

  function switchView(viewName) {
    activeView = viewName;
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });
    document.querySelectorAll('.view').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `view-${viewName}`);
    });
    document.getElementById('pageTitle').textContent = VIEW_TITLES[viewName] || 'Staff Portal';
    document.getElementById('sidebar').classList.remove('open');
    renderAll();
  }

  function openModal(title, htmlContent, onMount) {
    document.getElementById('modalTitle').textContent = title;
    const body = document.getElementById('modalBody');
    body.innerHTML = htmlContent;
    document.getElementById('modalBackdrop').classList.remove('hidden');
    if (onMount) onMount(body);
  }

  function closeModal() {
    document.getElementById('modalBackdrop').classList.add('hidden');
    document.getElementById('modalBody').innerHTML = '';
  }

  async function apiJson(url, options = {}) {
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      cache: 'no-store',
    });
    if (res.status === 401) {
      showAuthScreen('Session expired. Please sign in again.');
      throw new Error('Unauthorized');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  }

  async function loadStaffOverview() {
    setSyncState('saving', 'Syncing with Cloud DB...');
    staffData = await apiJson('/api/staff/overview');
    setSyncState('saved', 'Synced with Cloud DB');
    renderAll();
  }

  function renderKpis() {
    const s = staffData?.stats || {};
    document.getElementById('staffKpis').innerHTML = `
      <div class="kpi-card accent-deep">
        <div class="kpi-label">Active Orders Tracked</div>
        <div class="kpi-value">${s.totalOrders || 0}</div>
        <div class="kpi-sub">Updated live to Finance</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">In Production Queue</div>
        <div class="kpi-value">${s.pendingProduction || 0}</div>
        <div class="kpi-sub">Not yet completed</div>
      </div>
      <div class="kpi-card accent-amber">
        <div class="kpi-label">Awaiting Delivery / Dispatch</div>
        <div class="kpi-value">${s.pendingDispatch || 0}</div>
        <div class="kpi-sub">Pending, Packed or In Transit</div>
      </div>
      <div class="kpi-card accent-green">
        <div class="kpi-label">Open Action Items</div>
        <div class="kpi-value">${s.openIssues || 0}</div>
        <div class="kpi-sub">${s.vouchersLogged || 0} vouchers logged</div>
      </div>
    `;
  }

  function renderOrders() {
    const q = document.getElementById('orderSearch').value.trim().toLowerCase();
    const prodFilter = document.getElementById('orderFilterProd').value;
    const dispFilter = document.getElementById('orderFilterDisp').value;

    const list = (staffData?.orders || []).filter((o) => {
      if (prodFilter !== 'all' && o.productionStatus !== prodFilter) return false;
      if (dispFilter !== 'all' && o.dispatchStatus !== dispFilter) return false;
      if (q) {
        const hay = `${o.orderNo || ''} ${o.clientName || ''} ${o.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const tbody = document.getElementById('staffOrdersBody');
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="8"><div class="empty-state">No matching orders found. Click <strong>+ Add Order</strong> to log a client order.</div></td></tr>';
      return;
    }

    const prodOpts = ['Not Started', 'In Progress', 'Quality Check', 'Completed'];
    const dispOpts = ['Pending', 'Packed', 'Dispatched', 'Delivered'];

    tbody.innerHTML = list
      .map((o) => {
        const val = Number(o.orderValue) || 0;
        const adv = Number(o.advanceReceived) || 0;
        const bal = Math.max(0, val - adv);
        return `
          <tr>
            <td><strong>${escapeHtml(o.orderNo || '-')}</strong>${o.dueDate ? `<br><small style="color:var(--text-light)">Due: ${escapeHtml(o.dueDate)}</small>` : ''}</td>
            <td><strong>${escapeHtml(o.clientName)}</strong></td>
            <td class="num-col">${formatINR(val)}</td>
            <td class="num-col" style="color:var(--green-text);font-weight:700">${formatINR(adv)}</td>
            <td class="num-col" style="color:${bal > 0 ? 'var(--red-text)' : 'var(--green-text)'};font-weight:800">${formatINR(bal)}</td>
            <td>
              <select class="inline-select" data-staff-prod="${escapeHtml(o.id)}">
                ${prodOpts.map((opt) => `<option value="${opt}" ${o.productionStatus === opt ? 'selected' : ''}>${opt}</option>`).join('')}
              </select>
            </td>
            <td>
              <select class="inline-select" data-staff-disp="${escapeHtml(o.id)}">
                ${dispOpts.map((opt) => `<option value="${opt}" ${o.dispatchStatus === opt ? 'selected' : ''}>${opt}</option>`).join('')}
              </select>
            </td>
            <td>
              <input type="text" class="inline-input" style="min-width:140px" value="${escapeHtml(o.notes || '')}" data-staff-note="${escapeHtml(o.id)}" placeholder="Add note..." />
            </td>
          </tr>
        `;
      })
      .join('');

    tbody.querySelectorAll('[data-staff-prod]').forEach((sel) => {
      sel.addEventListener('change', async (e) => {
        const id = e.target.dataset.staffProd;
        try {
          setSyncState('saving', 'Updating order...');
          await apiJson(`/api/staff/orders/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ productionStatus: e.target.value }),
          });
          toast('Production status updated');
          await loadStaffOverview();
        } catch (err) {
          toast(err.message);
        }
      });
    });

    tbody.querySelectorAll('[data-staff-disp]').forEach((sel) => {
      sel.addEventListener('change', async (e) => {
        const id = e.target.dataset.staffDisp;
        try {
          setSyncState('saving', 'Updating order...');
          await apiJson(`/api/staff/orders/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ dispatchStatus: e.target.value }),
          });
          toast('Dispatch status updated');
          await loadStaffOverview();
        } catch (err) {
          toast(err.message);
        }
      });
    });

    tbody.querySelectorAll('[data-staff-note]').forEach((inp) => {
      inp.addEventListener('change', async (e) => {
        const id = e.target.dataset.staffNote;
        try {
          setSyncState('saving', 'Saving note...');
          await apiJson(`/api/staff/orders/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ notes: e.target.value }),
          });
          toast('Order note saved');
          setSyncState('saved', 'Synced with Cloud DB');
        } catch (err) {
          toast(err.message);
        }
      });
    });
  }

  function renderVouchers() {
    const list = staffData?.vouchers || [];
    const tbody = document.getElementById('staffVouchersBody');
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="7"><div class="empty-state">No petty cash or staff vouchers logged yet. Click <strong>+ Record Voucher Entry</strong> to submit one.</div></td></tr>';
      return;
    }

    tbody.innerHTML = list
      .map(
        (v) => `
      <tr>
        <td>${escapeHtml(v.date)}</td>
        <td>${statusBadge(v.type)}</td>
        <td>${escapeHtml(v.accountLabel || v.accountId)}</td>
        <td><strong>${escapeHtml(v.party || '-')}</strong></td>
        <td>${escapeHtml(v.note || '-')}</td>
        <td>${escapeHtml(v.submittedName || v.submittedBy || 'Finance')}</td>
        <td class="num-col"><strong>${v.type === 'Outflow' ? '-' : '+'}${formatINR(v.amount)}</strong></td>
      </tr>
    `
      )
      .join('');
  }

  function renderProblems() {
    const q = document.getElementById('problemSearch').value.trim().toLowerCase();
    const stFilter = document.getElementById('problemFilterStatus').value;
    const list = (staffData?.problems || []).filter((p) => {
      if (stFilter !== 'all' && p.status !== stFilter) return false;
      if (q) {
        const hay = `${p.issue} ${p.solution} ${p.actionPlan} ${p.owner}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const container = document.getElementById('staffProblemsCards');
    if (!list.length) {
      container.innerHTML = '<div class="empty-state" style="grid-column:1/-1">No tasks or issues match this filter.</div>';
      return;
    }

    container.innerHTML = list
      .map(
        (p) => `
      <div class="problem-card priority-${escapeHtml(p.priority)} status-${escapeHtml(p.status)}">
        <div class="problem-top">
          <div>
            <span class="badge badge-slate" style="margin-bottom:6px">${escapeHtml(p.category || 'Operations')}</span>
            <h3 class="problem-title">${escapeHtml(p.issue)}</h3>
          </div>
          <div style="display:flex;flex-direction:column;gap:4px;align-items:flex-end">
            ${statusBadge(p.priority)}
            ${statusBadge(p.status)}
          </div>
        </div>
        <div class="problem-detail"><strong>Solution:</strong> ${escapeHtml(p.solution || '-')}</div>
        <div class="problem-detail"><strong>Action Plan:</strong> ${escapeHtml(p.actionPlan || '-')}</div>
        <div class="problem-meta">
          <span><strong>Owner:</strong> ${escapeHtml(p.owner || 'Unassigned')}${p.targetDate ? ` · Due ${escapeHtml(p.targetDate)}` : ''}</span>
          <button class="btn btn-soft btn-sm" data-cycle-prob="${escapeHtml(p.id)}">Update Status</button>
        </div>
      </div>
    `
      )
      .join('');

    container.querySelectorAll('[data-cycle-prob]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.cycleProb;
        const item = (staffData?.problems || []).find((x) => x.id === id);
        if (!item) return;
        const cycle = ['Open', 'In Progress', 'Resolved'];
        const nextStatus = cycle[(cycle.indexOf(item.status) + 1) % cycle.length];
        try {
          setSyncState('saving', 'Updating task...');
          await apiJson(`/api/staff/problems/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: nextStatus }),
          });
          toast(`Marked ${nextStatus}`);
          await loadStaffOverview();
        } catch (err) {
          toast(err.message);
        }
      });
    });
  }

  function renderAll() {
    if (!staffData) return;
    renderKpis();
    if (activeView === 'orders') renderOrders();
    if (activeView === 'vouchers') renderVouchers();
    if (activeView === 'problems') renderProblems();
  }

  function openNewOrderModal() {
    const nextNo = `WMX-${101 + (staffData?.orders?.length || 0)}`;
    openModal(
      'Log New Client Order',
      `
      <form id="staffOrderForm">
        <div class="form-grid">
          <div class="form-field">
            <label>Order Reference #</label>
            <input type="text" name="orderNo" class="form-control" value="${escapeHtml(nextNo)}" required />
          </div>
          <div class="form-field">
            <label>Target / Due Date</label>
            <input type="date" name="dueDate" class="form-control" value="${todayISO()}" />
          </div>
          <div class="form-field full">
            <label>Client Name</label>
            <input type="text" name="clientName" class="form-control" placeholder="Enter client / company name" required />
          </div>
          <div class="form-field">
            <label>Order Value (₹)</label>
            <input type="number" name="orderValue" min="0" step="1" class="form-control" placeholder="0" required />
          </div>
          <div class="form-field">
            <label>Advance Received (₹)</label>
            <input type="number" name="advanceReceived" min="0" step="1" class="form-control" value="0" required />
          </div>
          <div class="form-field">
            <label>Production Status</label>
            <select name="productionStatus" class="form-control">
              <option value="Not Started">Not Started</option>
              <option value="In Progress">In Progress</option>
              <option value="Quality Check">Quality Check</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
          <div class="form-field">
            <label>Dispatch Status</label>
            <select name="dispatchStatus" class="form-control">
              <option value="Pending">Pending</option>
              <option value="Packed">Packed</option>
              <option value="Dispatched">Dispatched</option>
              <option value="Delivered">Delivered</option>
            </select>
          </div>
          <div class="form-field full">
            <label>Notes</label>
            <input type="text" name="notes" class="form-control" placeholder="Delivery instructions or payment notes" />
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" id="cancelModalBtn">Cancel</button>
          <button type="submit" class="btn btn-primary">Save Order</button>
        </div>
      </form>
      `,
      (body) => {
        body.querySelector('#cancelModalBtn').addEventListener('click', closeModal);
        body.querySelector('#staffOrderForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          try {
            await apiJson('/api/staff/orders', {
              method: 'POST',
              body: JSON.stringify({
                orderNo: fd.get('orderNo'),
                dueDate: fd.get('dueDate'),
                clientName: fd.get('clientName'),
                orderValue: fd.get('orderValue'),
                advanceReceived: fd.get('advanceReceived'),
                productionStatus: fd.get('productionStatus'),
                dispatchStatus: fd.get('dispatchStatus'),
                notes: fd.get('notes'),
              }),
            });
            closeModal();
            toast('Order submitted & synced to Finance');
            await loadStaffOverview();
          } catch (err) {
            toast(err.message);
          }
        });
      }
    );
  }

  function openNewVoucherModal() {
    openModal(
      'Record Petty Cash / Daily Voucher',
      `
      <form id="staffVoucherForm">
        <div class="form-grid">
          <div class="form-field">
            <label>Voucher Type</label>
            <select name="type" class="form-control" required>
              <option value="Outflow">Expense / Outflow (-)</option>
              <option value="Inflow">Receipt / Collection (+)</option>
            </select>
          </div>
          <div class="form-field">
            <label>Date</label>
            <input type="date" name="date" class="form-control" value="${todayISO()}" required />
          </div>
          <div class="form-field">
            <label>Mode / Account</label>
            <select name="accountId" class="form-control" required>
              <option value="cash">Cash in Hand (Petty Cash)</option>
              <option value="bank">Bank &amp; UPI</option>
            </select>
          </div>
          <div class="form-field">
            <label>Amount (₹)</label>
            <input type="number" name="amount" min="1" step="1" class="form-control" placeholder="e.g. 500" required />
          </div>
          <div class="form-field full">
            <label>Party / Expense Purpose</label>
            <input type="text" name="party" class="form-control" placeholder="e.g. Petrol, Courier, Food, or Client Name" required />
          </div>
          <div class="form-field full">
            <label>Bill / UPI Ref / Remarks</label>
            <input type="text" name="note" class="form-control" placeholder="Voucher #, receipt note, or UPI ref" />
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" id="cancelModalBtn">Cancel</button>
          <button type="submit" class="btn btn-primary">Submit Voucher</button>
        </div>
      </form>
      `,
      (body) => {
        body.querySelector('#cancelModalBtn').addEventListener('click', closeModal);
        body.querySelector('#staffVoucherForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          try {
            await apiJson('/api/staff/transactions', {
              method: 'POST',
              body: JSON.stringify({
                type: fd.get('type'),
                date: fd.get('date'),
                accountId: fd.get('accountId'),
                amount: fd.get('amount'),
                party: fd.get('party'),
                note: fd.get('note'),
              }),
            });
            closeModal();
            toast('Voucher recorded to Finance Ledger');
            await loadStaffOverview();
          } catch (err) {
            toast(err.message);
          }
        });
      }
    );
  }

  function openNewProblemModal() {
    openModal(
      'Report Operational Issue / Task',
      `
      <form id="staffProblemForm">
        <div class="form-grid">
          <div class="form-field full">
            <label>Issue / Bottleneck</label>
            <input type="text" name="issue" class="form-control" placeholder="Describe production, dispatch, or payment issue" required />
          </div>
          <div class="form-field">
            <label>Category</label>
            <select name="category" class="form-control">
              <option value="Operations">Operations</option>
              <option value="Order Tracking">Order Tracking</option>
              <option value="Cash Flow">Cash Flow</option>
              <option value="Receivables">Receivables</option>
              <option value="Expenses">Expenses</option>
            </select>
          </div>
          <div class="form-field">
            <label>Priority</label>
            <select name="priority" class="form-control">
              <option value="High">High</option>
              <option value="Medium" selected>Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
          <div class="form-field full">
            <label>Suggested Solution / Action Note</label>
            <textarea name="actionPlan" rows="2" class="form-control" placeholder="Next action required"></textarea>
          </div>
          <div class="form-field">
            <label>Assigned Owner</label>
            <input type="text" name="owner" class="form-control" value="${escapeHtml(currentUser?.name || '')}" />
          </div>
          <div class="form-field">
            <label>Target Date</label>
            <input type="date" name="targetDate" class="form-control" value="${todayISO()}" />
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" id="cancelModalBtn">Cancel</button>
          <button type="submit" class="btn btn-primary">Submit Issue</button>
        </div>
      </form>
      `,
      (body) => {
        body.querySelector('#cancelModalBtn').addEventListener('click', closeModal);
        body.querySelector('#staffProblemForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          try {
            await apiJson('/api/staff/problems', {
              method: 'POST',
              body: JSON.stringify({
                issue: fd.get('issue'),
                category: fd.get('category'),
                priority: fd.get('priority'),
                actionPlan: fd.get('actionPlan'),
                owner: fd.get('owner'),
                targetDate: fd.get('targetDate'),
              }),
            });
            closeModal();
            toast('Issue logged to Action Plan');
            await loadStaffOverview();
          } catch (err) {
            toast(err.message);
          }
        });
      }
    );
  }

  function openChangePasswordModal() {
    openModal(
      'Change My Password',
      `
      <form id="staffChangePwForm">
        <div class="form-grid">
          <div class="form-field full">
            <label>Login ID</label>
            <input type="text" name="newUsername" class="form-control" value="${escapeHtml(currentUser?.username || '')}" required />
          </div>
          <div class="form-field full">
            <label>Current Password</label>
            <input type="password" name="currentPassword" class="form-control" required />
          </div>
          <div class="form-field full">
            <label>New Password (min 6 characters)</label>
            <input type="password" name="newPassword" minlength="6" class="form-control" required />
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" id="cancelModalBtn">Cancel</button>
          <button type="submit" class="btn btn-primary">Update Password</button>
        </div>
      </form>
      `,
      (body) => {
        body.querySelector('#cancelModalBtn').addEventListener('click', closeModal);
        body.querySelector('#staffChangePwForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          try {
            const out = await apiJson('/api/auth/change-password', {
              method: 'POST',
              body: JSON.stringify({
                newUsername: fd.get('newUsername'),
                currentPassword: fd.get('currentPassword'),
                newPassword: fd.get('newPassword'),
              }),
            });
            currentUser.username = out.username;
            showAppShell(currentUser);
            closeModal();
            toast('Password updated');
          } catch (err) {
            toast(err.message);
          }
        });
      }
    );
  }

  async function init() {
    document.getElementById('togglePwBtn').addEventListener('click', () => {
      const pw = document.getElementById('loginPassword');
      const btn = document.getElementById('togglePwBtn');
      const isHidden = pw.type === 'password';
      pw.type = isHidden ? 'text' : 'password';
      btn.textContent = isHidden ? 'Hide' : 'Show';
    });

    document.getElementById('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('loginError');
      errEl.classList.add('hidden');
      const username = document.getElementById('loginUsername').value.trim();
      const password = document.getElementById('loginPassword').value;

      try {
        const res = await fetch('/api/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        });
        const out = await res.json();
        if (!res.ok) {
          errEl.textContent = out.error || 'Login failed.';
          errEl.classList.remove('hidden');
          return;
        }
        showAppShell(out.user);
        await loadStaffOverview();
        toast(`Welcome, ${out.user.name}`);
      } catch {
        errEl.textContent = 'Cannot connect to server.';
        errEl.classList.remove('hidden');
      }
    });

    document.getElementById('btnLogout').addEventListener('click', async () => {
      await fetch('/api/logout', { method: 'POST' }).catch(() => {});
      showAuthScreen();
      toast('Signed out');
    });

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    document.getElementById('mobileMenuBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('sidebar').classList.toggle('open');
    });

    document.querySelector('.main-area').addEventListener('click', () => {
      document.getElementById('sidebar').classList.remove('open');
    });

    document.getElementById('modalClose').addEventListener('click', closeModal);
    document.getElementById('modalBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'modalBackdrop') closeModal();
    });

    document.getElementById('quickAddOrderBtn').addEventListener('click', openNewOrderModal);
    document.getElementById('btnAddOrder').addEventListener('click', openNewOrderModal);
    document.getElementById('quickAddVoucherBtn').addEventListener('click', openNewVoucherModal);
    document.getElementById('btnAddVoucher').addEventListener('click', openNewVoucherModal);
    document.getElementById('btnAddProblem').addEventListener('click', openNewProblemModal);
    document.getElementById('btnChangePwModal').addEventListener('click', openChangePasswordModal);

    document.getElementById('orderSearch').addEventListener('input', renderOrders);
    document.getElementById('orderFilterProd').addEventListener('change', renderOrders);
    document.getElementById('orderFilterDisp').addEventListener('change', renderOrders);
    document.getElementById('problemSearch').addEventListener('input', renderProblems);
    document.getElementById('problemFilterStatus').addEventListener('change', renderProblems);

    try {
      const authRes = await fetch('/api/auth/me', { cache: 'no-store' });
      if (!authRes.ok) {
        showAuthScreen();
        return;
      }
      const authData = await authRes.json();
      showAppShell(authData.user);
      await loadStaffOverview();
    } catch {
      showAuthScreen('Cannot connect to server.');
    }
  }

  init();
})();

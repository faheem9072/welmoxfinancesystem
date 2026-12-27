(() => {
  const VIEW_TITLES = {
    overview: 'Executive Overview',
    position: '1. Current Financial Position',
    orders: '2. Pending Orders Review',
    expenses: '3. Monthly Fixed Expenses',
    problems: '4. Problems & Solutions — Action Plan',
    report: 'Finance & Accounts Meeting Report',
  };

  let state = null;
  let currentUser = null;
  let activeView = 'overview';
  let saveTimer = null;

  // Remove any legacy unencrypted browser cache of financial data
  try {
    localStorage.removeItem('welmox_finance_backup_v1');
  } catch {
    // ignore
  }

  // Helpers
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

  function currentMonthISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function uid(prefix) {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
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

  function showAuthScreen(message = '') {
    state = null;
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
    if (user?.role === 'Staff') {
      window.location.replace('/staff');
      return false;
    }
    currentUser = user;
    document.getElementById('authScreen').classList.add('hidden');
    document.getElementById('appShell').classList.remove('hidden');
    document.getElementById('currentUserName').textContent = `${user.name} (${user.username})`;
    document.getElementById('currentUserRole').textContent = user.role;
    document.getElementById('defaultPwBanner').classList.toggle('hidden', !user.mustChangePassword);
    const isAdmin = user.role === 'Admin';
    document.getElementById('btnLoadDemo').classList.toggle('hidden', !isAdmin);
    document.getElementById('btnResetBlank').classList.toggle('hidden', !isAdmin);
    return true;
  }

  function persistState() {
    if (!state) return;
    state.meta.updatedAt = new Date().toISOString();
    setSyncState('saving', 'Encrypting & saving...');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      try {
        const res = await fetch('/api/data', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(state),
        });
        if (res.status === 401) {
          showAuthScreen('Session expired. Please sign in again.');
          return;
        }
        if (!res.ok) throw new Error('Save failed');
        setSyncState('saved', 'Encrypted & saved');
      } catch {
        setSyncState('saving', 'Save error — check server');
        toast('Could not save to server');
      }
    }, 220);
  }

  function ensureMonthExists(monthKey) {
    if (!state.expenseMonths) state.expenseMonths = {};
    if (state.expenseMonths[monthKey]) return state.expenseMonths[monthKey];

    const prevKeys = Object.keys(state.expenseMonths).sort();
    const prevMonth = prevKeys.length ? state.expenseMonths[prevKeys[prevKeys.length - 1]] : null;
    const defaults = [
      { id: 'exp_rent', category: 'Office Rent', mode: 'Bank / UPI' },
      { id: 'exp_salaries', category: 'Salaries', mode: 'Bank / UPI' },
      { id: 'exp_electricity', category: 'Electricity', mode: 'Bank / UPI' },
      { id: 'exp_internet', category: 'Internet', mode: 'Bank / UPI' },
      { id: 'exp_petrol', category: 'Petrol', mode: 'Cash' },
      { id: 'exp_food', category: 'Food', mode: 'Cash' },
      { id: 'exp_other', category: 'Other Expenses', mode: 'Bank / UPI' },
    ];

    state.expenseMonths[monthKey] = defaults.map((d) => {
      const prevRow = prevMonth ? prevMonth.find((r) => r.id === d.id) : null;
      return {
        id: d.id,
        category: d.category,
        budgeted: prevRow ? Number(prevRow.budgeted) || 0 : 0,
        actual: prevRow ? Number(prevRow.budgeted) || 0 : 0,
        status: 'Pending',
        paidDate: '',
        mode: prevRow ? prevRow.mode : d.mode,
        notes: prevRow ? prevRow.notes : '',
      };
    });
    return state.expenseMonths[monthKey];
  }

  // Calculations
  function getMetrics() {
    const pos = state.financialPosition || [];
    const getAmt = (id) => Number(pos.find((x) => x.id === id)?.amount || 0);

    const cash = getAmt('cash');
    const bank = getAmt('bank');
    const receivables = getAmt('receivables');
    const payables = getAmt('payables');
    const rentSalDue = getAmt('rent_salaries_due');
    const loans = getAmt('loans');
    const directorsInv = getAmt('directors_investment');

    const liquidFunds = cash + bank;
    const totalAssets = liquidFunds + receivables;
    const totalLiabilities = payables + rentSalDue + loans;
    const netWorkingPosition = totalAssets - payables - rentSalDue;

    const orders = state.orders || [];
    const totalOrderValue = orders.reduce((s, o) => s + (Number(o.orderValue) || 0), 0);
    const totalAdvance = orders.reduce((s, o) => s + (Number(o.advanceReceived) || 0), 0);
    const totalOrderBalance = orders.reduce(
      (s, o) => s + Math.max(0, (Number(o.orderValue) || 0) - (Number(o.advanceReceived) || 0)),
      0
    );
    const pendingOrdersCount = orders.filter(
      (o) =>
        o.dispatchStatus !== 'Delivered' ||
        (Number(o.orderValue) || 0) - (Number(o.advanceReceived) || 0) > 0
    ).length;

    const monthKey = state.activeMonth || currentMonthISO();
    const expenses = ensureMonthExists(monthKey);
    const totalBudgetedExp = expenses.reduce((s, e) => s + (Number(e.budgeted) || 0), 0);
    const totalActualExp = expenses.reduce((s, e) => s + (Number(e.actual) || 0), 0);
    const paidExp = expenses
      .filter((e) => e.status === 'Paid')
      .reduce((s, e) => s + (Number(e.actual) || 0), 0);
    const dueExp = Math.max(0, totalActualExp - paidExp);

    const problems = state.problems || [];
    const openProblems = problems.filter((p) => p.status !== 'Resolved').length;
    const resolvedProblems = problems.filter((p) => p.status === 'Resolved').length;

    return {
      cash,
      bank,
      receivables,
      payables,
      rentSalDue,
      loans,
      directorsInv,
      liquidFunds,
      totalAssets,
      totalLiabilities,
      netWorkingPosition,
      totalOrderValue,
      totalAdvance,
      totalOrderBalance,
      pendingOrdersCount,
      monthKey,
      expenses,
      totalBudgetedExp,
      totalActualExp,
      paidExp,
      dueExp,
      openProblems,
      resolvedProblems,
    };
  }

  // Navigation
  function switchView(viewName) {
    activeView = viewName;
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });
    document.querySelectorAll('.view').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `view-${viewName}`);
    });
    document.getElementById('pageTitle').textContent = VIEW_TITLES[viewName] || 'Welmox Finance';
    document.getElementById('sidebar').classList.remove('open');
    renderAll();
  }

  // Modal Helper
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

  // Status badge helper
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
      Paid: 'badge-green',
      Open: 'badge-red',
      Resolved: 'badge-green',
      High: 'badge-red',
      Medium: 'badge-amber',
      Low: 'badge-blue',
      Inflow: 'badge-green',
      Outflow: 'badge-red',
    };
    const cls = map[text] || 'badge-slate';
    return `<span class="badge ${cls}">${escapeHtml(text)}</span>`;
  }

  // Renderers
  function renderOverview() {
    const m = getMetrics();
    document.getElementById('overviewKpis').innerHTML = `
      <div class="kpi-card accent-deep">
        <div class="kpi-label">Liquid Funds (Cash + Bank/UPI)</div>
        <div class="kpi-value">${formatINR(m.liquidFunds)}</div>
        <div class="kpi-sub">Cash ${formatINR(m.cash)} · Bank ${formatINR(m.bank)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Client Receivables</div>
        <div class="kpi-value">${formatINR(m.receivables)}</div>
        <div class="kpi-sub">Net Working: ${formatINR(m.netWorkingPosition)}</div>
      </div>
      <div class="kpi-card accent-amber">
        <div class="kpi-label">Order Balance Pending</div>
        <div class="kpi-value">${formatINR(m.totalOrderBalance)}</div>
        <div class="kpi-sub">${m.pendingOrdersCount} active / unpaid orders</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Monthly Fixed Burn (${escapeHtml(m.monthKey)})</div>
        <div class="kpi-value">${formatINR(m.totalActualExp)}</div>
        <div class="kpi-sub">Paid ${formatINR(m.paidExp)} · Due ${formatINR(m.dueExp)}</div>
      </div>
      <div class="kpi-card accent-green">
        <div class="kpi-label">Open Action Items</div>
        <div class="kpi-value">${m.openProblems}</div>
        <div class="kpi-sub">${m.resolvedProblems} resolved issues</div>
      </div>
    `;

    // Position chart
    const posItems = state.financialPosition || [];
    const maxPos = Math.max(1, ...posItems.map((p) => Number(p.amount) || 0));
    document.getElementById('overviewPositionChart').innerHTML = posItems
      .map((p) => {
        const pct = Math.min(100, Math.round(((Number(p.amount) || 0) / maxPos) * 100));
        return `
          <div class="chart-row">
            <div class="chart-row-head">
              <span>${escapeHtml(p.label)}</span>
              <span>${formatINR(p.amount)}</span>
            </div>
            <div class="chart-track">
              <div class="chart-fill ${escapeHtml(p.group)}" style="width:${pct}%"></div>
            </div>
          </div>
        `;
      })
      .join('');

    // Expenses chart
    document.getElementById('overviewExpenseSub').textContent = `Month ${m.monthKey} · Total ${formatINR(m.totalActualExp)}`;
    const maxExp = Math.max(1, ...m.expenses.map((e) => Number(e.actual) || 0));
    document.getElementById('overviewExpenseChart').innerHTML = m.expenses
      .map((e) => {
        const pct = Math.min(100, Math.round(((Number(e.actual) || 0) / maxExp) * 100));
        return `
          <div class="chart-row">
            <div class="chart-row-head">
              <span>${escapeHtml(e.category)} ${e.status === 'Paid' ? '✓' : ''}</span>
              <span>${formatINR(e.actual)}</span>
            </div>
            <div class="chart-track">
              <div class="chart-fill" style="width:${pct}%"></div>
            </div>
          </div>
        `;
      })
      .join('');

    // Overview Orders snippet
    const activeOrders = (state.orders || []).slice(0, 5);
    const ordersContainer = document.getElementById('overviewOrdersTable');
    if (!activeOrders.length) {
      ordersContainer.innerHTML = `<div class="empty-state">No orders tracked yet. Click <strong>+ New Order</strong> to add your first order.</div>`;
    } else {
      ordersContainer.innerHTML = `
        <div class="table-wrap">
          <table class="data-table" style="min-width:460px">
            <thead>
              <tr>
                <th>Client</th>
                <th class="num-col">Balance</th>
                <th>Production</th>
                <th>Dispatch</th>
              </tr>
            </thead>
            <tbody>
              ${activeOrders
                .map((o) => {
                  const bal = Math.max(0, (Number(o.orderValue) || 0) - (Number(o.advanceReceived) || 0));
                  return `
                    <tr>
                      <td><strong>${escapeHtml(o.clientName)}</strong><br><small style="color:var(--text-light)">${escapeHtml(o.orderNo || '')}</small></td>
                      <td class="num-col"><strong>${formatINR(bal)}</strong></td>
                      <td>${statusBadge(o.productionStatus)}</td>
                      <td>${statusBadge(o.dispatchStatus)}</td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    // Overview Problems snippet
    const openProbs = (state.problems || []).filter((p) => p.status !== 'Resolved').slice(0, 4);
    const probContainer = document.getElementById('overviewProblemsList');
    if (!openProbs.length) {
      probContainer.innerHTML = `<div class="empty-state">No open issues recorded. Add meeting issues &amp; action plans in Section 4.</div>`;
    } else {
      probContainer.innerHTML = `
        <div class="chart-list">
          ${openProbs
            .map(
              (p) => `
            <div class="problem-card priority-${escapeHtml(p.priority)}" style="padding:12px">
              <div class="problem-top">
                <strong style="color:var(--blue-950)">${escapeHtml(p.issue)}</strong>
                ${statusBadge(p.priority)}
              </div>
              <div class="problem-detail"><strong>Owner:</strong> ${escapeHtml(p.owner || 'Unassigned')} · <strong>Status:</strong> ${escapeHtml(p.status)}</div>
            </div>
          `
            )
            .join('')}
        </div>
      `;
    }
  }

  function renderPosition() {
    const m = getMetrics();
    document.getElementById('positionKpis').innerHTML = `
      <div class="kpi-card accent-deep">
        <div class="kpi-label">Total Assets (Cash + Bank + Receivables)</div>
        <div class="kpi-value">${formatINR(m.totalAssets)}</div>
      </div>
      <div class="kpi-card accent-amber">
        <div class="kpi-label">Total Liabilities (Payables + Dues + Loans)</div>
        <div class="kpi-value">${formatINR(m.totalLiabilities)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Directors' Investment</div>
        <div class="kpi-value">${formatINR(m.directorsInv)}</div>
      </div>
      <div class="kpi-card accent-green">
        <div class="kpi-label">Net Working Position</div>
        <div class="kpi-value">${formatINR(m.netWorkingPosition)}</div>
      </div>
    `;

    const groupLabels = {
      asset: '<span class="badge badge-blue">Asset</span>',
      liability: '<span class="badge badge-amber">Liability</span>',
      equity: '<span class="badge badge-slate">Capital / Equity</span>',
    };

    const tbody = document.getElementById('positionTableBody');
    tbody.innerHTML = (state.financialPosition || [])
      .map(
        (item) => `
      <tr>
        <td><strong>${escapeHtml(item.label)}</strong></td>
        <td>${groupLabels[item.group] || ''}</td>
        <td>
          <input type="text" class="inline-input" style="width:100%" value="${escapeHtml(item.note || '')}" data-pos-note="${escapeHtml(item.id)}" placeholder="Add note..." />
        </td>
        <td class="num-col">
          <input type="number" min="0" step="1" class="inline-input inline-input-num" value="${Number(item.amount) || 0}" data-pos-amt="${escapeHtml(item.id)}" />
        </td>
      </tr>
    `
      )
      .join('');

    tbody.querySelectorAll('[data-pos-amt]').forEach((input) => {
      input.addEventListener('change', (e) => {
        const id = e.target.dataset.posAmt;
        const row = state.financialPosition.find((p) => p.id === id);
        if (!row) return;
        row.amount = Math.max(0, Number(e.target.value) || 0);
        persistState();
        renderPosition();
      });
    });

    tbody.querySelectorAll('[data-pos-note]').forEach((input) => {
      input.addEventListener('change', (e) => {
        const id = e.target.dataset.posNote;
        const row = state.financialPosition.find((p) => p.id === id);
        if (!row) return;
        row.note = e.target.value;
        persistState();
      });
    });

    // Populate filter dropdown
    const accFilter = document.getElementById('txFilterAccount');
    const prevVal = accFilter.value;
    accFilter.innerHTML =
      `<option value="all">All Accounts</option>` +
      (state.financialPosition || [])
        .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.label)}</option>`)
        .join('');
    accFilter.value = prevVal || 'all';

    renderTransactions();
  }

  function renderTransactions() {
    const accFilter = document.getElementById('txFilterAccount').value;
    const typeFilter = document.getElementById('txFilterType').value;

    const list = (state.transactions || []).filter((tx) => {
      if (accFilter !== 'all' && tx.accountId !== accFilter) return false;
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      return true;
    });

    const tbody = document.getElementById('txTableBody');
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state">No rupee transactions logged yet. Click <strong>+ Record Rupee Entry</strong> to track inflows and outflows.</div></td></tr>`;
      return;
    }

    tbody.innerHTML = list
      .map(
        (tx) => `
      <tr>
        <td>${escapeHtml(tx.date)}</td>
        <td>${statusBadge(tx.type)}</td>
        <td><strong>${escapeHtml(tx.accountLabel)}</strong></td>
        <td>${escapeHtml(tx.party || '-')}</td>
        <td>${escapeHtml(tx.note || '-')}</td>
        <td class="num-col"><strong>${tx.type === 'Outflow' ? '-' : '+'}${formatINR(tx.amount)}</strong></td>
        <td class="actions-col">
          <button class="btn btn-danger-soft btn-sm" data-del-tx="${escapeHtml(tx.id)}">Reverse</button>
        </td>
      </tr>
    `
      )
      .join('');

    tbody.querySelectorAll('[data-del-tx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const txId = btn.dataset.delTx;
        const idx = state.transactions.findIndex((t) => t.id === txId);
        if (idx === -1) return;
        const tx = state.transactions[idx];
        const acc = state.financialPosition.find((p) => p.id === tx.accountId);
        if (acc) {
          const delta = tx.type === 'Inflow' ? -Number(tx.amount) : Number(tx.amount);
          acc.amount = Math.max(0, (Number(acc.amount) || 0) + delta);
        }
        state.transactions.splice(idx, 1);
        persistState();
        toast('Entry reversed & balance updated');
        renderPosition();
      });
    });
  }

  function renderOrders() {
    const m = getMetrics();
    document.getElementById('ordersKpis').innerHTML = `
      <div class="kpi-card accent-deep">
        <div class="kpi-label">Total Orders Tracked</div>
        <div class="kpi-value">${(state.orders || []).length}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Total Order Value</div>
        <div class="kpi-value">${formatINR(m.totalOrderValue)}</div>
      </div>
      <div class="kpi-card accent-green">
        <div class="kpi-label">Total Advance Received</div>
        <div class="kpi-value">${formatINR(m.totalAdvance)}</div>
      </div>
      <div class="kpi-card accent-amber">
        <div class="kpi-label">Total Balance Pending</div>
        <div class="kpi-value">${formatINR(m.totalOrderBalance)}</div>
      </div>
    `;

    const query = document.getElementById('orderSearch').value.trim().toLowerCase();
    const prodFilter = document.getElementById('orderFilterProd').value;
    const dispFilter = document.getElementById('orderFilterDisp').value;

    const filtered = (state.orders || []).filter((o) => {
      if (prodFilter !== 'all' && o.productionStatus !== prodFilter) return false;
      if (dispFilter !== 'all' && o.dispatchStatus !== dispFilter) return false;
      if (query) {
        const hay = `${o.orderNo || ''} ${o.clientName || ''} ${o.notes || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    const tbody = document.getElementById('ordersTableBody');
    if (!filtered.length) {
      tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state">No matching orders found. Click <strong>+ Add Order</strong> to log a client order.</div></td></tr>`;
      return;
    }

    const prodOpts = ['Not Started', 'In Progress', 'Quality Check', 'Completed'];
    const dispOpts = ['Pending', 'Packed', 'Dispatched', 'Delivered'];

    tbody.innerHTML = filtered
      .map((o) => {
        const val = Number(o.orderValue) || 0;
        const adv = Number(o.advanceReceived) || 0;
        const bal = Math.max(0, val - adv);
        return `
          <tr>
            <td><strong>${escapeHtml(o.orderNo || '-')}</strong>${o.dueDate ? `<br><small style="color:var(--text-light)">Due: ${escapeHtml(o.dueDate)}</small>` : ''}</td>
            <td>
              <strong>${escapeHtml(o.clientName)}</strong>
              ${o.notes ? `<br><small style="color:var(--text-light)">${escapeHtml(o.notes)}</small>` : ''}
            </td>
            <td class="num-col">${formatINR(val)}</td>
            <td class="num-col" style="color:var(--green-text);font-weight:700">${formatINR(adv)}</td>
            <td class="num-col" style="color:${bal > 0 ? 'var(--red-text)' : 'var(--green-text)'};font-weight:800">${formatINR(bal)}</td>
            <td>
              <select class="inline-select" data-order-prod="${escapeHtml(o.id)}">
                ${prodOpts.map((opt) => `<option value="${opt}" ${o.productionStatus === opt ? 'selected' : ''}>${opt}</option>`).join('')}
              </select>
            </td>
            <td>
              <select class="inline-select" data-order-disp="${escapeHtml(o.id)}">
                ${dispOpts.map((opt) => `<option value="${opt}" ${o.dispatchStatus === opt ? 'selected' : ''}>${opt}</option>`).join('')}
              </select>
            </td>
            <td class="actions-col">
              <div class="row-actions">
                ${bal > 0 ? `<button class="btn btn-soft btn-sm" data-pay-order="${escapeHtml(o.id)}">Receive ₹</button>` : `<span class="badge badge-green">Paid</span>`}
                <button class="btn btn-outline btn-sm" data-edit-order="${escapeHtml(o.id)}">Edit</button>
                <button class="btn btn-danger-soft btn-sm" data-del-order="${escapeHtml(o.id)}">×</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    tbody.querySelectorAll('[data-order-prod]').forEach((sel) => {
      sel.addEventListener('change', (e) => {
        const order = state.orders.find((o) => o.id === e.target.dataset.orderProd);
        if (!order) return;
        order.productionStatus = e.target.value;
        persistState();
        toast(`Production updated: ${order.productionStatus}`);
      });
    });

    tbody.querySelectorAll('[data-order-disp]').forEach((sel) => {
      sel.addEventListener('change', (e) => {
        const order = state.orders.find((o) => o.id === e.target.dataset.orderDisp);
        if (!order) return;
        order.dispatchStatus = e.target.value;
        persistState();
        toast(`Dispatch updated: ${order.dispatchStatus}`);
      });
    });

    tbody.querySelectorAll('[data-pay-order]').forEach((btn) => {
      btn.addEventListener('click', () => openOrderPaymentModal(btn.dataset.payOrder));
    });

    tbody.querySelectorAll('[data-edit-order]').forEach((btn) => {
      btn.addEventListener('click', () => openOrderModal(btn.dataset.editOrder));
    });

    tbody.querySelectorAll('[data-del-order]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.delOrder;
        const ord = state.orders.find((o) => o.id === id);
        if (!ord) return;
        if (!confirm(`Delete order ${ord.orderNo || ord.clientName}?`)) return;
        state.orders = state.orders.filter((o) => o.id !== id);
        persistState();
        toast('Order removed');
        renderOrders();
      });
    });
  }

  function renderExpenses() {
    const monthKey = state.activeMonth || currentMonthISO();
    document.getElementById('expenseMonthPicker').value = monthKey;
    const rows = ensureMonthExists(monthKey);
    const m = getMetrics();

    document.getElementById('expensesKpis').innerHTML = `
      <div class="kpi-card accent-deep">
        <div class="kpi-label">Monthly Budget (${escapeHtml(monthKey)})</div>
        <div class="kpi-value">${formatINR(m.totalBudgetedExp)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Actual / Estimated Total</div>
        <div class="kpi-value">${formatINR(m.totalActualExp)}</div>
      </div>
      <div class="kpi-card accent-green">
        <div class="kpi-label">Paid This Month</div>
        <div class="kpi-value">${formatINR(m.paidExp)}</div>
      </div>
      <div class="kpi-card accent-amber">
        <div class="kpi-label">Remaining Pending</div>
        <div class="kpi-value">${formatINR(m.dueExp)}</div>
      </div>
    `;

    const tbody = document.getElementById('expensesTableBody');
    tbody.innerHTML =
      rows
        .map(
          (row) => `
      <tr>
        <td><strong>${escapeHtml(row.category)}</strong></td>
        <td class="num-col">
          <input type="number" min="0" step="1" class="inline-input inline-input-num" style="width:120px" value="${Number(row.budgeted) || 0}" data-exp-budget="${escapeHtml(row.id)}" />
        </td>
        <td class="num-col">
          <input type="number" min="0" step="1" class="inline-input inline-input-num" style="width:120px" value="${Number(row.actual) || 0}" data-exp-actual="${escapeHtml(row.id)}" />
        </td>
        <td>
          <select class="inline-select" data-exp-status="${escapeHtml(row.id)}">
            <option value="Pending" ${row.status === 'Pending' ? 'selected' : ''}>Pending</option>
            <option value="Paid" ${row.status === 'Paid' ? 'selected' : ''}>Paid</option>
          </select>
        </td>
        <td>
          <select class="inline-select" data-exp-mode="${escapeHtml(row.id)}">
            <option value="Bank / UPI" ${row.mode === 'Bank / UPI' ? 'selected' : ''}>Bank / UPI</option>
            <option value="Cash" ${row.mode === 'Cash' ? 'selected' : ''}>Cash</option>
          </select>
        </td>
        <td>
          <input type="date" class="inline-input" value="${escapeHtml(row.paidDate || '')}" data-exp-date="${escapeHtml(row.id)}" />
        </td>
        <td>
          <input type="text" class="inline-input" style="width:100%" value="${escapeHtml(row.notes || '')}" data-exp-note="${escapeHtml(row.id)}" placeholder="Bill ref / notes" />
        </td>
      </tr>
    `
        )
        .join('') +
      `
      <tfoot>
        <tr>
          <td>Total (${escapeHtml(monthKey)})</td>
          <td class="num-col">${formatINR(m.totalBudgetedExp)}</td>
          <td class="num-col">${formatINR(m.totalActualExp)}</td>
          <td colspan="4">Paid: ${formatINR(m.paidExp)} &nbsp;|&nbsp; Pending: ${formatINR(m.dueExp)}</td>
        </tr>
      </tfoot>
    `;

    tbody.querySelectorAll('[data-exp-budget]').forEach((el) => {
      el.addEventListener('change', (e) => {
        const row = rows.find((r) => r.id === e.target.dataset.expBudget);
        if (!row) return;
        row.budgeted = Math.max(0, Number(e.target.value) || 0);
        persistState();
        renderExpenses();
      });
    });

    tbody.querySelectorAll('[data-exp-actual]').forEach((el) => {
      el.addEventListener('change', (e) => {
        const row = rows.find((r) => r.id === e.target.dataset.expActual);
        if (!row) return;
        row.actual = Math.max(0, Number(e.target.value) || 0);
        persistState();
        renderExpenses();
      });
    });

    tbody.querySelectorAll('[data-exp-status]').forEach((el) => {
      el.addEventListener('change', (e) => {
        const row = rows.find((r) => r.id === e.target.dataset.expStatus);
        if (!row) return;
        row.status = e.target.value;
        if (row.status === 'Paid' && !row.paidDate) row.paidDate = todayISO();
        persistState();
        renderExpenses();
      });
    });

    tbody.querySelectorAll('[data-exp-mode]').forEach((el) => {
      el.addEventListener('change', (e) => {
        const row = rows.find((r) => r.id === e.target.dataset.expMode);
        if (!row) return;
        row.mode = e.target.value;
        persistState();
      });
    });

    tbody.querySelectorAll('[data-exp-date]').forEach((el) => {
      el.addEventListener('change', (e) => {
        const row = rows.find((r) => r.id === e.target.dataset.expDate);
        if (!row) return;
        row.paidDate = e.target.value;
        persistState();
      });
    });

    tbody.querySelectorAll('[data-exp-note]').forEach((el) => {
      el.addEventListener('change', (e) => {
        const row = rows.find((r) => r.id === e.target.dataset.expNote);
        if (!row) return;
        row.notes = e.target.value;
        persistState();
      });
    });
  }

  function renderProblems() {
    const all = state.problems || [];
    const open = all.filter((p) => p.status === 'Open').length;
    const prog = all.filter((p) => p.status === 'In Progress').length;
    const res = all.filter((p) => p.status === 'Resolved').length;

    document.getElementById('problemsKpis').innerHTML = `
      <div class="kpi-card accent-deep"><div class="kpi-label">Total Issues Logged</div><div class="kpi-value">${all.length}</div></div>
      <div class="kpi-card accent-amber"><div class="kpi-label">Open Issues</div><div class="kpi-value">${open}</div></div>
      <div class="kpi-card"><div class="kpi-label">In Progress</div><div class="kpi-value">${prog}</div></div>
      <div class="kpi-card accent-green"><div class="kpi-label">Resolved</div><div class="kpi-value">${res}</div></div>
    `;

    const query = document.getElementById('problemSearch').value.trim().toLowerCase();
    const stFilter = document.getElementById('problemFilterStatus').value;
    const prFilter = document.getElementById('problemFilterPriority').value;

    const filtered = all.filter((p) => {
      if (stFilter !== 'all' && p.status !== stFilter) return false;
      if (prFilter !== 'all' && p.priority !== prFilter) return false;
      if (query) {
        const hay = `${p.issue} ${p.solution} ${p.actionPlan} ${p.owner} ${p.category}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    const container = document.getElementById('problemsCards');
    if (!filtered.length) {
      container.innerHTML = `<div class="empty-state" style="grid-column:1/-1">No issues match the current filter. Click <strong>+ Add Issue &amp; Action Plan</strong> to document meeting decisions.</div>`;
      return;
    }

    container.innerHTML = filtered
      .map(
        (p) => `
      <div class="problem-card priority-${escapeHtml(p.priority)} status-${escapeHtml(p.status)}">
        <div class="problem-top">
          <div>
            <span class="badge badge-slate" style="margin-bottom:6px">${escapeHtml(p.category || 'Finance')}</span>
            <h3 class="problem-title">${escapeHtml(p.issue)}</h3>
          </div>
          <div style="display:flex;flex-direction:column;gap:4px;align-items:flex-end">
            ${statusBadge(p.priority)}
            ${statusBadge(p.status)}
          </div>
        </div>
        <div class="problem-detail"><strong>Practical Solution:</strong> ${escapeHtml(p.solution || '-')}</div>
        <div class="problem-detail"><strong>Action Plan:</strong> ${escapeHtml(p.actionPlan || '-')}</div>
        <div class="problem-meta">
          <span><strong>Owner:</strong> ${escapeHtml(p.owner || 'Unassigned')}${p.targetDate ? ` · Due ${escapeHtml(p.targetDate)}` : ''}</span>
          <div class="row-actions">
            <button class="btn btn-soft btn-sm" data-cycle-prob="${escapeHtml(p.id)}">Next Status</button>
            <button class="btn btn-outline btn-sm" data-edit-prob="${escapeHtml(p.id)}">Edit</button>
            <button class="btn btn-danger-soft btn-sm" data-del-prob="${escapeHtml(p.id)}">×</button>
          </div>
        </div>
      </div>
    `
      )
      .join('');

    container.querySelectorAll('[data-cycle-prob]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = state.problems.find((x) => x.id === btn.dataset.cycleProb);
        if (!item) return;
        const order = ['Open', 'In Progress', 'Resolved'];
        item.status = order[(order.indexOf(item.status) + 1) % order.length];
        persistState();
        toast(`Issue marked ${item.status}`);
        renderProblems();
      });
    });

    container.querySelectorAll('[data-edit-prob]').forEach((btn) => {
      btn.addEventListener('click', () => openProblemModal(btn.dataset.editProb));
    });

    container.querySelectorAll('[data-del-prob]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.delProb;
        if (!confirm('Delete this issue & action plan?')) return;
        state.problems = state.problems.filter((x) => x.id !== id);
        persistState();
        toast('Issue removed');
        renderProblems();
      });
    });
  }

  function renderReport() {
    const m = getMetrics();
    const sheet = document.getElementById('reportSheet');
    const generatedAt = new Date().toLocaleString('en-IN');

    sheet.innerHTML = `
      <div class="report-header">
        <img src="/welmox-logo.jpg" alt="Welmox International" />
        <div class="report-title-block">
          <h2>Welmox International — Finance &amp; Accounts Meeting Report</h2>
          <p>“From today onwards, every rupee and every order will be tracked.”</p>
          <p style="color:var(--text-light);font-weight:500">Generated on ${escapeHtml(generatedAt)} · Active Expense Month: ${escapeHtml(m.monthKey)}</p>
        </div>
      </div>

      <div class="report-section">
        <h3>1. Current Financial Position</h3>
        <table class="data-table">
          <thead>
            <tr><th>Account / Head</th><th>Type</th><th>Notes</th><th class="num-col">Amount (₹)</th></tr>
          </thead>
          <tbody>
            ${(state.financialPosition || [])
              .map(
                (p) => `
              <tr>
                <td><strong>${escapeHtml(p.label)}</strong></td>
                <td>${escapeHtml(p.group.toUpperCase())}</td>
                <td>${escapeHtml(p.note || '-')}</td>
                <td class="num-col"><strong>${formatINR(p.amount)}</strong></td>
              </tr>
            `
              )
              .join('')}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="3">Total Liquid Funds (Cash + Bank &amp; UPI) / Net Working Position</td>
              <td class="num-col">${formatINR(m.liquidFunds)} / ${formatINR(m.netWorkingPosition)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div class="report-section">
        <h3>2. Pending Orders Review</h3>
        <table class="data-table">
          <thead>
            <tr><th>Order #</th><th>Client Name</th><th class="num-col">Order Value</th><th class="num-col">Advance</th><th class="num-col">Balance</th><th>Production</th><th>Dispatch</th></tr>
          </thead>
          <tbody>
            ${
              (state.orders || []).length
                ? state.orders
                    .map((o) => {
                      const bal = Math.max(0, (Number(o.orderValue) || 0) - (Number(o.advanceReceived) || 0));
                      return `
                        <tr>
                          <td>${escapeHtml(o.orderNo || '-')}</td>
                          <td><strong>${escapeHtml(o.clientName)}</strong></td>
                          <td class="num-col">${formatINR(o.orderValue)}</td>
                          <td class="num-col">${formatINR(o.advanceReceived)}</td>
                          <td class="num-col"><strong>${formatINR(bal)}</strong></td>
                          <td>${escapeHtml(o.productionStatus)}</td>
                          <td>${escapeHtml(o.dispatchStatus)}</td>
                        </tr>
                      `;
                    })
                    .join('')
                : '<tr><td colspan="7">No orders recorded.</td></tr>'
            }
          </tbody>
          <tfoot>
            <tr>
              <td colspan="2">Total Orders (${(state.orders || []).length})</td>
              <td class="num-col">${formatINR(m.totalOrderValue)}</td>
              <td class="num-col">${formatINR(m.totalAdvance)}</td>
              <td class="num-col">${formatINR(m.totalOrderBalance)}</td>
              <td colspan="2"></td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div class="report-section">
        <h3>3. Monthly Fixed Expenses (${escapeHtml(m.monthKey)})</h3>
        <table class="data-table">
          <thead>
            <tr><th>Category</th><th class="num-col">Budgeted</th><th class="num-col">Actual / Due</th><th>Status</th><th>Mode</th><th>Notes</th></tr>
          </thead>
          <tbody>
            ${m.expenses
              .map(
                (e) => `
              <tr>
                <td><strong>${escapeHtml(e.category)}</strong></td>
                <td class="num-col">${formatINR(e.budgeted)}</td>
                <td class="num-col">${formatINR(e.actual)}</td>
                <td>${escapeHtml(e.status)}</td>
                <td>${escapeHtml(e.mode)}</td>
                <td>${escapeHtml(e.notes || '-')}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
          <tfoot>
            <tr>
              <td>Total Monthly Fixed Expenses</td>
              <td class="num-col">${formatINR(m.totalBudgetedExp)}</td>
              <td class="num-col">${formatINR(m.totalActualExp)}</td>
              <td colspan="3">Paid: ${formatINR(m.paidExp)} | Pending: ${formatINR(m.dueExp)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div class="report-section">
        <h3>4. Problems, Practical Solutions &amp; Assigned Action Plan</h3>
        <table class="data-table">
          <thead>
            <tr><th>Issue</th><th>Practical Solution</th><th>Action Plan</th><th>Owner</th><th>Status</th></tr>
          </thead>
          <tbody>
            ${
              (state.problems || []).length
                ? state.problems
                    .map(
                      (p) => `
                  <tr>
                    <td><strong>${escapeHtml(p.issue)}</strong></td>
                    <td>${escapeHtml(p.solution || '-')}</td>
                    <td>${escapeHtml(p.actionPlan || '-')}</td>
                    <td><strong>${escapeHtml(p.owner || 'Unassigned')}</strong></td>
                    <td>${escapeHtml(p.status)} (${escapeHtml(p.priority)})</td>
                  </tr>
                `
                    )
                    .join('')
                : '<tr><td colspan="5">No issues documented.</td></tr>'
            }
          </tbody>
        </table>
      </div>

      <div class="report-signatures">
        <div class="sig-box">Managing Director</div>
        <div class="sig-box">Finance &amp; Accounts Lead</div>
        <div class="sig-box">Operations / Dispatch Lead</div>
      </div>
    `;
  }

  function renderAll() {
    if (!state) return;
    if (activeView === 'overview') renderOverview();
    if (activeView === 'position') renderPosition();
    if (activeView === 'orders') renderOrders();
    if (activeView === 'expenses') renderExpenses();
    if (activeView === 'problems') renderProblems();
    if (activeView === 'report') renderReport();
  }

  // Modals
  function openTxModal() {
    const accounts = state.financialPosition || [];
    openModal(
      'Record Rupee Entry',
      `
      <form id="txForm">
        <div class="form-grid">
          <div class="form-field">
            <label>Entry Type</label>
            <select name="type" class="form-control" required>
              <option value="Inflow">Inflow (+ Add to balance)</option>
              <option value="Outflow">Outflow (- Deduct from balance)</option>
            </select>
          </div>
          <div class="form-field">
            <label>Date</label>
            <input type="date" name="date" class="form-control" value="${todayISO()}" required />
          </div>
          <div class="form-field full">
            <label>Account</label>
            <select name="accountId" class="form-control" required>
              ${accounts.map((a) => `<option value="${escapeHtml(a.id)}">${escapeHtml(a.label)} (${formatINR(a.amount)})</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label>Amount (₹)</label>
            <input type="number" name="amount" min="1" step="1" class="form-control" placeholder="e.g. 5000" required />
          </div>
          <div class="form-field">
            <label>Party / Purpose</label>
            <input type="text" name="party" class="form-control" placeholder="Client, supplier, or expense" required />
          </div>
          <div class="form-field full">
            <label>Notes / Reference</label>
            <input type="text" name="note" class="form-control" placeholder="UPI ref, voucher #, or remarks" />
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" id="cancelModalBtn">Cancel</button>
          <button type="submit" class="btn btn-primary">Save Entry</button>
        </div>
      </form>
      `,
      (body) => {
        body.querySelector('#cancelModalBtn').addEventListener('click', closeModal);
        body.querySelector('#txForm').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const type = fd.get('type');
          const accountId = fd.get('accountId');
          const amount = Math.max(0, Number(fd.get('amount')) || 0);
          const acc = state.financialPosition.find((p) => p.id === accountId);
          if (!acc || amount <= 0) return;

          if (type === 'Inflow') {
            acc.amount = (Number(acc.amount) || 0) + amount;
          } else {
            acc.amount = Math.max(0, (Number(acc.amount) || 0) - amount);
          }

          state.transactions.unshift({
            id: uid('tx'),
            date: fd.get('date') || todayISO(),
            type,
            accountId,
            accountLabel: acc.label,
            amount,
            party: String(fd.get('party') || '').trim(),
            note: String(fd.get('note') || '').trim(),
          });

          persistState();
          closeModal();
          toast(`${type} of ${formatINR(amount)} recorded`);
          renderAll();
        });
      }
    );
  }

  function openOrderModal(orderId = null) {
    const existing = orderId ? state.orders.find((o) => o.id === orderId) : null;
    const nextNo = `WMX-${101 + (state.orders ? state.orders.length : 0)}`;
    openModal(
      existing ? `Edit Order ${existing.orderNo || ''}` : 'Add Client Order',
      `
      <form id="orderForm">
        <div class="form-grid">
          <div class="form-field">
            <label>Order Reference #</label>
            <input type="text" name="orderNo" class="form-control" value="${escapeHtml(existing ? existing.orderNo : nextNo)}" required />
          </div>
          <div class="form-field">
            <label>Target / Due Date</label>
            <input type="date" name="dueDate" class="form-control" value="${escapeHtml(existing ? existing.dueDate : todayISO())}" />
          </div>
          <div class="form-field full">
            <label>Client Name</label>
            <input type="text" name="clientName" class="form-control" value="${escapeHtml(existing ? existing.clientName : '')}" placeholder="Enter client / company name" required />
          </div>
          <div class="form-field">
            <label>Order Value (₹)</label>
            <input type="number" name="orderValue" min="0" step="1" class="form-control" value="${existing ? Number(existing.orderValue) : ''}" placeholder="0" required />
          </div>
          <div class="form-field">
            <label>Advance Received (₹)</label>
            <input type="number" name="advanceReceived" min="0" step="1" class="form-control" value="${existing ? Number(existing.advanceReceived) : 0}" required />
          </div>
          <div class="form-field">
            <label>Production Status</label>
            <select name="productionStatus" class="form-control">
              ${['Not Started', 'In Progress', 'Quality Check', 'Completed']
                .map((s) => `<option value="${s}" ${existing && existing.productionStatus === s ? 'selected' : ''}>${s}</option>`)
                .join('')}
            </select>
          </div>
          <div class="form-field">
            <label>Dispatch Status</label>
            <select name="dispatchStatus" class="form-control">
              ${['Pending', 'Packed', 'Dispatched', 'Delivered']
                .map((s) => `<option value="${s}" ${existing && existing.dispatchStatus === s ? 'selected' : ''}>${s}</option>`)
                .join('')}
            </select>
          </div>
          <div class="form-field full">
            <label>Notes</label>
            <input type="text" name="notes" class="form-control" value="${escapeHtml(existing ? existing.notes : '')}" placeholder="Payment terms, transport, or special notes" />
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" id="cancelModalBtn">Cancel</button>
          <button type="submit" class="btn btn-primary">${existing ? 'Update Order' : 'Save Order'}</button>
        </div>
      </form>
      `,
      (body) => {
        body.querySelector('#cancelModalBtn').addEventListener('click', closeModal);
        body.querySelector('#orderForm').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const payload = {
            id: existing ? existing.id : uid('ord'),
            orderNo: String(fd.get('orderNo') || '').trim(),
            clientName: String(fd.get('clientName') || '').trim(),
            orderValue: Math.max(0, Number(fd.get('orderValue')) || 0),
            advanceReceived: Math.max(0, Number(fd.get('advanceReceived')) || 0),
            productionStatus: fd.get('productionStatus'),
            dispatchStatus: fd.get('dispatchStatus'),
            dueDate: fd.get('dueDate') || '',
            notes: String(fd.get('notes') || '').trim(),
          };
          if (existing) {
            Object.assign(existing, payload);
            toast('Order updated');
          } else {
            state.orders.unshift(payload);
            toast('New order added');
          }
          persistState();
          closeModal();
          renderAll();
        });
      }
    );
  }

  function openOrderPaymentModal(orderId) {
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return;
    const balance = Math.max(0, (Number(order.orderValue) || 0) - (Number(order.advanceReceived) || 0));

    openModal(
      `Receive Payment — ${order.clientName}`,
      `
      <form id="payOrderForm">
        <div class="form-grid">
          <div class="form-field full">
            <div style="background:var(--blue-50);padding:10px 12px;border-radius:8px;font-size:13px">
              Order: <strong>${escapeHtml(order.orderNo)}</strong> · Balance Pending: <strong>${formatINR(balance)}</strong>
            </div>
          </div>
          <div class="form-field">
            <label>Amount Received (₹)</label>
            <input type="number" name="amount" min="1" max="${balance}" step="1" class="form-control" value="${balance}" required />
          </div>
          <div class="form-field">
            <label>Credit Into Account</label>
            <select name="accountId" class="form-control">
              <option value="bank">Bank &amp; UPI Balance</option>
              <option value="cash">Cash in Hand</option>
              <option value="none">Do not adjust Cash/Bank</option>
            </select>
          </div>
          <div class="form-field full">
            <label>Notes / Reference</label>
            <input type="text" name="note" class="form-control" value="Payment received for ${escapeHtml(order.orderNo)}" />
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" id="cancelModalBtn">Cancel</button>
          <button type="submit" class="btn btn-primary">Record Payment</button>
        </div>
      </form>
      `,
      (body) => {
        body.querySelector('#cancelModalBtn').addEventListener('click', closeModal);
        body.querySelector('#payOrderForm').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const amt = Math.max(0, Number(fd.get('amount')) || 0);
          const accId = fd.get('accountId');
          if (amt <= 0) return;

          order.advanceReceived = (Number(order.advanceReceived) || 0) + amt;

          if (accId !== 'none') {
            const acc = state.financialPosition.find((p) => p.id === accId);
            if (acc) {
              acc.amount = (Number(acc.amount) || 0) + amt;
              state.transactions.unshift({
                id: uid('tx'),
                date: todayISO(),
                type: 'Inflow',
                accountId: acc.id,
                accountLabel: acc.label,
                amount: amt,
                party: order.clientName,
                note: String(fd.get('note') || '').trim(),
              });
            }
          }

          persistState();
          closeModal();
          toast(`Received ${formatINR(amt)} from ${order.clientName}`);
          renderAll();
        });
      }
    );
  }

  function openProblemModal(probId = null) {
    const existing = probId ? state.problems.find((p) => p.id === probId) : null;
    openModal(
      existing ? 'Edit Issue & Action Plan' : 'Add Issue & Action Plan',
      `
      <form id="probForm">
        <div class="form-grid">
          <div class="form-field full">
            <label>Finance / Account Issue</label>
            <input type="text" name="issue" class="form-control" value="${escapeHtml(existing ? existing.issue : '')}" placeholder="Describe the current finance or account problem" required />
          </div>
          <div class="form-field">
            <label>Category</label>
            <select name="category" class="form-control">
              ${['Cash Flow', 'Receivables', 'Payables', 'Expenses', 'Order Tracking', 'Operations']
                .map((c) => `<option value="${c}" ${existing && existing.category === c ? 'selected' : ''}>${c}</option>`)
                .join('')}
            </select>
          </div>
          <div class="form-field">
            <label>Priority</label>
            <select name="priority" class="form-control">
              ${['High', 'Medium', 'Low']
                .map((p) => `<option value="${p}" ${existing && existing.priority === p ? 'selected' : ''}>${p}</option>`)
                .join('')}
            </select>
          </div>
          <div class="form-field full">
            <label>Practical Solution</label>
            <textarea name="solution" rows="2" class="form-control" placeholder="Agreed practical solution" required>${escapeHtml(existing ? existing.solution : '')}</textarea>
          </div>
          <div class="form-field full">
            <label>Action Plan Steps</label>
            <textarea name="actionPlan" rows="2" class="form-control" placeholder="Concrete execution steps" required>${escapeHtml(existing ? existing.actionPlan : '')}</textarea>
          </div>
          <div class="form-field">
            <label>Assigned Responsibility (Owner)</label>
            <input type="text" name="owner" class="form-control" value="${escapeHtml(existing ? existing.owner : '')}" placeholder="Person / role responsible" required />
          </div>
          <div class="form-field">
            <label>Target Date</label>
            <input type="date" name="targetDate" class="form-control" value="${escapeHtml(existing ? existing.targetDate : todayISO())}" />
          </div>
          <div class="form-field full">
            <label>Status</label>
            <select name="status" class="form-control">
              ${['Open', 'In Progress', 'Resolved']
                .map((s) => `<option value="${s}" ${existing && existing.status === s ? 'selected' : ''}>${s}</option>`)
                .join('')}
            </select>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" id="cancelModalBtn">Cancel</button>
          <button type="submit" class="btn btn-primary">${existing ? 'Update Issue' : 'Save Issue'}</button>
        </div>
      </form>
      `,
      (body) => {
        body.querySelector('#cancelModalBtn').addEventListener('click', closeModal);
        body.querySelector('#probForm').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const payload = {
            id: existing ? existing.id : uid('prob'),
            issue: String(fd.get('issue') || '').trim(),
            category: fd.get('category'),
            priority: fd.get('priority'),
            solution: String(fd.get('solution') || '').trim(),
            actionPlan: String(fd.get('actionPlan') || '').trim(),
            owner: String(fd.get('owner') || '').trim(),
            targetDate: fd.get('targetDate') || '',
            status: fd.get('status'),
          };
          if (existing) {
            Object.assign(existing, payload);
            toast('Action plan updated');
          } else {
            state.problems.unshift(payload);
            toast('Issue & action plan added');
          }
          persistState();
          closeModal();
          renderAll();
        });
      }
    );
  }

  function openCustomExpenseModal() {
    openModal(
      'Add Custom Monthly Expense Row',
      `
      <form id="customExpForm">
        <div class="form-grid">
          <div class="form-field full">
            <label>Expense Category Name</label>
            <input type="text" name="category" class="form-control" placeholder="e.g. Packaging, Courier, Software" required />
          </div>
          <div class="form-field">
            <label>Budgeted (₹)</label>
            <input type="number" name="budgeted" min="0" step="1" class="form-control" value="0" required />
          </div>
          <div class="form-field">
            <label>Actual / Due (₹)</label>
            <input type="number" name="actual" min="0" step="1" class="form-control" value="0" required />
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" id="cancelModalBtn">Cancel</button>
          <button type="submit" class="btn btn-primary">Add Row</button>
        </div>
      </form>
      `,
      (body) => {
        body.querySelector('#cancelModalBtn').addEventListener('click', closeModal);
        body.querySelector('#customExpForm').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const monthKey = state.activeMonth || currentMonthISO();
          const rows = ensureMonthExists(monthKey);
          rows.push({
            id: uid('exp'),
            category: String(fd.get('category') || '').trim(),
            budgeted: Math.max(0, Number(fd.get('budgeted')) || 0),
            actual: Math.max(0, Number(fd.get('actual')) || 0),
            status: 'Pending',
            paidDate: '',
            mode: 'Bank / UPI',
            notes: '',
          });
          persistState();
          closeModal();
          toast('Expense row added');
          renderExpenses();
        });
      }
    );
  }

  // Export helpers
  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportJson() {
    downloadFile(`welmox-finance-${todayISO()}.json`, JSON.stringify(state, null, 2), 'application/json');
    toast('Exported JSON backup');
  }

  function exportOrdersCsv() {
    const headers = ['Order No', 'Client Name', 'Order Value', 'Advance Received', 'Balance Pending', 'Production Status', 'Dispatch Status', 'Due Date', 'Notes'];
    const lines = [headers.join(',')];
    for (const o of state.orders || []) {
      const bal = Math.max(0, (Number(o.orderValue) || 0) - (Number(o.advanceReceived) || 0));
      const row = [o.orderNo, o.clientName, o.orderValue, o.advanceReceived, bal, o.productionStatus, o.dispatchStatus, o.dueDate, o.notes]
        .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`);
      lines.push(row.join(','));
    }
    downloadFile(`welmox-orders-${todayISO()}.csv`, lines.join('\n'), 'text/csv;charset=utf-8');
    toast('Exported Orders CSV');
  }

  async function openSecurityModal() {
    let secInfo = null;
    let usersList = [];
    try {
      const secRes = await fetch('/api/security/status', { cache: 'no-store' });
      if (secRes.status === 401) return showAuthScreen('Session expired.');
      if (secRes.ok) secInfo = await secRes.json();

      if (currentUser?.role === 'Admin') {
        const uRes = await fetch('/api/auth/users', { cache: 'no-store' });
        if (uRes.ok) {
          const data = await uRes.json();
          usersList = data.users || [];
        }
      }
    } catch {
      // fallback if network issue
    }

    const adminUsersHtml =
      currentUser?.role === 'Admin'
        ? `
      <div class="security-divider">
        <h4 style="margin:0 0 8px;color:var(--blue-950)">Staff Logins &amp; Staff Portal (Admin)</h4>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;background:var(--blue-50);border:1px solid var(--border-blue);border-radius:8px;margin-bottom:10px;font-size:12px">
          <span><strong>Staff Portal URL:</strong> <code>${escapeHtml(window.location.origin)}/staff</code></span>
          <a href="/staff" class="btn btn-outline btn-sm" style="text-decoration:none">Open</a>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:12px" id="usersListBox">
          ${usersList
            .map(
              (u) => `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 10px;border:1px solid var(--border);border-radius:8px">
              <div>
                <strong>${escapeHtml(u.name)}</strong>
                <span style="color:var(--text-light);font-size:12px">(@${escapeHtml(u.username)} · ${escapeHtml(u.role)})</span>
              </div>
              ${
                u.username !== currentUser.username
                  ? `<button type="button" class="btn btn-danger-soft btn-sm" data-del-user="${escapeHtml(u.username)}">Remove</button>`
                  : `<span class="badge badge-blue">You</span>`
              }
            </div>
          `
            )
            .join('')}
        </div>
        <form id="addUserForm" class="form-grid">
          <div class="form-field">
            <label>New Login ID</label>
            <input type="text" name="username" class="form-control" placeholder="e.g. accounts" required />
          </div>
          <div class="form-field">
            <label>Full Name</label>
            <input type="text" name="name" class="form-control" placeholder="e.g. Accounts Officer" required />
          </div>
          <div class="form-field">
            <label>Portal Role</label>
            <select name="role" class="form-control">
              <option value="Staff">Staff (Staff Portal /staff only)</option>
              <option value="Accounts">Accounts (Finance Entry)</option>
              <option value="Admin">Admin (Full Control)</option>
            </select>
          </div>
          <div class="form-field">
            <label>Password (min 6 chars)</label>
            <input type="password" name="password" minlength="6" class="form-control" placeholder="Set password" required />
          </div>
          <div class="form-field full" style="align-items:flex-end">
            <button type="submit" class="btn btn-outline btn-sm">+ Create Staff Login</button>
          </div>
        </form>
      </div>
      `
        : '';

    openModal(
      'Security, Password & Data Protection',
      `
      <div class="security-box">
        <div><strong>Encryption:</strong> ${escapeHtml(secInfo?.encryption || 'AES-256-GCM')}</div>
        <div><strong>Data Location:</strong> <code style="font-size:11.5px">${escapeHtml(secInfo?.dataPath || 'data/welmox-data.json')}</code></div>
        <div><strong>Auto Daily Backups:</strong> ${escapeHtml(String(secInfo?.backupCount ?? 0))} encrypted backup(s) in <code>data/backups/</code></div>
        <div style="margin-top:4px;color:var(--blue-900)">Tip: Also use <strong>Export JSON</strong> weekly and save a copy to Google Drive / OneDrive with 2FA enabled.</div>
      </div>

      <h4 style="margin:0 0 10px;color:var(--blue-950)">Change Your Login ID &amp; Password</h4>
      <form id="changePwForm">
        <div class="form-grid">
          <div class="form-field">
            <label>Login ID</label>
            <input type="text" name="newUsername" class="form-control" value="${escapeHtml(currentUser?.username || '')}" required />
          </div>
          <div class="form-field">
            <label>Current Password</label>
            <input type="password" name="currentPassword" class="form-control" required />
          </div>
          <div class="form-field full">
            <label>New Password (min 6 characters)</label>
            <input type="password" name="newPassword" minlength="6" class="form-control" placeholder="Enter strong new password" required />
          </div>
        </div>
        <div class="form-actions" style="margin-top:12px">
          <button type="submit" class="btn btn-primary">Update Credentials</button>
        </div>
      </form>
      ${adminUsersHtml}
      `,
      (body) => {
        body.querySelector('#changePwForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const res = await fetch('/api/auth/change-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              newUsername: fd.get('newUsername'),
              currentPassword: fd.get('currentPassword'),
              newPassword: fd.get('newPassword'),
            }),
          });
          const out = await res.json();
          if (!res.ok) {
            toast(out.error || 'Could not update password');
            return;
          }
          currentUser.username = out.username;
          currentUser.mustChangePassword = false;
          showAppShell(currentUser);
          toast('Login ID & password updated');
          closeModal();
        });

        const addUserForm = body.querySelector('#addUserForm');
        if (addUserForm) {
          addUserForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const res = await fetch('/api/auth/users', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                username: fd.get('username'),
                name: fd.get('name'),
                role: fd.get('role'),
                password: fd.get('password'),
              }),
            });
            const out = await res.json();
            if (!res.ok) {
              toast(out.error || 'Failed to add user');
              return;
            }
            toast('New staff login created');
            openSecurityModal();
          });
        }

        body.querySelectorAll('[data-del-user]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const uname = btn.dataset.delUser;
            if (!confirm(`Remove login "${uname}"?`)) return;
            const res = await fetch(`/api/auth/users/${encodeURIComponent(uname)}`, { method: 'DELETE' });
            const out = await res.json();
            if (!res.ok) {
              toast(out.error || 'Could not remove user');
              return;
            }
            toast(`Removed user ${uname}`);
            openSecurityModal();
          });
        });
      }
    );
  }

  async function resetMode(mode) {
    const label = mode === 'demo' ? 'load sample demo data' : 'reset all values to ₹0';
    if (!confirm(`Are you sure you want to ${label}? This replaces current data.`)) return;
    try {
      const res = await fetch('/api/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      });
      if (res.status === 401) {
        showAuthScreen('Session expired.');
        return;
      }
      if (!res.ok) throw new Error('Reset failed');
      state = await res.json();
      toast(mode === 'demo' ? 'Sample data loaded' : 'Reset to ₹0 complete');
      renderAll();
    } catch {
      toast('Could not reset via server');
    }
  }

  async function loadProtectedData() {
    const res = await fetch('/api/data', { cache: 'no-store' });
    if (res.status === 401) {
      showAuthScreen();
      return false;
    }
    if (!res.ok) throw new Error('Failed to load data');
    state = await res.json();
    if (!state.activeMonth) state.activeMonth = currentMonthISO();
    ensureMonthExists(state.activeMonth);
    setSyncState('saved', 'Encrypted & saved');
    renderAll();
    return true;
  }

  // Initialization & Event Binding
  async function init() {
    // Login Screen Listeners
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
        if (showAppShell(out.user)) {
          await loadProtectedData();
          toast(`Welcome, ${out.user.name}`);
        }
      } catch {
        errEl.textContent = 'Cannot reach server. Make sure Welmox Finance server is running.';
        errEl.classList.remove('hidden');
      }
    });

    document.getElementById('btnLogout').addEventListener('click', async () => {
      await fetch('/api/logout', { method: 'POST' }).catch(() => {});
      showAuthScreen();
      toast('Signed out securely');
    });

    document.getElementById('btnSecurityModal').addEventListener('click', openSecurityModal);
    document.getElementById('bannerChangePwBtn').addEventListener('click', openSecurityModal);

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    document.querySelectorAll('[data-goto]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.goto));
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

    document.getElementById('quickAddTxBtn').addEventListener('click', openTxModal);
    document.getElementById('btnAddTx').addEventListener('click', openTxModal);
    document.getElementById('quickAddOrderBtn').addEventListener('click', () => openOrderModal());
    document.getElementById('btnAddOrder').addEventListener('click', () => openOrderModal());
    document.getElementById('btnAddProblem').addEventListener('click', () => openProblemModal());
    document.getElementById('btnCopyPrevMonth').addEventListener('click', openCustomExpenseModal);

    document.getElementById('quickPrintBtn').addEventListener('click', () => {
      switchView('report');
      setTimeout(() => window.print(), 120);
    });
    document.getElementById('btnPrintReport').addEventListener('click', () => window.print());

    document.getElementById('txFilterAccount').addEventListener('change', renderTransactions);
    document.getElementById('txFilterType').addEventListener('change', renderTransactions);

    document.getElementById('orderSearch').addEventListener('input', renderOrders);
    document.getElementById('orderFilterProd').addEventListener('change', renderOrders);
    document.getElementById('orderFilterDisp').addEventListener('change', renderOrders);

    document.getElementById('problemSearch').addEventListener('input', renderProblems);
    document.getElementById('problemFilterStatus').addEventListener('change', renderProblems);
    document.getElementById('problemFilterPriority').addEventListener('change', renderProblems);

    document.getElementById('expenseMonthPicker').addEventListener('change', (e) => {
      if (!e.target.value) return;
      state.activeMonth = e.target.value;
      ensureMonthExists(state.activeMonth);
      persistState();
      renderExpenses();
    });

    document.getElementById('btnLoadDemo').addEventListener('click', () => resetMode('demo'));
    document.getElementById('btnResetBlank').addEventListener('click', () => resetMode('blank'));
    document.getElementById('btnExportJson').addEventListener('click', exportJson);
    document.getElementById('btnExportCsv').addEventListener('click', exportOrdersCsv);

    // Check active session on page load
    try {
      const authRes = await fetch('/api/auth/me', { cache: 'no-store' });
      if (!authRes.ok) {
        showAuthScreen();
        return;
      }
      const authData = await authRes.json();
      if (showAppShell(authData.user)) {
        await loadProtectedData();
      }
    } catch {
      showAuthScreen('Cannot connect to server.');
    }
  }

  init();
})();

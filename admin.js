'use strict';

const ADMIN_PASS = 'alibaba2026';

const STATUS_CONFIG = {
  new:       { label: 'New Order',  color: '#e74c3c', next: 'preparing', nextLabel: 'Start Preparing' },
  preparing: { label: 'Preparing',  color: '#f39c12', next: 'ready',     nextLabel: 'Mark Ready' },
  ready:     { label: 'Ready',      color: '#27ae60', next: 'delivered', nextLabel: 'Mark Delivered' },
  delivered: { label: 'Done',       color: '#7f8c8d', next: null,        nextLabel: '' },
};

let statusFilter = 'all';
let refreshTimer;

/* ══════════════════════════════════════════
   STORAGE
══════════════════════════════════════════ */
function loadOrders() { try { return JSON.parse(localStorage.getItem('alibaba_orders') || '[]'); } catch { return []; } }
function saveOrders(o) { localStorage.setItem('alibaba_orders', JSON.stringify(o)); }

/* ══════════════════════════════════════════
   FORMAT
══════════════════════════════════════════ */
const fmt = n => '₩' + n.toLocaleString('ko-KR');
function fmtDate(iso) {
  return new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
}
function timeAgo(iso) {
  const diff = Math.floor((Date.now() - new Date(iso)) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

/* ══════════════════════════════════════════
   AUTH
══════════════════════════════════════════ */
function doLogin() {
  const pass = document.getElementById('loginPass').value;
  if (pass === ADMIN_PASS) {
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('dashboard').style.display = 'flex';
    startDashboard();
  } else {
    document.getElementById('loginError').textContent = 'Incorrect password.';
  }
}
function doLogout() {
  document.getElementById('dashboard').style.display = 'none';
  document.getElementById('loginScreen').style.display = 'flex';
  document.getElementById('loginPass').value = '';
  clearInterval(refreshTimer);
}

/* ══════════════════════════════════════════
   DASHBOARD
══════════════════════════════════════════ */
function startDashboard() {
  renderOrders();
  updateClock();
  setInterval(updateClock, 1000);
  refreshTimer = setInterval(() => { renderOrders(); renderAdminHistory(); renderStats(); }, 10000);

  document.querySelectorAll('.filter-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      statusFilter = btn.dataset.status;
      renderOrders();
    });
  });

  document.getElementById('adminSearch').addEventListener('input', renderAdminHistory);
  document.getElementById('adminPayFilter').addEventListener('change', renderAdminHistory);
  document.getElementById('adminTypeFilter').addEventListener('change', renderAdminHistory);
}

function updateClock() {
  document.getElementById('topbarTime').textContent =
    new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function switchView(view) {
  document.querySelectorAll('.view').forEach(v => v.style.display = 'none');
  document.querySelectorAll('.sidebar-link').forEach(l => l.classList.remove('active'));
  document.getElementById(`view${view.charAt(0).toUpperCase() + view.slice(1)}`).style.display = 'block';
  document.querySelector(`[data-view="${view}"]`).classList.add('active');
  const titles = { orders: 'Live Orders', history: 'Order History', stats: 'Statistics' };
  document.getElementById('topbarTitle').textContent = titles[view];
  if (view === 'history') renderAdminHistory();
  if (view === 'stats') renderStats();
}

/* ══════════════════════════════════════════
   LIVE ORDERS
══════════════════════════════════════════ */
function renderOrders() {
  const orders = loadOrders();
  const active = orders.filter(o => o.status !== 'delivered');
  document.getElementById('pendingBadge').textContent = active.filter(o => o.status === 'new').length;

  const filtered = statusFilter === 'all'
    ? orders.filter(o => o.status !== 'delivered')
    : orders.filter(o => o.status === statusFilter);

  const grid = document.getElementById('ordersGrid');
  if (!filtered.length) {
    grid.innerHTML = `<div class="orders-empty">
      <div style="font-size:3rem;margin-bottom:1rem">📭</div>
      <p>No ${statusFilter === 'all' ? 'active' : statusFilter} orders right now.</p>
    </div>`;
    return;
  }

  grid.innerHTML = filtered.map(order => {
    const cfg = STATUS_CONFIG[order.status];
    return `
    <div class="order-card order-card-${order.status}">
      <div class="order-card-header">
        <div class="order-card-receipt">#${order.receiptNo}</div>
        <span class="order-status-badge" style="background:${cfg.color}20;color:${cfg.color}">${cfg.label}</span>
        <div class="order-card-time">${timeAgo(order.date)}</div>
      </div>
      <div class="order-card-customer">
        <div class="ocust-name">${order.customer.name}</div>
        <div class="ocust-phone">📞 ${order.customer.phone}</div>
        ${order.type === 'delivery' && order.customer.address
          ? `<div class="ocust-address">📍 ${order.customer.address}</div>` : ''}
        <div class="ocust-type">${order.type === 'delivery' ? '🛵 Delivery' : '🏃 Pickup'} · ${payIcon(order.payment)} ${cap(order.payment)}</div>
      </div>
      <div class="order-card-items">
        ${order.items.map(i => `
          <div class="order-item-row">
            <span>${i.emoji} ${i.name}</span>
            <span class="oitem-qty">×${i.qty}</span>
            <span class="oitem-price">${fmt(i.price * i.qty)}</span>
          </div>`).join('')}
      </div>
      ${order.note ? `<div class="order-note">📝 ${order.note}</div>` : ''}
      <div class="order-card-footer">
        <div class="order-total">${fmt(order.total)}</div>
        ${cfg.next ? `<button class="btn-next-status" data-id="${order.id}" data-next="${cfg.next}">${cfg.nextLabel}</button>` : '<span class="order-done-label">Completed</span>'}
      </div>
    </div>
  `}).join('');

  grid.querySelectorAll('.btn-next-status').forEach(btn => {
    btn.addEventListener('click', () => advanceStatus(parseInt(btn.dataset.id, 10), btn.dataset.next));
  });
}

function advanceStatus(id, newStatus) {
  const orders = loadOrders();
  const order = orders.find(o => o.id === id);
  if (!order) return;
  order.status = newStatus;
  saveOrders(orders);
  renderOrders();
  showToast(`Order #${order.receiptNo} → ${STATUS_CONFIG[newStatus].label}`);
}

/* ══════════════════════════════════════════
   HISTORY
══════════════════════════════════════════ */
function renderAdminHistory() {
  const orders = loadOrders();
  const search = document.getElementById('adminSearch').value.toLowerCase();
  const payFilter = document.getElementById('adminPayFilter').value;
  const typeFilter = document.getElementById('adminTypeFilter').value;

  const filtered = orders.filter(o => {
    const matchPay = payFilter === 'all' || o.payment === payFilter;
    const matchType = typeFilter === 'all' || o.type === typeFilter;
    const matchSearch = !search ||
      o.receiptNo.includes(search) ||
      o.customer.name.toLowerCase().includes(search) ||
      o.customer.phone.includes(search) ||
      o.items.some(i => i.name.toLowerCase().includes(search));
    return matchPay && matchType && matchSearch;
  });

  const list = document.getElementById('adminHistList');
  if (!filtered.length) {
    list.innerHTML = '<div class="history-empty"><div class="history-empty-icon">📋</div><p>No orders found.</p></div>';
    return;
  }

  list.innerHTML = filtered.map(o => {
    const cfg = STATUS_CONFIG[o.status];
    return `
    <div class="receipt-card">
      <div class="receipt-header" data-id="${o.id}">
        <div>
          <div class="receipt-no">Receipt #${o.receiptNo}</div>
          <div class="receipt-date">${fmtDate(o.date)} · ${o.customer.name} · ${o.customer.phone}</div>
        </div>
        <span class="order-status-badge" style="background:${cfg.color}20;color:${cfg.color};margin-right:0.5rem">${cfg.label}</span>
        <span class="pay-badge pay-${o.payment}">${payIcon(o.payment)} ${cap(o.payment)}</span>
        <div class="receipt-total">${fmt(o.total)}</div>
        <span style="color:rgba(240,232,216,0.3);font-size:0.8rem;margin-left:0.5rem">▾</span>
      </div>
      <div class="receipt-body" id="hbody-${o.id}">
        <div class="receipt-items">
          <table>
            <thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
            <tbody>
              ${o.items.map(i => `<tr><td>${i.emoji} ${i.name}</td><td>${i.qty}</td><td>${fmt(i.price)}</td><td>${fmt(i.price * i.qty)}</td></tr>`).join('')}
              ${o.deliveryFee ? `<tr><td colspan="3" style="color:rgba(240,232,216,0.4)">Delivery fee</td><td>${fmt(o.deliveryFee)}</td></tr>` : ''}
            </tbody>
          </table>
        </div>
        ${o.customer.address ? `<div class="receipt-note">📍 ${o.customer.address}</div>` : ''}
        ${o.note ? `<div class="receipt-note">📝 ${o.note}</div>` : ''}
        <div class="receipt-actions">
          ${cfg.next ? `<button class="btn-next-status" data-id="${o.id}" data-next="${cfg.next}">${cfg.nextLabel}</button>` : ''}
        </div>
      </div>
    </div>
  `}).join('');

  list.querySelectorAll('.receipt-header').forEach(h => {
    h.addEventListener('click', () => {
      document.getElementById(`hbody-${h.dataset.id}`).classList.toggle('open');
    });
  });
  list.querySelectorAll('.btn-next-status').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      advanceStatus(parseInt(btn.dataset.id, 10), btn.dataset.next);
      renderAdminHistory();
    });
  });
}

/* ══════════════════════════════════════════
   STATS
══════════════════════════════════════════ */
function renderStats() {
  const orders = loadOrders();
  if (!orders.length) {
    document.getElementById('statsContent').innerHTML = '<div class="history-empty"><div class="history-empty-icon">📊</div><p>No data yet.</p></div>';
    return;
  }

  const totalRev = orders.reduce((s, o) => s + o.total, 0);
  const avgOrder = Math.round(totalRev / orders.length);
  const byPayment = { card: 0, transfer: 0, cash: 0 };
  const byType    = { delivery: 0, pickup: 0 };
  const itemCount = {};

  orders.forEach(o => {
    byPayment[o.payment] = (byPayment[o.payment] || 0) + o.total;
    byType[o.type] = (byType[o.type] || 0) + 1;
    o.items.forEach(i => { itemCount[i.name] = (itemCount[i.name] || 0) + i.qty; });
  });

  const topItems = Object.entries(itemCount).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const maxQty = topItems[0]?.[1] || 1;

  document.getElementById('statsContent').innerHTML = `
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-label">Total Orders</div><div class="stat-value">${orders.length}</div></div>
      <div class="stat-card"><div class="stat-label">Total Revenue</div><div class="stat-value">${fmt(totalRev)}</div></div>
      <div class="stat-card"><div class="stat-label">Avg Order Value</div><div class="stat-value">${fmt(avgOrder)}</div></div>
      <div class="stat-card"><div class="stat-label">Delivery Orders</div><div class="stat-value">${byType.delivery}</div></div>
    </div>

    <div class="stats-row">
      <div class="stats-block">
        <h3>Payment Breakdown</h3>
        ${Object.entries(byPayment).map(([k, v]) => `
          <div class="pay-stat-row">
            <span>${payIcon(k)} ${cap(k)}</span>
            <div class="pay-bar-wrap">
              <div class="pay-bar" style="width:${totalRev ? Math.round(v / totalRev * 100) : 0}%"></div>
            </div>
            <span class="pay-stat-val">${fmt(v)}</span>
          </div>`).join('')}
      </div>

      <div class="stats-block">
        <h3>Top Items</h3>
        ${topItems.map(([name, qty]) => `
          <div class="item-stat-row">
            <span class="item-stat-name">${name}</span>
            <div class="pay-bar-wrap">
              <div class="pay-bar pay-bar-gold" style="width:${Math.round(qty / maxQty * 100)}%"></div>
            </div>
            <span class="item-stat-qty">${qty} sold</span>
          </div>`).join('')}
      </div>
    </div>
  `;
}

/* ══════════════════════════════════════════
   TOAST
══════════════════════════════════════════ */
let toastTimer;
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
}

/* ══════════════════════════════════════════
   HELPERS
══════════════════════════════════════════ */
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
function payIcon(p) { return { card: '💳', transfer: '🏦', cash: '💵' }[p] || ''; }

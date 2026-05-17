'use strict';

/* ══════════════════════════════════════════
   MENU DATA
══════════════════════════════════════════ */
const MENU = [
  { id: 1,  name: 'Tandoori',    category: 'Grills',  price: 13000, emoji: '🍗', desc: 'Clay-oven roasted chicken, smoky & tender' },
  { id: 2,  name: 'Tikka',       category: 'Grills',  price: 12000, emoji: '🍢', desc: 'Marinated chicken tikka with spiced yogurt' },
  { id: 3,  name: 'Shawarma',    category: 'Wraps',   price: 11000, emoji: '🌯', desc: 'Slow-roasted meat wrap with garlic sauce' },
  { id: 4,  name: 'Beef',        category: 'Grills',  price: 14000, emoji: '🥩', desc: 'Grilled premium beef with Mediterranean spices' },
  { id: 5,  name: 'Lamb',        category: 'Grills',  price: 15000, emoji: '🍖', desc: 'Tender slow-cooked lamb with herbs' },
  { id: 6,  name: 'Roast',       category: 'Grills',  price: 11000, emoji: '🍳', desc: 'Herb-crusted roast with seasonal vegetables' },
  { id: 7,  name: 'Hummus',      category: 'Sides',   price: 6000,  emoji: '🫙', desc: 'Creamy chickpea hummus with olive oil' },
  { id: 8,  name: 'Falafel',     category: 'Sides',   price: 5000,  emoji: '🧆', desc: 'Crispy fried chickpea balls with tahini' },
  { id: 9,  name: 'Rice',        category: 'Sides',   price: 2000,  emoji: '🍚', desc: 'Fragrant basmati rice pilaf' },
  { id: 10, name: 'Bread',       category: 'Sides',   price: 1000,  emoji: '🫓', desc: 'Freshly baked flatbread' },
  { id: 11, name: 'Bolognese',   category: 'Pasta',   price: 10000, emoji: '🍝', desc: 'Rich meat sauce pasta, Mediterranean style' },
  { id: 12, name: 'Lemon Drink', category: 'Drinks',  price: 4000,  emoji: '🍋', desc: 'Fresh lemon juice with mint' },
];

const DELIVERY_FEE = 3000;
const CATEGORIES = ['All', ...new Set(MENU.map(i => i.category))];

/* ══════════════════════════════════════════
   STATE
══════════════════════════════════════════ */
let cart = {};
let activeCategory = 'All';
let orderType = 'delivery';

/* ══════════════════════════════════════════
   STORAGE HELPERS
══════════════════════════════════════════ */
function loadCounter() { return parseInt(localStorage.getItem('alibaba_counter') || '0', 10); }
function saveCounter(n) { localStorage.setItem('alibaba_counter', String(n)); }
function loadOrders() { try { return JSON.parse(localStorage.getItem('alibaba_orders') || '[]'); } catch { return []; } }
function saveOrders(o) { localStorage.setItem('alibaba_orders', JSON.stringify(o)); }

/* ══════════════════════════════════════════
   FORMAT
══════════════════════════════════════════ */
const fmt = n => '₩' + n.toLocaleString('ko-KR');
function fmtDate(iso) {
  return new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
}

/* ══════════════════════════════════════════
   NAVBAR
══════════════════════════════════════════ */
window.addEventListener('scroll', () => {
  document.getElementById('navbar').classList.toggle('scrolled', window.scrollY > 50);
});
document.getElementById('hamburger').addEventListener('click', () => {
  document.getElementById('mobileMenu').classList.toggle('open');
});
function closeMobileMenu() { document.getElementById('mobileMenu').classList.remove('open'); }

/* ══════════════════════════════════════════
   ORDER TYPE TOGGLE
══════════════════════════════════════════ */
document.querySelectorAll('.type-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.type-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    orderType = btn.dataset.type;
    const isDelivery = orderType === 'delivery';
    document.getElementById('addressGroup').style.display = isDelivery ? 'block' : 'none';
    document.getElementById('deliveryFeeRow').style.display = isDelivery ? 'flex' : 'none';
    updateTotals();
  });
});

/* ══════════════════════════════════════════
   MENU
══════════════════════════════════════════ */
function buildCategoryTabs() {
  const tabs = document.getElementById('categoryTabs');
  tabs.innerHTML = CATEGORIES.map(cat => `
    <button class="tab-btn ${cat === activeCategory ? 'active' : ''}" data-cat="${cat}">${cat}</button>
  `).join('');
  tabs.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => { activeCategory = btn.dataset.cat; buildCategoryTabs(); renderMenu(); });
  });
}

function renderMenu() {
  const items = activeCategory === 'All' ? MENU : MENU.filter(i => i.category === activeCategory);
  document.getElementById('menuGrid').innerHTML = items.map(item => `
    <div class="menu-card">
      <div class="menu-card-img">${item.emoji}</div>
      <div class="menu-card-body">
        <div class="menu-card-name">${item.name}</div>
        <div class="menu-card-desc">${item.desc}</div>
        <div style="margin-top:0.4rem"><span class="menu-card-tag">${item.category}</span></div>
        <div class="menu-card-footer">
          <div class="menu-price">${fmt(item.price)}</div>
          <button class="add-btn" data-id="${item.id}">+</button>
        </div>
      </div>
    </div>
  `).join('');
  document.getElementById('menuGrid').querySelectorAll('.add-btn').forEach(btn => {
    btn.addEventListener('click', () => addToCart(parseInt(btn.dataset.id, 10)));
  });
}

/* ══════════════════════════════════════════
   CART
══════════════════════════════════════════ */
function addToCart(id) {
  cart[id] = (cart[id] || 0) + 1;
  updateCartUI();
  const item = MENU.find(i => i.id === id);
  showToast(`${item.emoji} ${item.name} added`);
}
function setQty(id, qty) {
  if (qty < 1) { delete cart[id]; } else { cart[id] = qty; }
  updateCartUI();
}
function cartItems() {
  return Object.entries(cart).map(([id, qty]) => ({ ...MENU.find(i => i.id === parseInt(id, 10)), qty }));
}
function cartSubtotal() { return cartItems().reduce((s, i) => s + i.price * i.qty, 0); }
function cartCount() { return Object.values(cart).reduce((s, q) => s + q, 0); }

function updateCartUI() {
  document.getElementById('cartCount').textContent = cartCount();
  renderCartPanel();
  renderDrawer();
  updateTotals();
}

function updateTotals() {
  const sub = cartSubtotal();
  const fee = orderType === 'delivery' ? DELIVERY_FEE : 0;
  const total = sub + fee;
  const el = document.getElementById('subtotal');
  const tot = document.getElementById('totalAmount');
  const feeAmt = document.getElementById('deliveryFeeAmt');
  if (el) el.textContent = fmt(sub);
  if (tot) tot.textContent = fmt(total);
  if (feeAmt) feeAmt.textContent = fmt(fee);
}

function renderCartPanel() {
  const items = cartItems();
  document.getElementById('cartEmpty').style.display = items.length ? 'none' : 'block';
  document.getElementById('cartFooter').style.display = items.length ? 'block' : 'none';

  const container = document.getElementById('cartItems');
  container.innerHTML = items.map(item => `
    <div class="cart-item">
      <div class="cart-item-emoji">${item.emoji}</div>
      <div class="cart-item-info">
        <div class="cart-item-name">${item.name}</div>
        <div class="cart-item-price">${fmt(item.price)} each · ${fmt(item.price * item.qty)}</div>
      </div>
      <div class="qty-control">
        <button class="qty-btn" data-action="dec" data-id="${item.id}">−</button>
        <span class="qty-value">${item.qty}</span>
        <button class="qty-btn" data-action="inc" data-id="${item.id}">+</button>
      </div>
    </div>
  `).join('');
  container.querySelectorAll('.qty-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = parseInt(btn.dataset.id, 10);
      setQty(id, btn.dataset.action === 'inc' ? (cart[id] || 0) + 1 : (cart[id] || 0) - 1);
    });
  });
}

/* ══════════════════════════════════════════
   DRAWER
══════════════════════════════════════════ */
document.getElementById('cartToggleBtn').addEventListener('click', () => {
  document.getElementById('cartDrawer').classList.add('open');
  document.getElementById('drawerOverlay').classList.add('open');
});
document.getElementById('drawerClose').addEventListener('click', closeDrawer);
document.getElementById('drawerOverlay').addEventListener('click', closeDrawer);
function closeDrawer() {
  document.getElementById('cartDrawer').classList.remove('open');
  document.getElementById('drawerOverlay').classList.remove('open');
}

function renderDrawer() {
  const items = cartItems();
  const el = document.getElementById('drawerItems');
  const footer = document.getElementById('drawerFooter');
  if (!items.length) {
    el.innerHTML = '<div class="drawer-empty">Your cart is empty</div>';
    footer.style.display = 'none';
    return;
  }
  footer.style.display = 'flex';
  footer.style.flexDirection = 'column';
  footer.style.gap = '1rem';
  el.innerHTML = items.map(item => `
    <div class="cart-item">
      <div class="cart-item-emoji">${item.emoji}</div>
      <div class="cart-item-info">
        <div class="cart-item-name">${item.name}</div>
        <div class="cart-item-price">${fmt(item.price)} × ${item.qty}</div>
      </div>
      <div class="qty-control">
        <button class="qty-btn" data-action="dec" data-id="${item.id}">−</button>
        <span class="qty-value">${item.qty}</span>
        <button class="qty-btn" data-action="inc" data-id="${item.id}">+</button>
      </div>
    </div>
  `).join('');
  el.querySelectorAll('.qty-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = parseInt(btn.dataset.id, 10);
      setQty(id, btn.dataset.action === 'inc' ? (cart[id] || 0) + 1 : (cart[id] || 0) - 1);
    });
  });
  document.getElementById('drawerTotal').textContent = fmt(cartSubtotal());
}

/* ══════════════════════════════════════════
   PLACE ORDER
══════════════════════════════════════════ */
document.getElementById('placeOrderBtn').addEventListener('click', () => {
  const items = cartItems();
  if (!items.length) return showToast('Your cart is empty');

  const name = document.getElementById('custName').value.trim();
  const phone = document.getElementById('custPhone').value.trim();
  const address = document.getElementById('custAddress').value.trim();
  const note = document.getElementById('orderNote').value.trim();
  const payment = document.querySelector('input[name="payment"]:checked').value;

  if (!name) return showToast('Please enter your name', 'error');
  if (!phone) return showToast('Please enter your phone number', 'error');
  if (orderType === 'delivery' && !address) return showToast('Please enter your delivery address', 'error');

  const counter = loadCounter() + 1;
  saveCounter(counter);

  const order = {
    id: counter,
    receiptNo: String(counter).padStart(4, '0'),
    date: new Date().toISOString(),
    customer: { name, phone, address: orderType === 'delivery' ? address : '' },
    type: orderType,
    items: items.map(i => ({ id: i.id, name: i.name, emoji: i.emoji, price: i.price, qty: i.qty })),
    subtotal: cartSubtotal(),
    deliveryFee: orderType === 'delivery' ? DELIVERY_FEE : 0,
    total: cartSubtotal() + (orderType === 'delivery' ? DELIVERY_FEE : 0),
    payment,
    note,
    status: 'new',
  };

  const orders = loadOrders();
  orders.unshift(order);
  saveOrders(orders);

  cart = {};
  document.getElementById('custName').value = '';
  document.getElementById('custPhone').value = '';
  document.getElementById('custAddress').value = '';
  document.getElementById('orderNote').value = '';
  updateCartUI();

  showToast(`✅ Order #${order.receiptNo} placed! Track it below.`);
  setTimeout(() => {
    document.getElementById('track').scrollIntoView({ behavior: 'smooth' });
    document.getElementById('trackInput').value = order.receiptNo;
    trackOrder(order.receiptNo);
  }, 900);
});

/* ══════════════════════════════════════════
   ORDER TRACKING
══════════════════════════════════════════ */
const STATUS_STEPS = [
  { key: 'new',       label: 'Order Received',  icon: '✅', desc: 'We got your order!' },
  { key: 'preparing', label: 'Preparing',        icon: '👨‍🍳', desc: 'Our kitchen is working on it.' },
  { key: 'ready',     label: 'Ready',            icon: '🎉', desc: 'Your order is ready!' },
  { key: 'delivered', label: 'Delivered / Done', icon: '🛵', desc: 'Enjoy your meal!' },
];

document.getElementById('trackBtn').addEventListener('click', () => {
  trackOrder(document.getElementById('trackInput').value.trim());
});
document.getElementById('trackInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') trackOrder(document.getElementById('trackInput').value.trim());
});

function trackOrder(query) {
  const orders = loadOrders();
  const order = orders.find(o => o.receiptNo === query.padStart(4, '0') || String(o.id) === query);
  const el = document.getElementById('trackResult');

  if (!order) {
    el.innerHTML = `<div class="track-not-found">No order found for "${query}"</div>`;
    return;
  }

  const currentIdx = STATUS_STEPS.findIndex(s => s.key === order.status);

  el.innerHTML = `
    <div class="track-card">
      <div class="track-card-header">
        <div>
          <div class="track-receipt">Receipt #${order.receiptNo}</div>
          <div class="track-meta">${fmtDate(order.date)} · ${order.type === 'delivery' ? '🛵 Delivery' : '🏃 Pickup'} · ${order.customer.name}</div>
        </div>
        <div class="track-total">${fmt(order.total)}</div>
      </div>
      <div class="track-steps">
        ${STATUS_STEPS.map((s, i) => `
          <div class="track-step ${i <= currentIdx ? 'done' : ''} ${i === currentIdx ? 'active' : ''}">
            <div class="track-step-dot">${i <= currentIdx ? s.icon : ''}</div>
            <div class="track-step-info">
              <div class="track-step-label">${s.label}</div>
              ${i === currentIdx ? `<div class="track-step-desc">${s.desc}</div>` : ''}
            </div>
          </div>
        `).join('')}
      </div>
      <div class="track-items">
        ${order.items.map(i => `<span class="track-item-chip">${i.emoji} ${i.name} ×${i.qty}</span>`).join('')}
      </div>
      ${order.note ? `<div class="track-note">📝 ${order.note}</div>` : ''}
    </div>
  `;
}

/* ══════════════════════════════════════════
   TOAST
══════════════════════════════════════════ */
let toastTimer;
function showToast(msg, type = 'success') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast show ${type === 'error' ? 'toast-error' : ''}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3000);
}

/* ══════════════════════════════════════════
   INIT
══════════════════════════════════════════ */
buildCategoryTabs();
renderMenu();
updateCartUI();

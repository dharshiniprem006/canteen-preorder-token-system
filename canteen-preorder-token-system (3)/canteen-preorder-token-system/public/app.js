(() => {
'use strict';

/* =====================================================================
   Helpers
   ===================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const tok = n => '#' + String(n).padStart(3, '0');
const orderCode = o => 'ORD-' + String(o._id).slice(-6).toUpperCase();
const fmtTime = d => new Date(d).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
const fmtDT = d => new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const fmtDate = d => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
const app = $('#app');
const CAT_ICON = { Breakfast: '🥞', Meals: '🍛', Snacks: '🥪', Beverages: '☕', Desserts: '🍮', 'Fast Food': '🍔', Other: '🍽️' };
const STEPS = ['PLACED', 'PREPARING', 'READY', 'COLLECTED'];
const STEP_ICON = ['bi-receipt', 'bi-fire', 'bi-bag-check', 'bi-check2-all'];

let me = null;
let timers = [];
const clearTimers = () => { timers.forEach(clearInterval); timers = []; };
const every = (ms, fn) => timers.push(setInterval(fn, ms));
const act = {}; // data-act handlers

document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]');
  if (t && act[t.dataset.act]) act[t.dataset.act](t, e);
});

async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch('/api' + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined
  });
  let data = {};
  try { data = await res.json(); } catch (_) { /* empty body */ }
  if (!res.ok) {
    const err = new Error(data.error || 'Something went wrong. Please try again.');
    err.status = res.status;
    if (res.status === 401 && me) sessionExpired();
    throw err;
  }
  return data;
}

function sessionExpired() {
  me = null;
  toast('Your session ended. Please log in again.', 'warning');
  renderLanding();
}

function toast(message, type = 'ink') {
  const cls = { success: 'text-bg-success', danger: 'text-bg-danger', warning: 'text-bg-warning', ink: 'text-bg-dark', info: 'text-bg-primary' };
  const el = document.createElement('div');
  el.className = `toast align-items-center border-0 ${cls[type] || cls.ink}`;
  el.setAttribute('role', 'alert');
  el.innerHTML = `<div class="d-flex"><div class="toast-body pre-line">${esc(message)}</div>
    <button type="button" class="btn-close ${type === 'warning' ? '' : 'btn-close-white'} me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button></div>`;
  $('#toasts').appendChild(el);
  el.addEventListener('hidden.bs.toast', () => el.remove());
  new bootstrap.Toast(el, { delay: 5500 }).show();
}

function openModal({ title, body, footer = '', size = '' }) {
  const el = document.createElement('div');
  el.className = 'modal fade';
  el.tabIndex = -1;
  el.innerHTML = `<div class="modal-dialog modal-dialog-centered modal-dialog-scrollable ${size}">
    <div class="modal-content" style="border-radius:18px">
      <div class="modal-header border-0 pb-0"><h5 class="modal-title">${title}</h5>
        <button class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
      <div class="modal-body">${body}</div>
      ${footer ? `<div class="modal-footer border-0">${footer}</div>` : ''}
    </div></div>`;
  document.body.appendChild(el);
  const m = new bootstrap.Modal(el);
  el.addEventListener('hidden.bs.modal', () => { m.dispose(); el.remove(); });
  m.show();
  return { el, m };
}

function confirmBox(message, okLabel = 'Delete') {
  return new Promise(resolve => {
    let answered = false;
    const { el, m } = openModal({
      title: 'Are you sure?',
      body: `<p class="mb-0">${esc(message)}</p>`,
      footer: `<button class="btn btn-light" data-bs-dismiss="modal">Cancel</button><button class="btn btn-danger" id="cbOk">${esc(okLabel)}</button>`
    });
    $('#cbOk', el).onclick = () => { answered = true; resolve(true); m.hide(); };
    el.addEventListener('hidden.bs.modal', () => { if (!answered) resolve(false); });
  });
}

const statusBadge = s => `<span class="badge-status st-${s}">${s}</span>`;
const payBadge = s => `<span class="badge-status pay-${s}">${s}</span>`;
const roleBadge = r => `<span class="badge-status role-${r}">${r}</span>`;

function thumb(item) {
  if (item.image) return `<img src="${esc(item.image)}" alt="${esc(item.name)}" loading="lazy">`;
  const c = (item.category || 'Other').split(' ')[0];
  return `<div class="food-ph ph-${c}">${CAT_ICON[item.category] || '🍽️'}</div>`;
}

function timeline(status) {
  const idx = STEPS.indexOf(status);
  const all = status === 'COLLECTED';
  return `<div class="timeline">${STEPS.map((s, i) => {
    const done = all || i < idx;
    const cur = !all && i === idx;
    return `<div class="tl-step ${done ? 'done' : ''} ${cur ? 'current' : ''}">
      <div class="tl-dot"><i class="bi ${done ? 'bi-check-lg' : STEP_ICON[i]}"></i></div>${s}</div>`;
  }).join('')}</div>`;
}

function ticketHtml(o) {
  return `<div class="ticket">
    <div class="ticket-top">
      <div class="ticket-label">Your token</div>
      <div class="ticket-no">${tok(o.tokenNumber)}</div>
      <div class="mt-2">${statusBadge(o.status)}</div>
    </div>
    <div class="ticket-tear"></div>
    <div class="ticket-bottom">
      <div class="ticket-row"><span>Order ID</span><strong>${orderCode(o)}</strong></div>
      <div class="my-2 py-2 border-top border-bottom">
        ${o.items.map(i => `<div class="ticket-row"><span class="text-body">${i.quantity} × ${esc(i.name)}</span><span>${money(i.subtotal)}</span></div>`).join('')}
      </div>
      <div class="ticket-row"><span>Total amount</span><strong>${money(o.totalAmount)}</strong></div>
      <div class="ticket-row"><span>Payment</span><span>${esc(o.paymentMethod)} ${payBadge(o.paymentStatus)}</span></div>
      <div class="ticket-row"><span>Estimated pickup</span><strong>${o.estimatedPickup ? fmtTime(o.estimatedPickup) : '-'}</strong></div>
    </div>
  </div>`;
}

const setMode = staff => document.body.classList.toggle('staff-mode', !!staff);

function btnBusy(btn, busy, label) {
  if (busy) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>${label || 'Please wait…'}`; }
  else { btn.disabled = false; btn.innerHTML = btn.dataset.label || btn.innerHTML; }
}

/* =====================================================================
   Landing + login
   ===================================================================== */
const PORTALS = {
  student: { title: 'Student Portal', emoji: '🎓', blurb: 'Browse the menu, pay and get your token.', demo: ['student@canteen.com', 'Student@123'], bg: '#2f6fdb' },
  staff: { title: 'Staff Portal', emoji: '👨‍🍳', blurb: 'See incoming orders and move them to the counter.', demo: ['staff@canteen.com', 'Staff@123'], bg: '#b8741a' },
  admin: { title: 'Admin Portal', emoji: '👑', blurb: 'Manage menu, stock, people and reports.', demo: ['admin@canteen.com', 'Admin@123'], bg: '#6a3fc9' }
};

function renderLanding() {
  clearTimers(); setMode(false);
  app.innerHTML = `
  <div class="landing">
    <div class="container py-4 d-flex flex-column min-vh-100">
      <div class="landing-brand"><i class="bi bi-cup-hot-fill"></i> Campus Canteen</div>
      <div class="row align-items-center flex-grow-1 py-5 g-5">
        <div class="col-lg-7">
          <h1>Order now. Skip the queue.</h1>
          <p class="lead mt-3 fs-5">Pick your food, pay in a tap, and walk in when your token is ready.</p>
        </div>
        <div class="col-lg-5">
          <div class="ticket hero-ticket" aria-hidden="true">
            <div class="ticket-top"><div class="ticket-label">Sample token</div><div class="ticket-no">#042</div>
              <div class="mt-2"><span class="badge-status st-READY">READY</span></div></div>
            <div class="ticket-tear"></div>
            <div class="ticket-bottom"><div class="ticket-row"><span>2 × Masala Dosa</span><span>₹100</span></div>
              <div class="ticket-row"><span>1 × Filter Coffee</span><span>₹15</span></div></div>
          </div>
        </div>
      </div>
      <div class="row g-3 pb-4">
        ${Object.entries(PORTALS).map(([k, p]) => `
        <div class="col-md-4">
          <button class="portal-card" data-act="open-login" data-role="${k}">
            <div class="p-icon" style="background:${p.bg}">${p.emoji}</div>
            <h3>${p.title}</h3><p>${p.blurb}</p>
            <span class="go">Log in <i class="bi bi-arrow-right"></i></span>
          </button>
        </div>`).join('')}
      </div>
    </div>
  </div>`;
}
act['open-login'] = t => renderLogin(t.dataset.role);
act['go-home'] = () => renderLanding();

function renderLogin(role, mode = 'login') {
  clearTimers(); setMode(false);
  const p = PORTALS[role];
  const canRegister = role === 'student';
  app.innerHTML = `
  <div class="auth-wrap"><div class="auth-card">
    <div class="auth-head ${role}"><div class="p-icon">${p.emoji}</div>
      <div><h4 class="mb-0">${p.title}</h4><div class="opacity-75 small">${mode === 'register' ? 'Create your student account' : 'Log in to continue'}</div></div></div>
    <div class="auth-body">
      ${canRegister ? `<div class="btn-group w-100 mb-4" role="group">
        <button class="btn ${mode === 'login' ? 'btn-ink' : 'btn-outline-secondary'}" data-act="auth-tab" data-mode="login">Log in</button>
        <button class="btn ${mode === 'register' ? 'btn-ink' : 'btn-outline-secondary'}" data-act="auth-tab" data-mode="register">Register</button></div>` : ''}
      <form id="authForm" novalidate>
        ${mode === 'register' ? `
        <div class="mb-3"><label class="form-label fw-semibold" for="fName">Full name</label><input class="form-control" id="fName" autocomplete="name" required></div>
        <div class="mb-3"><label class="form-label fw-semibold" for="fPhone">Phone number</label><input class="form-control" id="fPhone" inputmode="tel" autocomplete="tel" required></div>` : ''}
        <div class="mb-3"><label class="form-label fw-semibold" for="fEmail">Email</label><input type="email" class="form-control" id="fEmail" autocomplete="email" required></div>
        <div class="mb-3"><label class="form-label fw-semibold" for="fPass">Password</label><input type="password" class="form-control" id="fPass" autocomplete="${mode === 'register' ? 'new-password' : 'current-password'}" required>
          ${mode === 'register' ? '<div class="form-text">At least 6 characters.</div>' : ''}</div>
        <div class="alert alert-danger py-2 d-none" id="authErr" role="alert"></div>
        <button class="btn btn-brand btn-lg w-100" type="submit">${mode === 'register' ? 'Create account' : 'Log in'}</button>
      </form>
      ${mode === 'login' ? `<div class="demo-hint mt-3" data-act="fill-demo" data-role="${role}" role="button" tabindex="0">
        <i class="bi bi-lightning-charge-fill text-warning"></i> Demo account: <b>${p.demo[0]}</b> / <b>${p.demo[1]}</b> <span class="d-block">Click to fill</span></div>` : ''}
      <button class="btn btn-link text-secondary mt-3 p-0" data-act="go-home"><i class="bi bi-arrow-left"></i> Back to portals</button>
    </div>
  </div></div>`;

  $('#authForm').addEventListener('submit', async e => {
    e.preventDefault();
    const err = $('#authErr'); err.classList.add('d-none');
    const btn = $('button[type=submit]', e.target);
    btnBusy(btn, true, mode === 'register' ? 'Creating account…' : 'Logging in…');
    try {
      const body = { email: $('#fEmail').value, password: $('#fPass').value };
      if (mode === 'register') { body.name = $('#fName').value; body.phone = $('#fPhone').value; }
      else body.role = role;
      const data = await api(mode === 'register' ? '/register' : '/login', { method: 'POST', body });
      me = data.user;
      toast(`Welcome, ${me.name.split(' ')[0]}!`, 'success');
      enterPortal();
    } catch (ex) {
      err.textContent = ex.message; err.classList.remove('d-none');
      btnBusy(btn, false);
    }
  });
}
act['auth-tab'] = t => renderLogin('student', t.dataset.mode);
act['fill-demo'] = t => { const d = PORTALS[t.dataset.role].demo; $('#fEmail').value = d[0]; $('#fPass').value = d[1]; };

async function logout() {
  try { await api('/logout', { method: 'POST' }); } catch (_) { /* ignore */ }
  me = null; renderLanding();
}
act.logout = () => logout();

function enterPortal() {
  if (me.role === 'student') renderStudent();
  else if (me.role === 'staff') renderStaff();
  else renderAdmin();
}

/* =====================================================================
   STUDENT PORTAL
   ===================================================================== */
const S = { menu: [], cats: [], cat: 'All', q: '', cart: [], orders: [], notes: [], unread: 0, seen: null, view: 'menu' };
const cartKey = () => 'cc_cart_' + me.id;
const saveCart = () => localStorage.setItem(cartKey(), JSON.stringify(S.cart));
const menuById = id => S.menu.find(m => m._id === id);
const sellable = m => m && m.available && m.stock > 0;
const cartQty = id => (S.cart.find(c => c.id === id) || {}).qty || 0;
const cartLines = () => S.cart.map(c => ({ item: menuById(c.id), qty: c.qty })).filter(l => l.item);
const cartTotal = () => cartLines().reduce((s, l) => s + l.item.price * l.qty, 0);
const cartCount = () => S.cart.reduce((s, c) => s + c.qty, 0);

function renderStudent() {
  clearTimers(); setMode(false);
  Object.assign(S, { menu: [], cat: 'All', q: '', orders: [], notes: [], unread: 0, seen: null, view: 'menu' });
  try { S.cart = JSON.parse(localStorage.getItem(cartKey()) || '[]'); } catch (_) { S.cart = []; }

  app.innerHTML = `
  <header class="topbar"><div class="container d-flex align-items-center gap-2 py-2">
    <span class="brand-mark me-2"><i class="bi bi-cup-hot-fill"></i><span class="d-none d-md-inline">Campus Canteen</span></span>
    <nav class="d-flex gap-1">
      <button class="nav-pill" data-act="s-view" data-view="menu"><i class="bi bi-grid"></i> Menu</button>
      <button class="nav-pill" data-act="s-view" data-view="orders"><i class="bi bi-receipt"></i> My orders</button>
    </nav>
    <div class="ms-auto d-flex gap-2 align-items-center">
      <div class="dropdown" id="bellDrop">
        <button class="icon-btn" data-bs-toggle="dropdown" data-bs-auto-close="outside" aria-label="Notifications"><i class="bi bi-bell"></i><span class="count d-none" id="bellCount"></span></button>
        <div class="dropdown-menu dropdown-menu-end notif-menu" id="notifList"></div>
      </div>
      <button class="icon-btn" data-act="s-cart" aria-label="Open cart"><i class="bi bi-bag"></i><span class="count d-none" id="cartCount"></span></button>
      <div class="dropdown">
        <button class="icon-btn" data-bs-toggle="dropdown" aria-label="Account"><i class="bi bi-person"></i></button>
        <ul class="dropdown-menu dropdown-menu-end">
          <li class="px-3 py-2"><strong>${esc(me.name)}</strong><br><small class="text-secondary">${esc(me.email)}</small></li>
          <li><hr class="dropdown-divider"></li>
          <li><button class="dropdown-item" data-act="logout"><i class="bi bi-box-arrow-right me-2"></i>Log out</button></li>
        </ul>
      </div>
    </div>
  </div></header>
  <main class="container py-4" id="studentMain"></main>`;

  $('#bellDrop').addEventListener('hidden.bs.dropdown', async () => {
    if (!S.unread) return;
    try { await api('/notifications/read', { method: 'PATCH' }); S.unread = 0; S.notes.forEach(n => n.read = true); paintBell(); } catch (_) { /* ignore */ }
  });

  showStudentView('menu');
  studentRefresh();
  every(5000, () => studentRefresh());
}

act['s-view'] = t => showStudentView(t.dataset.view);
act['s-cart'] = () => {
  if (S.view !== 'menu') showStudentView('menu');
  if (window.innerWidth < 992) bootstrap.Offcanvas.getOrCreateInstance('#cartCanvas').show();
  else $('#cartCanvas')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
};

function showStudentView(view) {
  S.view = view;
  $$('.nav-pill').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  const main = $('#studentMain');
  if (view === 'menu') {
    main.innerHTML = `
    <div class="welcome mb-4"><h2>Welcome to Campus Canteen 👋</h2><p>Select your food, place your order and skip the queue.</p></div>
    <div id="readyStrip"></div>
    <div class="row g-4">
      <div class="col-lg-8">
        <div class="d-flex flex-column flex-md-row gap-3 align-items-md-center mb-3">
          <div class="chip-row flex-grow-1" id="chips"></div>
          <div class="input-group" style="max-width:280px"><span class="input-group-text bg-white"><i class="bi bi-search"></i></span>
            <input id="search" class="form-control" placeholder="Search food" aria-label="Search food" value="${esc(S.q)}"></div>
        </div>
        <div class="row g-3" id="menuGrid"></div>
      </div>
      <div class="col-lg-4">
        <div class="offcanvas-lg offcanvas-end cart-aside" tabindex="-1" id="cartCanvas" aria-labelledby="cartTitle">
          <div class="offcanvas-header"><h5 class="offcanvas-title" id="cartTitle">Your cart</h5>
            <button class="btn-close" data-bs-dismiss="offcanvas" data-bs-target="#cartCanvas" aria-label="Close"></button></div>
          <div class="offcanvas-body">
            <div class="card-soft p-3 w-100">
              <h5 class="d-none d-lg-flex align-items-center gap-2 mb-2"><i class="bi bi-bag"></i> Your cart</h5>
              <div id="cartBody"></div><div id="cartFooter"></div>
            </div>
          </div>
        </div>
      </div>
    </div>`;
    $('#search').addEventListener('input', e => { S.q = e.target.value; paintMenu(); });
  } else {
    main.innerHTML = `<div id="readyStrip"></div>
      <h3 class="mb-3">Active orders</h3><div id="ordersActive"></div>
      <h3 class="mt-5 mb-3">Order history</h3><div id="ordersHistory"></div>`;
  }
  paintStudent();
}

async function studentRefresh(silent = false) {
  try {
    const [m, o, n] = await Promise.all([api('/menu'), api('/orders'), api('/notifications')]);
    S.menu = m.items; S.cats = m.categories; S.orders = o.orders; S.notes = n.notifications; S.unread = n.unread;
    if (S.seen === null || silent) {
      if (S.seen === null) S.seen = new Set();
      S.notes.forEach(x => S.seen.add(x._id));
    } else {
      [...S.notes].reverse().forEach(x => {
        if (!S.seen.has(x._id)) { S.seen.add(x._id); toast(x.message, /prepared/.test(x.message) ? 'success' : 'ink'); }
      });
    }
    pruneCart();
    paintStudent();
  } catch (_) { /* polling errors are shown by api() when the session ends */ }
}

function pruneCart() {
  const before = JSON.stringify(S.cart);
  S.cart = S.cart.filter(c => sellable(menuById(c.id))).map(c => ({ id: c.id, qty: Math.min(c.qty, menuById(c.id).stock) }));
  if (JSON.stringify(S.cart) !== before) { saveCart(); if (S.menu.length) toast('Your cart was updated because some items changed.', 'warning'); }
}

function paintStudent() {
  const cc = $('#cartCount'); if (!cc) return;
  const n = cartCount(); cc.textContent = n; cc.classList.toggle('d-none', !n);
  paintBell();
  const ready = S.orders.filter(o => o.status === 'READY');
  const rs = $('#readyStrip');
  if (rs) rs.innerHTML = ready.map(o => `<div class="ready-banner mb-3"><i class="bi bi-bag-check-fill big"></i>
    <div><div class="fw-bold fs-5">Your food has been prepared!</div><div>Token ${tok(o.tokenNumber)} is ready for collection.</div></div></div>`).join('');
  if (S.view === 'menu') { paintMenu(); paintCart(); } else paintOrders();
}

function paintBell() {
  const bc = $('#bellCount'); if (!bc) return;
  bc.textContent = S.unread; bc.classList.toggle('d-none', !S.unread);
  $('#notifList').innerHTML = S.notes.length
    ? S.notes.map(n => `<div class="notif-item ${n.read ? '' : 'unread'}"><div class="pre-line">${esc(n.message)}</div><small>${fmtDT(n.createdAt)}</small></div>`).join('')
    : '<div class="p-4 text-center text-secondary">No notifications yet.</div>';
}

function paintMenu() {
  const grid = $('#menuGrid'); if (!grid) return;
  const present = S.cats.filter(c => S.menu.some(m => m.category === c));
  $('#chips').innerHTML = ['All', ...present].map(c =>
    `<button class="chip ${S.cat === c ? 'active' : ''}" data-act="s-cat" data-cat="${esc(c)}">${c === 'All' ? '' : (CAT_ICON[c] || '') + ' '}${esc(c)}</button>`).join('');
  const q = S.q.trim().toLowerCase();
  const list = S.menu.filter(m => (S.cat === 'All' || m.category === S.cat) && (!q || (m.name + ' ' + m.description).toLowerCase().includes(q)));
  if (!S.menu.length) { grid.innerHTML = '<div class="col-12 text-center text-secondary py-5"><div class="spinner-border"></div></div>'; return; }
  if (!list.length) { grid.innerHTML = '<div class="col-12 text-center text-secondary py-5">No food matches your search. Try another category.</div>'; return; }
  grid.innerHTML = list.map(m => {
    const ok = sellable(m), qty = cartQty(m._id);
    const tag = !ok ? '<span class="stock-tag out">Out of stock</span>' : m.stock <= 10 ? `<span class="stock-tag low">Only ${m.stock} left</span>` : '<span class="stock-tag ok">Available</span>';
    return `<div class="col-sm-6 col-xl-4"><div class="food-card ${ok ? '' : 'sold'}">
      <div class="food-thumb">${thumb(m)}${tag}</div>
      <div class="food-body">
        <div class="d-flex justify-content-between gap-2"><h6 class="mb-1 fw-bold">${esc(m.name)}</h6><span class="price">${money(m.price)}</span></div>
        <div class="small text-secondary mb-1">${esc(m.category)}</div>
        <div class="desc mb-3">${esc(m.description)}</div>
        <div class="d-flex justify-content-between align-items-center">
          <span class="small text-secondary"><i class="bi bi-clock"></i> ${m.prepMinutes} min</span>
          ${!ok ? '<button class="btn btn-sm btn-light" disabled>Unavailable</button>'
            : qty ? `<div class="qty-box"><button data-act="s-dec" data-id="${m._id}" aria-label="Remove one">−</button><span>${qty}</span><button data-act="s-inc" data-id="${m._id}" aria-label="Add one">+</button></div>`
            : `<button class="btn btn-sm btn-brand" data-act="s-add" data-id="${m._id}"><i class="bi bi-bag-plus"></i> Add to Cart</button>`}
        </div>
      </div></div></div>`;
  }).join('');
}
act['s-cat'] = t => { S.cat = t.dataset.cat; paintMenu(); };

function changeQty(id, delta) {
  const m = menuById(id); if (!sellable(m)) return toast('This item is unavailable right now.', 'warning');
  const line = S.cart.find(c => c.id === id);
  const next = (line ? line.qty : 0) + delta;
  if (next > m.stock) return toast(`Only ${m.stock} of ${m.name} left.`, 'warning');
  if (next > 20) return toast('You can order up to 20 of one item.', 'warning');
  if (next <= 0) S.cart = S.cart.filter(c => c.id !== id);
  else if (line) line.qty = next; else S.cart.push({ id, qty: next });
  saveCart(); paintStudent();
}
act['s-add'] = t => { changeQty(t.dataset.id, 1); toast(`${menuById(t.dataset.id).name} added to cart`, 'success'); };
act['s-inc'] = t => changeQty(t.dataset.id, 1);
act['s-dec'] = t => changeQty(t.dataset.id, -1);
act['s-remove'] = t => { S.cart = S.cart.filter(c => c.id !== t.dataset.id); saveCart(); paintStudent(); };

function paintCart() {
  const body = $('#cartBody'); if (!body) return;
  const lines = cartLines();
  if (!lines.length) {
    body.innerHTML = '<div class="text-center text-secondary py-4"><div class="fs-1">🛒</div>Your cart is empty.<br>Add something tasty from the menu.</div>';
    $('#cartFooter').innerHTML = '';
    return;
  }
  body.innerHTML = lines.map(({ item, qty }) => `<div class="cart-line">
    <div class="cart-mini">${thumb(item)}</div>
    <div class="flex-grow-1 min-w-0"><div class="fw-semibold text-truncate">${esc(item.name)}</div>
      <div class="small text-secondary">${money(item.price)} each</div>
      <div class="qty-box mt-1"><button data-act="s-dec" data-id="${item._id}" aria-label="Remove one">−</button><span>${qty}</span><button data-act="s-inc" data-id="${item._id}" aria-label="Add one">+</button></div></div>
    <div class="text-end"><div class="fw-bold">${money(item.price * qty)}</div>
      <button class="btn btn-sm text-danger p-0 mt-2" data-act="s-remove" data-id="${item._id}" aria-label="Remove ${esc(item.name)}"><i class="bi bi-trash"></i></button></div></div>`).join('');
  $('#cartFooter').innerHTML = `<div class="d-flex justify-content-between align-items-center my-3"><span class="fw-semibold">Total</span><span class="price fs-4">${money(cartTotal())}</span></div>
    <button class="btn btn-brand btn-lg w-100" data-act="s-pay"><i class="bi bi-credit-card me-1"></i> Proceed to Payment</button>`;
}

/* ---------- payment ---------- */
act['s-pay'] = () => {
  const lines = cartLines(); if (!lines.length) return;
  const total = cartTotal();
  const methods = [['UPI', 'bi-qr-code', 'UPI'], ['Google Pay', 'bi-google', 'Google Pay'], ['Card', 'bi-credit-card-2-front', 'Debit / Credit Card'], ['Cash on Pickup', 'bi-cash-coin', 'Cash on Pickup']];
  const { el, m } = openModal({
    title: 'Payment', size: 'modal-lg',
    body: `<div class="row g-4">
      <div class="col-md-5"><div class="card-soft p-3">
        <div class="fw-bold mb-2">Order summary</div>
        ${lines.map(l => `<div class="d-flex justify-content-between small py-1"><span>${l.qty} × ${esc(l.item.name)}</span><span>${money(l.item.price * l.qty)}</span></div>`).join('')}
        <hr><div class="d-flex justify-content-between fw-bold"><span>Total</span><span>${money(total)}</span></div>
      </div><p class="small text-secondary mt-3 mb-0"><i class="bi bi-info-circle"></i> This is a demo. No real payment is made and card details are never stored.</p></div>
      <div class="col-md-7">
        <div class="row g-2 mb-3">${methods.map(([v, ic, label], i) => `<div class="col-6">
          <input type="radio" class="btn-check" name="pm" id="pm${i}" value="${v}" ${i === 0 ? 'checked' : ''}>
          <label class="pay-option" for="pm${i}"><i class="bi ${ic}"></i>${label}</label></div>`).join('')}</div>
        <div id="payFields"></div>
        <div class="alert alert-danger py-2 d-none mt-3" id="payErr" role="alert"></div>
      </div></div>`,
    footer: `<button class="btn btn-brand btn-lg w-100" id="payBtn">Pay ${money(total)}</button>`
  });

  const fields = () => {
    const v = $('input[name=pm]:checked', el).value, box = $('#payFields', el);
    if (v === 'UPI' || v === 'Google Pay') box.innerHTML = `<label class="form-label fw-semibold" for="upiId">${v === 'UPI' ? 'UPI ID' : 'Google Pay UPI ID'}</label><input class="form-control" id="upiId" placeholder="name@okbank" autocomplete="off">`;
    else if (v === 'Card') box.innerHTML = `<div class="mb-3"><label class="form-label fw-semibold" for="cardNumber">Card number</label><input class="form-control" id="cardNumber" inputmode="numeric" maxlength="19" placeholder="1234 5678 9012 3456" autocomplete="off"></div>
      <div class="row g-3"><div class="col-6"><label class="form-label fw-semibold" for="expiry">Expiry</label><input class="form-control" id="expiry" maxlength="5" placeholder="MM/YY" autocomplete="off"></div>
      <div class="col-6"><label class="form-label fw-semibold" for="cvv">CVV</label><input type="password" class="form-control" id="cvv" inputmode="numeric" maxlength="4" placeholder="•••" autocomplete="off"></div></div>`;
    else box.innerHTML = '<div class="alert alert-light border mb-0"><i class="bi bi-cash-coin"></i> Pay at the counter when you collect your food. Your token is generated right away.</div>';
    $('#cardNumber', el)?.addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim(); });
    $('#expiry', el)?.addEventListener('input', e => { let d = e.target.value.replace(/\D/g, '').slice(0, 4); if (d.length > 2) d = d.slice(0, 2) + '/' + d.slice(2); e.target.value = d; });
  };
  $$('input[name=pm]', el).forEach(r => r.addEventListener('change', fields));
  fields();

  $('#payBtn', el).onclick = async e => {
    const btn = e.currentTarget, err = $('#payErr', el); err.classList.add('d-none');
    const method = $('input[name=pm]:checked', el).value;
    const paymentDetails = { upiId: $('#upiId', el)?.value, cardNumber: $('#cardNumber', el)?.value, expiry: $('#expiry', el)?.value, cvv: $('#cvv', el)?.value };
    btnBusy(btn, true, method === 'Cash on Pickup' ? 'Placing order…' : 'Processing payment…');
    try {
      await new Promise(r => setTimeout(r, 1100)); // simulated gateway delay
      const data = await api('/orders', { method: 'POST', body: { items: S.cart.map(c => ({ menuItemId: c.id, quantity: c.qty })), paymentMethod: method, paymentDetails } });
      S.cart = []; saveCart();
      m.hide();
      showOrderPlaced(data.order);
      bootstrap.Offcanvas.getInstance('#cartCanvas')?.hide();
      await studentRefresh(true);
    } catch (ex) {
      err.textContent = ex.message; err.classList.remove('d-none'); btnBusy(btn, false);
      if (ex.status === 409) studentRefresh();
    }
  };
};

function showOrderPlaced(o) {
  const cash = o.paymentMethod === 'Cash on Pickup';
  const { el, m } = openModal({
    title: cash ? 'Order placed! 🎉' : 'Payment Successful! 🎉',
    body: `<p class="text-secondary">${cash ? 'Your order has been placed successfully. Pay at the counter when you collect.' : 'Your order has been placed successfully.'}</p>${ticketHtml(o)}
      <div class="mt-3">${timeline(o.status)}</div>`,
    footer: `<button class="btn btn-light" data-bs-dismiss="modal">Keep browsing</button><button class="btn btn-ink" id="trackBtn"><i class="bi bi-geo-alt"></i> Track my order</button>`
  });
  $('#trackBtn', el).onclick = () => { m.hide(); showStudentView('orders'); };
}

/* ---------- orders ---------- */
function paintOrders() {
  const a = $('#ordersActive'), h = $('#ordersHistory'); if (!a) return;
  const active = S.orders.filter(o => o.status !== 'COLLECTED');
  const past = S.orders.filter(o => o.status === 'COLLECTED');
  a.innerHTML = active.length ? active.map(o => `<div class="card-soft p-3 p-md-4 mb-3">
      <div class="d-flex flex-wrap justify-content-between gap-3">
        <div><div class="small text-secondary">Token</div><div class="k-token" style="font-size:2.2rem">${tok(o.tokenNumber)}</div><div class="small text-secondary">Order ID ${orderCode(o)}</div></div>
        <div class="text-end">${statusBadge(o.status)}<div class="price mt-2">${money(o.totalAmount)}</div><div class="small text-secondary">${esc(o.paymentMethod)} ${payBadge(o.paymentStatus)}</div></div>
      </div>
      <div class="my-3 small">${o.items.map(i => `${i.quantity} × ${esc(i.name)}`).join(', ')}</div>
      ${timeline(o.status)}
      <div class="d-flex justify-content-between align-items-center mt-3">
        <span class="small text-secondary">${o.status === 'READY' ? 'Ready for collection now' : 'Estimated pickup <b class="text-body">' + (o.estimatedPickup ? fmtTime(o.estimatedPickup) : '-') + '</b>'}</span>
        <button class="btn btn-sm btn-ink" data-act="s-order" data-id="${o._id}"><i class="bi bi-ticket-perforated"></i> View token</button></div>
    </div>`).join('')
    : '<div class="card-soft p-4 text-center text-secondary">No active orders. <button class="btn btn-link p-0 align-baseline" data-act="s-view" data-view="menu">Order something</button></div>';

  h.innerHTML = past.length ? `<div class="table-card"><div class="table-responsive"><table class="table table-hover align-middle">
    <thead><tr><th>Token</th><th>Items</th><th>Amount</th><th>Payment</th><th>Status</th><th>Date and time</th><th></th></tr></thead><tbody>
    ${past.map(o => `<tr><td><b>${tok(o.tokenNumber)}</b></td><td class="small" style="min-width:200px">${o.items.map(i => `${i.quantity} × ${esc(i.name)}`).join(', ')}</td>
      <td>${money(o.totalAmount)}</td><td>${payBadge(o.paymentStatus)}</td><td>${statusBadge(o.status)}</td><td class="small">${fmtDT(o.createdAt)}</td>
      <td><button class="btn btn-sm btn-light" data-act="s-order" data-id="${o._id}">View</button></td></tr>`).join('')}
    </tbody></table></div></div>`
    : '<div class="card-soft p-4 text-center text-secondary">Your collected orders will show up here.</div>';
}

act['s-order'] = async t => {
  try {
    const { order } = await api('/orders/' + t.dataset.id); // latest status straight from MongoDB
    openModal({ title: 'Order details', body: `${ticketHtml(order)}<div class="mt-3">${timeline(order.status)}</div>
      <div class="small text-secondary mt-3">Placed ${fmtDT(order.createdAt)}</div>` });
  } catch (ex) { toast(ex.message, 'danger'); }
};

/* =====================================================================
   STAFF PORTAL
   ===================================================================== */
const T = { orders: [], known: null, fresh: new Set() };
const COLS = [['PLACED', 'New Orders', 'bi-inbox'], ['PREPARING', 'Preparing Orders', 'bi-fire'], ['READY', 'Ready Orders', 'bi-bag-check'], ['COLLECTED', 'Completed Orders', 'bi-check2-all']];
const NEXT_ACTION = {
  PLACED: ['PREPARING', 'Start Preparing', 'btn-ink', 'bi-fire'],
  PREPARING: ['READY', 'Mark as Ready', 'btn-brand', 'bi-bell'],
  READY: ['COLLECTED', 'Mark as Collected', 'btn-leaf', 'bi-check2-circle']
};

function renderStaff() {
  clearTimers(); setMode(true);
  Object.assign(T, { orders: [], known: null, fresh: new Set() });
  app.innerHTML = `
  <header class="staff-top"><div class="container-fluid px-3 px-md-4 d-flex align-items-center gap-3 py-3">
    <span class="brand-mark"><i class="bi bi-fire"></i> Kitchen Orders</span>
    <span class="small text-white-50 d-none d-md-inline"><span class="live-dot me-1"></span> Live, refreshes every few seconds</span>
    <div class="ms-auto d-flex align-items-center gap-3">
      <span class="small text-white-50 d-none d-sm-inline">${esc(me.name)}</span>
      <button class="btn btn-sm btn-outline-light" data-act="logout"><i class="bi bi-box-arrow-right"></i> Log out</button>
    </div>
  </div></header>
  <main class="container-fluid px-3 px-md-4 py-4"><div class="row g-3" id="board">
    ${COLS.map(([s, title, ic]) => `<div class="col-md-6 col-xxl-3"><section class="board-col col-${s}" aria-label="${title}">
      <h5><span><i class="bi ${ic} me-2"></i>${title}</span><span class="n" id="n-${s}">0</span></h5><div id="col-${s}"></div></section></div>`).join('')}
  </div></main>`;
  staffRefresh();
  every(4000, staffRefresh);
}

async function staffRefresh() {
  try {
    const { orders } = await api('/staff/orders');
    T.orders = orders;
    if (T.known === null) T.known = new Set(orders.map(o => o._id));
    else orders.forEach(o => {
      if (!T.known.has(o._id)) {
        T.known.add(o._id); T.fresh.add(o._id);
        toast(`New Order — Token ${tok(o.tokenNumber)}`, 'warning');
        setTimeout(() => T.fresh.delete(o._id), 3000);
      }
    });
    paintBoard();
  } catch (_) { /* session errors handled in api() */ }
}

function paintBoard() {
  COLS.forEach(([s]) => {
    const list = T.orders.filter(o => o.status === s);
    list.sort((a, b) => s === 'COLLECTED' ? new Date(b.updatedAt) - new Date(a.updatedAt) : new Date(a.createdAt) - new Date(b.createdAt));
    $('#n-' + s).textContent = list.length;
    $('#col-' + s).innerHTML = list.length ? list.map(kcard).join('') : '<div class="empty-col">Nothing here right now.</div>';
  });
}

function kcard(o) {
  const a = NEXT_ACTION[o.status], st = o.student || {};
  return `<div class="kcard ${T.fresh.has(o._id) ? 'fresh' : ''}">
    <div class="d-flex justify-content-between align-items-start">
      <div><div class="k-token">${tok(o.tokenNumber)}</div><div class="small text-secondary">${orderCode(o)}</div></div>${statusBadge(o.status)}</div>
    <div class="mt-2"><div class="fw-semibold"><i class="bi bi-person"></i> ${esc(st.name || 'Student')}</div>
      <a class="small text-decoration-none" href="tel:${esc(st.phone)}"><i class="bi bi-telephone"></i> ${esc(st.phone || 'No phone')}</a></div>
    <ul class="k-items">${o.items.map(i => `<li><span><span class="q">${i.quantity}×</span>${esc(i.name)}</span><span>${money(i.subtotal)}</span></li>`).join('')}</ul>
    <div class="d-flex justify-content-between align-items-center"><span class="fw-bold fs-5">${money(o.totalAmount)}</span>
      <span class="small">${esc(o.paymentMethod)} ${payBadge(o.paymentStatus)}</span></div>
    <div class="small text-secondary mt-1">Ordered at ${fmtTime(o.createdAt)}</div>
    ${a ? `<button class="btn ${a[2]} w-100 mt-3" data-act="t-advance" data-id="${o._id}" data-to="${a[0]}"><i class="bi ${a[3]} me-1"></i>${a[1]}</button>` : ''}
  </div>`;
}

act['t-advance'] = async t => {
  btnBusy(t, true, 'Updating…');
  try {
    const data = await api(`/orders/${t.dataset.id}/status`, { method: 'PATCH', body: { status: t.dataset.to } });
    toast(data.message, 'success');
  } catch (ex) { toast(ex.message, 'danger'); }
  staffRefresh();
};

/* =====================================================================
   ADMIN PORTAL
   ===================================================================== */
const A = { section: 'dashboard', charts: [], userFilter: 'all', menu: [], cats: [], menuQ: '', orderStatus: '', orderDate: '' };
const SECTIONS = [['dashboard', 'Dashboard', 'bi-speedometer2'], ['users', 'Users', 'bi-people'], ['menu', 'Menu', 'bi-egg-fried'], ['orders', 'Orders', 'bi-receipt'], ['reports', 'Reports', 'bi-graph-up-arrow']];

function renderAdmin() {
  clearTimers(); setMode(false);
  app.innerHTML = `<div class="admin-shell">
    <aside class="sidebar">
      <span class="brand-mark"><i class="bi bi-cup-hot-fill"></i> Campus Canteen</span>
      ${SECTIONS.map(([k, label, ic]) => `<button class="side-link" data-act="a-nav" data-s="${k}"><i class="bi ${ic}"></i>${label}</button>`).join('')}
      <div class="spacer flex-grow-1"></div>
      <div class="small text-white-50 px-2 mb-2 d-none d-lg-block">${esc(me.name)}</div>
      <button class="side-link" data-act="logout"><i class="bi bi-box-arrow-right"></i>Log out</button>
    </aside>
    <main class="admin-main" id="adminMain"></main></div>`;
  showAdmin('dashboard');
}
act['a-nav'] = t => showAdmin(t.dataset.s);

function destroyCharts() { A.charts.forEach(c => c.destroy()); A.charts = []; }
function pageHead(title, right = '') { return `<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4"><h2 class="mb-0">${title}</h2><div class="d-flex flex-wrap gap-2">${right}</div></div>`; }
const loading = '<div class="text-center py-5"><div class="spinner-border text-secondary"></div></div>';

async function showAdmin(section) {
  clearTimers(); destroyCharts();
  A.section = section;
  $$('.side-link[data-s]').forEach(b => b.classList.toggle('active', b.dataset.s === section));
  $('#adminMain').innerHTML = loading;
  try {
    await ({ dashboard: adminDashboard, users: adminUsers, menu: adminMenu, orders: adminOrders, reports: adminReports }[section])();
  } catch (ex) { $('#adminMain').innerHTML = `<div class="alert alert-danger">${esc(ex.message)}</div>`; }
}

/* ---------- dashboard ---------- */
async function adminDashboard() {
  const draw = async () => {
    const d = await api('/admin/stats'), s = d.stats;
    const cards = [
      ['Total Students', s.totalStudents, 'bi-mortarboard', '#e3edff', '#1f55b8'], ['Total Staff', s.totalStaff, 'bi-person-badge', '#fff0c9', '#8a5a00'],
      ['Total Orders', s.totalOrders, 'bi-receipt', '#ece3ff', '#5a30b5'], ["Today's Orders", s.todayOrders, 'bi-calendar-check', '#d6f2e4', '#11693f'],
      ["Today's Sales", money(s.todaySales), 'bi-currency-rupee', '#d6f2e4', '#11693f'], ['Active Orders', s.activeOrders, 'bi-hourglass-split', '#fff0c9', '#8a5a00'],
      ['Total Menu Items', s.totalMenuItems, 'bi-egg-fried', '#e3edff', '#1f55b8'], ['Available Items', s.availableItems, 'bi-check-circle', '#d6f2e4', '#11693f'],
      ['Low Stock Items', s.lowStockItems, 'bi-exclamation-triangle', '#ffe1dc', '#a62a1b']
    ];
    $('#adminMain').innerHTML = pageHead('Dashboard') + `<div class="row g-3 mb-4">${cards.map(([l, v, ic, bg, fg]) => `<div class="col-sm-6 col-xl-4"><div class="stat-card">
      <div class="stat-icon" style="background:${bg};color:${fg}"><i class="bi ${ic}"></i></div><div><div class="stat-val">${v}</div><div class="stat-lbl">${l}</div></div></div></div>`).join('')}</div>
      <h5 class="mb-3">Recent orders</h5>${ordersTable(d.recentOrders, true)}
      <p class="small text-secondary mt-3">Low stock means ${d.lowStockThreshold} or fewer left. Sales count paid orders only.</p>`;
  };
  await draw();
  every(10000, () => { if (A.section === 'dashboard') draw().catch(() => {}); });
}

function ordersTable(orders, compact = false) {
  if (!orders.length) return '<div class="card-soft p-4 text-center text-secondary">No orders to show.</div>';
  return `<div class="table-card"><div class="table-responsive"><table class="table table-hover align-middle"><thead><tr>
    <th>Token</th><th>Student</th>${compact ? '' : '<th>Items</th>'}<th>Amount</th><th>Payment</th><th>Status</th><th>Date and time</th><th></th></tr></thead><tbody>
    ${orders.map(o => `<tr><td><b>${tok(o.tokenNumber)}</b></td><td>${esc(o.student?.name || 'Deleted user')}<div class="small text-secondary">${esc(o.student?.phone || '')}</div></td>
      ${compact ? '' : `<td class="small" style="min-width:200px">${o.items.map(i => `${i.quantity} × ${esc(i.name)}`).join(', ')}</td>`}
      <td>${money(o.totalAmount)}</td><td><div class="small">${esc(o.paymentMethod)}</div>${payBadge(o.paymentStatus)}</td><td>${statusBadge(o.status)}</td>
      <td class="small">${fmtDT(o.createdAt)}</td><td><button class="btn btn-sm btn-light" data-act="a-order" data-id="${o._id}">View</button></td></tr>`).join('')}
    </tbody></table></div></div>`;
}
act['a-order'] = async t => {
  try {
    const { order } = await api('/orders/' + t.dataset.id);
    openModal({ title: 'Order details', body: `<div class="mb-3"><b>${esc(order.student?.name || '')}</b><div class="small text-secondary">${esc(order.student?.phone || '')} ${esc(order.student?.email || '')}</div></div>
      ${ticketHtml(order)}<div class="mt-3">${timeline(order.status)}</div><div class="small text-secondary mt-3">Placed ${fmtDT(order.createdAt)}</div>` });
  } catch (ex) { toast(ex.message, 'danger'); }
};

/* ---------- users ---------- */
async function adminUsers() {
  const q = A.userFilter === 'all' ? '' : '?role=' + A.userFilter;
  const { users } = await api('/admin/users' + q);
  $('#adminMain').innerHTML = pageHead('Users', `<button class="btn btn-brand" data-act="a-user-add"><i class="bi bi-person-plus"></i> Add staff</button>`) +
    `<div class="chip-row mb-3">${['all', 'student', 'staff', 'admin'].map(r => `<button class="chip ${A.userFilter === r ? 'active' : ''}" data-act="a-user-filter" data-r="${r}">${r === 'all' ? 'All users' : r[0].toUpperCase() + r.slice(1) + 's'}</button>`).join('')}</div>
    <div class="table-card"><div class="table-responsive"><table class="table table-hover align-middle"><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Role</th><th>Active</th><th>Joined</th><th></th></tr></thead><tbody>
    ${users.map(u => `<tr><td class="fw-semibold">${esc(u.name)}</td><td>${esc(u.email)}</td><td>${esc(u.phone || '-')}</td><td>${roleBadge(u.role)}</td>
      <td><div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" ${u.active ? 'checked' : ''} ${u._id === me.id ? 'disabled' : ''} data-act="a-user-toggle" data-id="${u._id}" aria-label="Active"></div></td>
      <td class="small">${fmtDate(u.createdAt)}</td><td><button class="btn btn-sm btn-light" data-act="a-user-edit" data-id="${u._id}" data-json="${esc(JSON.stringify({ name: u.name, email: u.email, phone: u.phone, role: u.role }))}"><i class="bi bi-pencil"></i> Edit</button></td></tr>`).join('')}
    </tbody></table></div></div>`;
}
act['a-user-filter'] = t => { A.userFilter = t.dataset.r; showAdmin('users'); };
act['a-user-toggle'] = async t => {
  const active = t.checked;
  try { await api('/admin/users/' + t.dataset.id, { method: 'PATCH', body: { active } }); toast(active ? 'Account activated.' : 'Account deactivated.', 'success'); }
  catch (ex) { t.checked = !active; toast(ex.message, 'danger'); }
};

function userForm(u, isNew) {
  return `<form id="userForm" novalidate>
    <div class="mb-3"><label class="form-label fw-semibold">Full name</label><input class="form-control" name="name" value="${esc(u.name || '')}" required></div>
    <div class="mb-3"><label class="form-label fw-semibold">Email</label><input type="email" class="form-control" name="email" value="${esc(u.email || '')}" required></div>
    <div class="mb-3"><label class="form-label fw-semibold">Phone</label><input class="form-control" name="phone" value="${esc(u.phone || '')}"></div>
    <div class="row g-3"><div class="col-6"><label class="form-label fw-semibold">Role</label><select class="form-select" name="role" ${u._id === me.id ? 'disabled' : ''}>
      ${['staff', 'admin', 'student'].map(r => `<option value="${r}" ${(u.role || 'staff') === r ? 'selected' : ''}>${r}</option>`).join('')}</select></div>
    <div class="col-6"><label class="form-label fw-semibold">${isNew ? 'Password' : 'New password'}</label><input type="password" class="form-control" name="password" ${isNew ? 'required' : ''} placeholder="${isNew ? 'At least 6 characters' : 'Leave blank to keep'}" autocomplete="new-password"></div></div>
    <div class="alert alert-danger py-2 d-none mt-3" id="formErr" role="alert"></div></form>`;
}
function formData(form) { const o = {}; new FormData(form).forEach((v, k) => o[k] = v); return o; }

act['a-user-add'] = () => userModal({}, true);
act['a-user-edit'] = t => userModal({ _id: t.dataset.id, ...JSON.parse(t.dataset.json) }, false);
function userModal(u, isNew) {
  const { el, m } = openModal({ title: isNew ? 'Add staff' : 'Edit user', body: userForm(u, isNew), footer: `<button class="btn btn-light" data-bs-dismiss="modal">Cancel</button><button class="btn btn-brand" id="saveBtn">${isNew ? 'Add user' : 'Save changes'}</button>` });
  $('#saveBtn', el).onclick = async e => {
    const btn = e.currentTarget, err = $('#formErr', el); err.classList.add('d-none');
    const body = formData($('#userForm', el));
    if (!isNew && !body.password) delete body.password;
    btnBusy(btn, true, 'Saving…');
    try {
      await api(isNew ? '/admin/users' : '/admin/users/' + u._id, { method: isNew ? 'POST' : 'PATCH', body });
      m.hide(); toast(isNew ? 'User added.' : 'Changes saved.', 'success'); showAdmin('users');
    } catch (ex) { err.textContent = ex.message; err.classList.remove('d-none'); btnBusy(btn, false); }
  };
}

/* ---------- menu ---------- */
async function adminMenu() {
  const d = await api('/admin/menu'); A.menu = d.items; A.cats = d.categories; A.low = d.lowStockThreshold;
  $('#adminMain').innerHTML = pageHead('Menu', `<input class="form-control" id="menuSearch" placeholder="Search food" style="width:220px" value="${esc(A.menuQ)}" aria-label="Search food">
    <button class="btn btn-brand" data-act="a-menu-add"><i class="bi bi-plus-lg"></i> Add food</button>`) + '<div id="menuTable"></div>';
  $('#menuSearch').addEventListener('input', e => { A.menuQ = e.target.value; paintAdminMenu(); });
  paintAdminMenu();
}
function paintAdminMenu() {
  const q = A.menuQ.trim().toLowerCase();
  const list = A.menu.filter(m => !q || (m.name + m.category).toLowerCase().includes(q));
  $('#menuTable').innerHTML = !list.length ? '<div class="card-soft p-4 text-center text-secondary">No menu items found.</div>' :
    `<div class="table-card"><div class="table-responsive"><table class="table table-hover align-middle"><thead><tr><th>Food</th><th>Category</th><th>Price</th><th>Stock</th><th>Prep</th><th>Available</th><th></th></tr></thead><tbody>
    ${list.map(m => `<tr><td><div class="d-flex align-items-center gap-3"><div class="thumb-sm">${thumb(m)}</div><div><div class="fw-semibold">${esc(m.name)}</div><div class="small text-secondary text-truncate" style="max-width:240px">${esc(m.description)}</div></div></div></td>
      <td>${esc(m.category)}</td><td>${money(m.price)}</td>
      <td>${m.stock} ${m.stock === 0 ? '<span class="badge-status pay-Pending ms-1">Out</span>' : m.stock <= A.low ? '<span class="badge-status st-PREPARING ms-1">Low</span>' : ''}</td>
      <td>${m.prepMinutes} min</td>
      <td><div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" ${m.available ? 'checked' : ''} data-act="a-menu-toggle" data-id="${m._id}" aria-label="Available"></div></td>
      <td class="text-nowrap"><button class="btn btn-sm btn-light" data-act="a-menu-edit" data-id="${m._id}"><i class="bi bi-pencil"></i> Edit</button>
        <button class="btn btn-sm btn-light text-danger" data-act="a-menu-del" data-id="${m._id}" aria-label="Delete ${esc(m.name)}"><i class="bi bi-trash"></i></button></td></tr>`).join('')}
    </tbody></table></div></div>`;
}
act['a-menu-toggle'] = async t => {
  const available = t.checked;
  try { await api('/admin/menu/' + t.dataset.id, { method: 'PATCH', body: { available } }); A.menu.find(m => m._id === t.dataset.id).available = available; toast(available ? 'Marked available.' : 'Marked unavailable.', 'success'); }
  catch (ex) { t.checked = !available; toast(ex.message, 'danger'); }
};
act['a-menu-del'] = async t => {
  const item = A.menu.find(m => m._id === t.dataset.id);
  if (!await confirmBox(`Delete ${item.name} from the menu? Past orders keep their record.`)) return;
  try { await api('/admin/menu/' + item._id, { method: 'DELETE' }); toast(`${item.name} deleted.`, 'success'); showAdmin('menu'); }
  catch (ex) { toast(ex.message, 'danger'); }
};
act['a-menu-add'] = () => menuModal({});
act['a-menu-edit'] = t => menuModal(A.menu.find(m => m._id === t.dataset.id));

function resizeImage(file, max = 640) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = () => reject(new Error('Could not read that image.'));
    fr.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('That file is not a valid image.'));
      img.onload = () => {
        const r = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
        const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.82));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

function menuModal(item) {
  const isNew = !item._id; let image = item.image || '';
  const { el, m } = openModal({
    title: isNew ? 'Add food' : 'Edit food', size: 'modal-lg',
    body: `<form id="menuForm" novalidate><div class="row g-3">
      <div class="col-md-7">
        <div class="mb-3"><label class="form-label fw-semibold">Food name</label><input class="form-control" name="name" value="${esc(item.name || '')}" required></div>
        <div class="mb-3"><label class="form-label fw-semibold">Description</label><textarea class="form-control" name="description" rows="2" maxlength="300">${esc(item.description || '')}</textarea></div>
        <div class="row g-3">
          <div class="col-6"><label class="form-label fw-semibold">Category</label><select class="form-select" name="category">${A.cats.map(c => `<option ${((item.category || 'Meals') === c) ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
          <div class="col-6"><label class="form-label fw-semibold">Price (₹)</label><input type="number" min="0" step="0.5" class="form-control" name="price" value="${item.price ?? ''}" required></div>
          <div class="col-6"><label class="form-label fw-semibold">Stock</label><input type="number" min="0" step="1" class="form-control" name="stock" value="${item.stock ?? 20}" required></div>
          <div class="col-6"><label class="form-label fw-semibold">Preparation time (min)</label><input type="number" min="1" max="120" step="1" class="form-control" name="prepMinutes" value="${item.prepMinutes ?? 5}" required></div>
        </div>
        <div class="form-check form-switch mt-3"><input class="form-check-input" type="checkbox" role="switch" id="availSw" name="available" ${item.available === false ? '' : 'checked'}><label class="form-check-label" for="availSw">Available to students</label></div>
      </div>
      <div class="col-md-5"><label class="form-label fw-semibold">Food image</label>
        <div class="img-preview mb-2" id="imgPrev"></div>
        <input type="file" accept="image/*" class="form-control" id="imgFile">
        <button type="button" class="btn btn-sm btn-link text-danger px-0" id="imgClear">Remove image</button></div>
    </div><div class="alert alert-danger py-2 d-none mt-3" id="formErr" role="alert"></div></form>`,
    footer: `<button class="btn btn-light" data-bs-dismiss="modal">Cancel</button><button class="btn btn-brand" id="saveBtn">${isNew ? 'Add food' : 'Save changes'}</button>`
  });
  const prev = () => { $('#imgPrev', el).innerHTML = image ? `<img src="${esc(image)}" alt="Preview">` : `<div class="food-ph ph-Other h-100">${CAT_ICON[$('select[name=category]', el).value] || '🍽️'}</div>`; };
  prev();
  $('select[name=category]', el).addEventListener('change', prev);
  $('#imgClear', el).onclick = () => { image = ''; $('#imgFile', el).value = ''; prev(); };
  $('#imgFile', el).addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try { image = await resizeImage(f); prev(); } catch (ex) { toast(ex.message, 'danger'); e.target.value = ''; }
  });
  $('#saveBtn', el).onclick = async e => {
    const btn = e.currentTarget, err = $('#formErr', el); err.classList.add('d-none');
    const f = $('#menuForm', el), body = formData(f);
    body.available = $('#availSw', el).checked; body.image = image;
    btnBusy(btn, true, 'Saving…');
    try {
      await api(isNew ? '/admin/menu' : '/admin/menu/' + item._id, { method: isNew ? 'POST' : 'PATCH', body });
      m.hide(); toast(isNew ? 'Food added to the menu.' : 'Menu updated.', 'success'); showAdmin('menu');
    } catch (ex) { err.textContent = ex.message; err.classList.remove('d-none'); btnBusy(btn, false); }
  };
}

/* ---------- orders ---------- */
async function adminOrders() {
  const p = new URLSearchParams(); if (A.orderStatus) p.set('status', A.orderStatus); if (A.orderDate) p.set('date', A.orderDate);
  const { orders } = await api('/admin/orders' + (p.toString() ? '?' + p : ''));
  $('#adminMain').innerHTML = pageHead('Orders', `<select class="form-select" id="fStatus" style="width:170px" aria-label="Filter by status"><option value="">All statuses</option>
      ${STEPS.map(s => `<option ${A.orderStatus === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
    <input type="date" class="form-control" id="fDate" style="width:170px" value="${esc(A.orderDate)}" aria-label="Filter by date">
    <button class="btn btn-light" id="fClear">Clear</button>`) +
    `<div class="small text-secondary mb-2">${orders.length} order${orders.length === 1 ? '' : 's'}</div>` + ordersTable(orders);
  $('#fStatus').onchange = e => { A.orderStatus = e.target.value; showAdmin('orders'); };
  $('#fDate').onchange = e => { A.orderDate = e.target.value; showAdmin('orders'); };
  $('#fClear').onclick = () => { A.orderStatus = ''; A.orderDate = ''; showAdmin('orders'); };
}

/* ---------- reports ---------- */
async function adminReports() {
  const r = await api('/admin/reports');
  const ink = '#1b2437', gold = '#f2a900', green = '#1f8a5b', blue = '#2f6fdb';
  const label = d => new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
  $('#adminMain').innerHTML = pageHead('Reports') + `
    <div class="row g-3 mb-4">${[['Total sales', money(r.totalSales), 'bi-currency-rupee', '#d6f2e4', '#11693f'], ['Number of orders', r.totalOrders, 'bi-receipt', '#ece3ff', '#5a30b5'],
      ['Active orders', r.activeOrders, 'bi-hourglass-split', '#fff0c9', '#8a5a00'], ['Low-stock items', r.lowStock.length, 'bi-exclamation-triangle', '#ffe1dc', '#a62a1b']]
      .map(([l, v, ic, bg, fg]) => `<div class="col-sm-6 col-xl-3"><div class="stat-card"><div class="stat-icon" style="background:${bg};color:${fg}"><i class="bi ${ic}"></i></div>
      <div><div class="stat-val">${v}</div><div class="stat-lbl">${l}</div></div></div></div>`).join('')}</div>
    <div class="row g-3 mb-4">
      <div class="col-lg-6"><div class="card-soft p-3"><h5>Daily orders</h5><canvas id="chOrders" height="200"></canvas></div></div>
      <div class="col-lg-6"><div class="card-soft p-3"><h5>Daily sales (₹)</h5><canvas id="chSales" height="200"></canvas></div></div>
      <div class="col-lg-7"><div class="card-soft p-3"><h5>Popular food items</h5>${r.popular.length ? '<canvas id="chPop" height="230"></canvas>' : '<p class="text-secondary">No orders yet.</p>'}</div></div>
      <div class="col-lg-5"><div class="card-soft p-3"><h5>Orders by status</h5>${r.totalOrders ? '<canvas id="chStatus" height="230"></canvas>' : '<p class="text-secondary">No orders yet.</p>'}</div></div>
    </div>
    <h5 class="mb-3">Low-stock items <span class="small text-secondary fw-normal">(${r.lowStockThreshold} or fewer left)</span></h5>
    ${r.lowStock.length ? `<div class="table-card"><div class="table-responsive"><table class="table align-middle"><thead><tr><th>Food</th><th>Category</th><th>Stock</th><th>Status</th></tr></thead><tbody>
      ${r.lowStock.map(i => `<tr><td class="fw-semibold">${esc(i.name)}</td><td>${esc(i.category)}</td><td>${i.stock}</td><td>${i.stock === 0 ? '<span class="badge-status pay-Pending">Out of stock</span>' : '<span class="badge-status st-PREPARING">Low</span>'}</td></tr>`).join('')}</tbody></table></div></div>`
      : '<div class="card-soft p-4 text-center text-secondary">All items are well stocked.</div>'}`;
  const mk = (id, cfg) => { const c = $('#' + id); if (c) A.charts.push(new Chart(c, cfg)); };
  const base = { responsive: true, plugins: { legend: { display: false } } };
  mk('chOrders', { type: 'bar', data: { labels: r.daily.map(d => label(d.date)), datasets: [{ data: r.daily.map(d => d.orders), backgroundColor: ink, borderRadius: 6 }] }, options: { ...base, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } } });
  mk('chSales', { type: 'line', data: { labels: r.daily.map(d => label(d.date)), datasets: [{ data: r.daily.map(d => d.sales), borderColor: gold, backgroundColor: 'rgba(242,169,0,.18)', fill: true, tension: .3, pointBackgroundColor: ink }] }, options: { ...base, scales: { y: { beginAtZero: true } } } });
  mk('chPop', { type: 'bar', data: { labels: r.popular.map(p => p.name), datasets: [{ label: 'Quantity sold', data: r.popular.map(p => p.quantity), backgroundColor: green, borderRadius: 6 }] }, options: { ...base, indexAxis: 'y', scales: { x: { beginAtZero: true, ticks: { precision: 0 } } } } });
  mk('chStatus', { type: 'doughnut', data: { labels: STEPS, datasets: [{ data: STEPS.map(s => r.byStatus[s] || 0), backgroundColor: [blue, gold, green, '#8892a6'] }] }, options: { responsive: true, plugins: { legend: { position: 'bottom' } } } });
}

/* =====================================================================
   Boot
   ===================================================================== */
(async function boot() {
  try { const { user } = await api('/me'); me = user; enterPortal(); }
  catch (_) { renderLanding(); }
})();
})();

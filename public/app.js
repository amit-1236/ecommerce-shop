/* ── State ──────────────────────────────────────────────── */
let cart = JSON.parse(localStorage.getItem('cart') || '[]');
let currentUser = null;
let allProducts = [];
let activeCategory = null;
let currentSort = '';

/* ── Init ───────────────────────────────────────────────── */
(async () => {
  await checkAuth();
  await loadCategories();
  await loadProducts();
  renderCartCount();
})();

/* ── Page Router ─────────────────────────────────────────── */
function showPage(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const target = document.getElementById(`page-${name}`);
  if (target) target.classList.add('active');
  if (name === 'orders') loadOrders();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ── Auth ───────────────────────────────────────────────── */
async function checkAuth() {
  try {
    const res = await api('/api/auth/me');
    currentUser = res.user;
  } catch { currentUser = null; }
  updateAuthUI();
}

function updateAuthUI() {
  const authArea  = document.getElementById('auth-area');
  const userArea  = document.getElementById('user-area');
  const ordersBtn = document.getElementById('orders-btn');
  if (currentUser) {
    authArea.style.display  = 'none';
    userArea.style.display  = 'flex';
    ordersBtn.style.display = '';
    document.getElementById('user-greeting').textContent = `Hi, ${currentUser.name.split(' ')[0]} 👋`;
  } else {
    authArea.style.display  = 'flex';
    userArea.style.display  = 'none';
    ordersBtn.style.display = 'none';
  }
}

async function login() {
  const email    = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const errEl    = document.getElementById('login-error');
  errEl.style.display = 'none';
  try {
    const res = await api('/api/auth/login', { method: 'POST', body: { email, password } });
    currentUser = res.user;
    updateAuthUI();
    showToast(`Welcome back, ${res.user.name.split(' ')[0]}!`);
    showPage('home');
  } catch (e) {
    errEl.textContent = e.message;
    errEl.style.display = 'block';
  }
}

async function register() {
  const name     = document.getElementById('reg-name').value.trim();
  const email    = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;
  const errEl    = document.getElementById('register-error');
  errEl.style.display = 'none';
  if (password.length < 6) {
    errEl.textContent = 'Password must be at least 6 characters.';
    errEl.style.display = 'block'; return;
  }
  try {
    const res = await api('/api/auth/register', { method: 'POST', body: { name, email, password } });
    currentUser = res.user;
    updateAuthUI();
    showToast(`Account created! Welcome, ${res.user.name.split(' ')[0]}!`);
    showPage('home');
  } catch (e) {
    errEl.textContent = e.message;
    errEl.style.display = 'block';
  }
}

async function logout() {
  await api('/api/auth/logout', { method: 'POST' });
  currentUser = null;
  updateAuthUI();
  showToast('Logged out.');
  showPage('home');
}

/* ── Products ────────────────────────────────────────────── */
async function loadProducts(search = '') {
  const grid = document.getElementById('product-grid');
  grid.innerHTML = '<div class="loading-spinner">Loading products…</div>';
  const params = new URLSearchParams();
  if (activeCategory) params.set('category', activeCategory);
  if (search)         params.set('search', search);
  if (currentSort)    params.set('sort', currentSort);
  allProducts = await api(`/api/products?${params}`);
  renderProducts(allProducts);
}

function renderProducts(products) {
  const grid = document.getElementById('product-grid');
  if (!products.length) {
    grid.innerHTML = '<div class="loading-spinner">No products found.</div>';
    return;
  }
  grid.innerHTML = products.map(p => `
    <div class="product-card" onclick="openDetail(${p.id})">
      <img src="${p.image}" alt="${p.name}" loading="lazy"
           onerror="this.src='https://via.placeholder.com/400x300?text=No+Image'"/>
      <div class="card-body">
        <div class="card-category">${p.category}</div>
        <div class="card-name">${p.name}</div>
        <div class="card-desc">${p.description}</div>
      </div>
      <div class="card-footer">
        <div class="card-price">$${p.price.toFixed(2)}</div>
        <button class="add-cart-btn" onclick="event.stopPropagation(); addToCart(${p.id})">+ Cart</button>
      </div>
    </div>
  `).join('');
}

async function loadCategories() {
  const cats = await api('/api/categories');
  const container = document.getElementById('category-filters');
  cats.forEach(c => {
    const btn = document.createElement('button');
    btn.className = 'chip';
    btn.textContent = c;
    btn.onclick = () => filterCategory(c, btn);
    container.appendChild(btn);
  });
}

function filterCategory(cat, btn) {
  activeCategory = cat;
  document.querySelectorAll('.filter-chips .chip').forEach(c => c.classList.remove('active'));
  btn.classList.add('active');
  loadProducts(document.getElementById('search-input').value);
}

function sortProducts(val) {
  currentSort = val;
  loadProducts(document.getElementById('search-input').value);
}

let searchTimer;
function handleSearch(val) {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => loadProducts(val), 300);
}

/* ── Product Detail ──────────────────────────────────────── */
async function openDetail(id) {
  const p = await api(`/api/products/${id}`);
  const content = document.getElementById('product-detail-content');
  content.innerHTML = `
    <div class="detail-grid">
      <img class="detail-image" src="${p.image}" alt="${p.name}"
           onerror="this.src='https://via.placeholder.com/600x600?text=No+Image'"/>
      <div class="detail-info">
        <h1>${p.name}</h1>
        <div class="detail-category">${p.category}</div>
        <div class="detail-price">$${p.price.toFixed(2)}</div>
        <p class="detail-desc">${p.description}</p>
        <div class="qty-row">
          <button class="qty-btn" onclick="changeQty(-1)">−</button>
          <span class="qty-value" id="detail-qty">1</span>
          <button class="qty-btn" onclick="changeQty(1)">+</button>
        </div>
        <div class="detail-stock">✓ In Stock (${p.stock} available)</div>
        <br/>
        <button class="btn btn-primary btn-lg" onclick="addToCartQty(${p.id})">
          🛒 Add to Cart
        </button>
      </div>
    </div>
  `;
  showPage('detail');
}

function changeQty(delta) {
  const el = document.getElementById('detail-qty');
  const newVal = Math.max(1, Math.min(10, parseInt(el.textContent) + delta));
  el.textContent = newVal;
}

function addToCartQty(productId) {
  const qty = parseInt(document.getElementById('detail-qty')?.textContent || '1');
  addToCart(productId, qty);
}

/* ── Cart ────────────────────────────────────────────────── */
function addToCart(productId, qty = 1) {
  const product = allProducts.find(p => p.id === productId);
  if (!product) return;
  const existing = cart.find(i => i.productId === productId);
  if (existing) existing.quantity += qty;
  else cart.push({ productId, quantity: qty, name: product.name, price: product.price, image: product.image });
  saveCart();
  renderCartCount();
  showToast(`${product.name} added to cart!`);
}

function saveCart() { localStorage.setItem('cart', JSON.stringify(cart)); }

function renderCartCount() {
  const total = cart.reduce((s, i) => s + i.quantity, 0);
  document.getElementById('cart-count').textContent = total;
}

function openCart() {
  document.getElementById('cart-overlay').classList.add('open');
  document.getElementById('cart-drawer').classList.add('open');
  renderCartDrawer();
}

function closeCart() {
  document.getElementById('cart-overlay').classList.remove('open');
  document.getElementById('cart-drawer').classList.remove('open');
}

function renderCartDrawer() {
  const container = document.getElementById('cart-items');
  const totalEl   = document.getElementById('cart-total');
  if (!cart.length) {
    container.innerHTML = '<div class="cart-empty">🛒<br/>Your cart is empty</div>';
    totalEl.textContent = '$0.00';
    return;
  }
  let total = 0;
  container.innerHTML = cart.map((item, idx) => {
    const subtotal = item.price * item.quantity;
    total += subtotal;
    return `
      <div class="cart-item">
        <img src="${item.image}" alt="${item.name}"
             onerror="this.src='https://via.placeholder.com/64?text=IMG'"/>
        <div class="cart-item-info">
          <div class="cart-item-name">${item.name}</div>
          <div class="cart-item-price">$${item.price.toFixed(2)} × ${item.quantity}</div>
          <div class="cart-item-actions">
            <button onclick="updateCartQty(${idx}, -1)">−</button>
            <span>${item.quantity}</span>
            <button onclick="updateCartQty(${idx},  1)">+</button>
            <button onclick="removeFromCart(${idx})" style="color:#ef4444">✕</button>
          </div>
        </div>
        <div style="font-weight:700;color:#6366f1">$${subtotal.toFixed(2)}</div>
      </div>
    `;
  }).join('');
  totalEl.textContent = `$${total.toFixed(2)}`;
}

function updateCartQty(idx, delta) {
  cart[idx].quantity += delta;
  if (cart[idx].quantity <= 0) cart.splice(idx, 1);
  saveCart(); renderCartCount(); renderCartDrawer();
}

function removeFromCart(idx) {
  cart.splice(idx, 1);
  saveCart(); renderCartCount(); renderCartDrawer();
}

/* ── Checkout ────────────────────────────────────────────── */
async function checkout() {
  if (!currentUser) {
    closeCart();
    showToast('Please log in to checkout.');
    showPage('login');
    return;
  }
  if (!cart.length) { showToast('Your cart is empty.'); return; }
  try {
    const items = cart.map(i => ({ productId: i.productId, quantity: i.quantity }));
    const res = await api('/api/orders', { method: 'POST', body: { items } });
    cart = [];
    saveCart(); renderCartCount();
    closeCart();
    showToast(`Order #${res.orderId} placed! Total: $${res.total}`);
    showPage('orders');
  } catch (e) {
    showToast(`Checkout failed: ${e.message}`);
  }
}

/* ── Orders ──────────────────────────────────────────────── */
async function loadOrders() {
  if (!currentUser) { showPage('login'); return; }
  const container = document.getElementById('orders-list');
  container.innerHTML = '<div class="loading-spinner">Loading orders…</div>';
  try {
    const orders = await api('/api/orders');
    if (!orders.length) {
      container.innerHTML = '<div class="no-orders">📦 You have no orders yet.</div>';
      return;
    }
    container.innerHTML = orders.map(o => `
      <div class="order-card">
        <div class="order-header">
          <div>
            <div class="order-id">Order #${o.id}</div>
            <div class="order-date">${new Date(o.created_at).toLocaleDateString('en-US', { dateStyle: 'medium' })}</div>
          </div>
          <span class="order-status">${capitalize(o.status)}</span>
        </div>
        <div class="order-items-list">
          ${o.items.map(i => `
            <div class="order-item">
              <img src="${i.image}" alt="${i.name}" onerror="this.src='https://via.placeholder.com/48'"/>
              <div class="order-item-info">
                <strong>${i.name}</strong><br/>
                Qty: ${i.quantity} × $${parseFloat(i.price).toFixed(2)}
              </div>
            </div>
          `).join('')}
        </div>
        <div class="order-total">Total: $${parseFloat(o.total).toFixed(2)}</div>
      </div>
    `).join('');
  } catch { container.innerHTML = '<div class="no-orders">Failed to load orders.</div>'; }
}

/* ── Helpers ─────────────────────────────────────────────── */
async function api(url, { method = 'GET', body } = {}) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

let toastTimer;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
}

function capitalize(str) { return str.charAt(0).toUpperCase() + str.slice(1); }

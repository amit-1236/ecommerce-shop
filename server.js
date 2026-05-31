const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const Database = require('better-sqlite3');
const path = require('path');

const app = express();
const db = new Database('shop.db');

// ── Database setup ──────────────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    name      TEXT NOT NULL,
    email     TEXT UNIQUE NOT NULL,
    password  TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS products (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    description TEXT,
    price       REAL NOT NULL,
    image       TEXT,
    category    TEXT,
    stock       INTEGER DEFAULT 100
  );

  CREATE TABLE IF NOT EXISTS orders (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL,
    total      REAL NOT NULL,
    status     TEXT DEFAULT 'pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id   INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    quantity   INTEGER NOT NULL,
    price      REAL NOT NULL,
    FOREIGN KEY (order_id)   REFERENCES orders(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
  );
`);

// Seed sample products
const count = db.prepare('SELECT COUNT(*) as c FROM products').get().c;
if (count === 0) {
  const insert = db.prepare(`
    INSERT INTO products (name, description, price, image, category, stock)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const products = [
    ['Wireless Headphones', 'Premium noise-cancelling over-ear headphones with 30h battery life.', 79.99,  'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400', 'Electronics', 50],
    ['Smart Watch',         'Track fitness, notifications, and more on your wrist.',              149.99, 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400', 'Electronics', 30],
    ['Running Shoes',       'Lightweight, breathable shoes built for performance.',                59.99, 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400', 'Footwear',    80],
    ['Leather Backpack',    'Durable full-grain leather backpack with laptop sleeve.',             89.99, 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=400', 'Bags',        40],
    ['Sunglasses',          'UV400 polarised lenses in a classic aviator frame.',                 34.99, 'https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=400', 'Accessories', 60],
    ['Coffee Maker',        '12-cup programmable coffee maker with built-in grinder.',            49.99, 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=400', 'Kitchen',     25],
    ['Yoga Mat',            'Non-slip eco-friendly mat with alignment lines.',                    29.99, 'https://images.unsplash.com/photo-1601925228925-8fde08d7a3d3?w=400', 'Fitness',     70],
    ['Desk Lamp',           'LED desk lamp with adjustable colour temperature and USB port.',     39.99, 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=400', 'Home',        45],
  ];
  products.forEach(p => insert.run(...p));
}

// ── Middleware ───────────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: 'shopify-secret-2024',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 7 * 24 * 60 * 60 * 1000 }
}));
app.use(express.static(path.join(__dirname, 'public')));

const requireAuth = (req, res, next) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Please log in first.' });
  next();
};

// ── Auth routes ──────────────────────────────────────────────────────────────
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'All fields required.' });
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) return res.status(409).json({ error: 'Email already registered.' });
  const hashed = await bcrypt.hash(password, 10);
  const result = db.prepare('INSERT INTO users (name, email, password) VALUES (?, ?, ?)').run(name, email, hashed);
  req.session.userId = result.lastInsertRowid;
  req.session.userName = name;
  res.json({ message: 'Registered successfully!', user: { id: result.lastInsertRowid, name, email } });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required.' });
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user) return res.status(401).json({ error: 'Invalid credentials.' });
  const match = await bcrypt.compare(password, user.password);
  if (!match) return res.status(401).json({ error: 'Invalid credentials.' });
  req.session.userId = user.id;
  req.session.userName = user.name;
  res.json({ message: 'Logged in!', user: { id: user.id, name: user.name, email: user.email } });
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy();
  res.json({ message: 'Logged out.' });
});

app.get('/api/auth/me', (req, res) => {
  if (!req.session.userId) return res.json({ user: null });
  const user = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(req.session.userId);
  res.json({ user });
});

// ── Product routes ───────────────────────────────────────────────────────────
app.get('/api/products', (req, res) => {
  const { category, search, sort } = req.query;
  let sql = 'SELECT * FROM products WHERE 1=1';
  const params = [];
  if (category) { sql += ' AND category = ?'; params.push(category); }
  if (search)   { sql += ' AND (name LIKE ? OR description LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  if (sort === 'price_asc')  sql += ' ORDER BY price ASC';
  else if (sort === 'price_desc') sql += ' ORDER BY price DESC';
  else sql += ' ORDER BY id ASC';
  res.json(db.prepare(sql).all(...params));
});

app.get('/api/products/:id', (req, res) => {
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found.' });
  res.json(product);
});

app.get('/api/categories', (req, res) => {
  const cats = db.prepare('SELECT DISTINCT category FROM products').all().map(r => r.category);
  res.json(cats);
});

// ── Order routes ─────────────────────────────────────────────────────────────
app.post('/api/orders', requireAuth, (req, res) => {
  const { items } = req.body; // [{ productId, quantity }]
  if (!items || !items.length) return res.status(400).json({ error: 'Cart is empty.' });

  const createOrder  = db.prepare('INSERT INTO orders (user_id, total, status) VALUES (?, ?, ?)');
  const createItem   = db.prepare('INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)');
  const getProduct   = db.prepare('SELECT * FROM products WHERE id = ?');

  let total = 0;
  const resolved = [];

  for (const item of items) {
    const product = getProduct.get(item.productId);
    if (!product) return res.status(404).json({ error: `Product ${item.productId} not found.` });
    total += product.price * item.quantity;
    resolved.push({ product, quantity: item.quantity });
  }

  const placeOrder = db.transaction(() => {
    const order = createOrder.run(req.session.userId, total.toFixed(2), 'confirmed');
    for (const { product, quantity } of resolved) {
      createItem.run(order.lastInsertRowid, product.id, quantity, product.price);
    }
    return order.lastInsertRowid;
  });

  const orderId = placeOrder();
  res.json({ message: 'Order placed!', orderId, total: total.toFixed(2) });
});

app.get('/api/orders', requireAuth, (req, res) => {
  const orders = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC').all(req.session.userId);
  const itemsStmt = db.prepare(`
    SELECT oi.*, p.name, p.image FROM order_items oi
    JOIN products p ON oi.product_id = p.id
    WHERE oi.order_id = ?
  `);
  const result = orders.map(o => ({ ...o, items: itemsStmt.all(o.id) }));
  res.json(result);
});

// ── Start ────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🛒  Shop running → http://localhost:${PORT}`));

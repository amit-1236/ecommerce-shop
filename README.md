# 🛒 ShopZen — Full-Stack E-Commerce App

A complete e-commerce site built with **Express.js + SQLite** backend and a clean HTML/CSS/JS frontend.

---

## Features

- **Product Listings** — grid view with category filters, search & sort
- **Product Detail Page** — image, description, quantity selector
- **Shopping Cart** — persistent drawer with add/remove/update
- **User Auth** — register, login, logout (sessions + bcrypt)
- **Order Processing** — checkout, order history page
- **Database** — SQLite with users, products, orders, order_items tables
- **8 Sample Products** — seeded automatically on first run

---

## Quick Start

### 1. Prerequisites
- [Node.js](https://nodejs.org/) v18+

### 2. Install dependencies
```bash
cd ecommerce
npm install
```

### 3. Run the server
```bash
npm start
```

### 4. Open in browser
```
http://localhost:3000
```

> The SQLite database (`shop.db`) and 8 sample products are created automatically on first start.

---

## Project Structure

```
ecommerce/
├── server.js          ← Express server + all API routes
├── package.json
├── shop.db            ← SQLite database (auto-created)
└── public/
    ├── index.html     ← Single-page app shell
    ├── style.css      ← All styles
    └── app.js         ← Frontend logic (routing, cart, API calls)
```

---

## API Endpoints

| Method | Endpoint              | Auth | Description          |
|--------|-----------------------|------|----------------------|
| POST   | /api/auth/register    | —    | Register new user    |
| POST   | /api/auth/login       | —    | Log in               |
| POST   | /api/auth/logout      | —    | Log out              |
| GET    | /api/auth/me          | —    | Current session user |
| GET    | /api/products         | —    | List products        |
| GET    | /api/products/:id     | —    | Product detail       |
| GET    | /api/categories       | —    | All categories       |
| POST   | /api/orders           | ✓    | Place order          |
| GET    | /api/orders           | ✓    | User's orders        |

---

## Dev Mode (auto-restart on file changes)
```bash
npm run dev
```

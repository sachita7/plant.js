# Ash & Platinum — Plant Shop (v1)

A minimal, ash-gray/platinum themed plant e-commerce site.

- **Frontend:** plain HTML, CSS, JavaScript (no build step) — Home, Plants, Login/Register, Cart, Buy Now / Payment, Orders
- **Backend:** Node.js + Express + SQLite (real database, via `better-sqlite3`)
- **Auth:** real authentication — passwords hashed with `bcryptjs`, sessions via JWT
- **Payments:** eSewa gateway integration (test/sandbox credentials included) + Bank Transfer with manual reference confirmation

## 1. Run the backend

```bash
cd backend
npm install          # already done if you received node_modules, otherwise run this
cp .env.example .env # then edit values if needed
npm start
`

The API runs at `http://localhost:4000`. On first run it creates `backend/db/plantshop.db`
(a real SQLite file) and seeds it with 12 plants.

## 2. Run the frontend

The frontend is plain static HTML/CSS/JS, so any static file server works. From the
`frontend` folder:

```bash
cd frontend
python3 -m http.server 5500
```

Then open `http://localhost:5500/index.html` in your browser.

> The frontend calls the API at `http://localhost:4000/api` (see `API_BASE` at the
> top of `frontend/js/main.js`) — update that if you deploy the backend elsewhere.
> Also update `FRONTEND_URL` in `backend/.env` to match wherever you serve the
> frontend, since it's used to build the eSewa redirect URLs.

## 3. Try it out

1. Go to **Plants**, pick any plant, click **Add to Cart** or **Buy Now**.
2. **Buy Now** asks you to log in first (create an account on **Register** if new).
3. After logging in, the payment modal opens: choose quantity, then choose
   **eSewa** or **Bank Transfer**.
   - **eSewa** creates a real pending order in the database, then redirects you
     to eSewa's *test/sandbox* payment page using their official signed-form flow.
     (Use eSewa's public test login `9806800001` / password `Nepal@123` / MPIN
     `1122` / OTP `123456` on the sandbox page.)
   - **Bank Transfer** shows the shop's bank details, lets you submit your
     transfer reference number, and creates a pending order for manual
     confirmation by shop staff.
4. Check **My Orders** to see order status (`pending` / `paid` / `failed`).

## Project structure

```
plant-shop/
├── backend/
│   ├── server.js            # Express app entry point
│   ├── db/database.js       # SQLite schema + seed data
│   ├── middleware/auth.js   # JWT auth guard
│   └── routes/
│       ├── auth.js          # register / login / me
│       ├── plants.js        # list / get plants
│       ├── cart.js          # server-side cart (optional, protected)
│       ├── orders.js        # create / list orders
│       └── payment.js       # eSewa + Bank payment flows
└── frontend/
    ├── index.html           # Home
    ├── plants.html          # Plants grid (max 3 per row) + Buy Now modal
    ├── login.html / register.html
    ├── orders.html          # Order history & status
    ├── payment-success.html # eSewa redirect landing page
    ├── css/style.css        # Ash gray / platinum theme
    └── js/
        ├── main.js          # API client, auth state, cart drawer
        ├── plants.js        # Plants page rendering + filters
        ├── payment.js       # Buy Now payment modal logic
        └── auth.js          # Login/Register form handling
```

## Notes for going to production

- Replace `JWT_SECRET` in `.env` with a long random string.
- Replace `ESEWA_MERCHANT_CODE` / `ESEWA_SECRET_KEY` with your real merchant
  credentials from https://merchant.esewa.com.np, and switch
  `ESEWA_PAYMENT_URL` to the live endpoint (`https://epay.esewa.com.np/...`)
  instead of the `rc-epay` sandbox one.
- The `bank/confirm` endpoint just records the buyer's reference number —
  wire it up to your real bank statement / admin dashboard to mark orders
  `paid` for real.
- Consider moving `frontend/js/main.js`'s `API_BASE` into a config so it's
  easy to point at a deployed backend URL.

## What's next (you mentioned adding more later)

Ideas for follow-up features: admin dashboard to manage plants/orders, product
detail pages, search, reviews, wishlist, email receipts, real eSewa/Khalti
production keys, order tracking emails, pagination for large catalogs.

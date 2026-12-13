# UrbanKart – Full Stack Fashion Store

Node.js + Express + SQLite backend, plain HTML/CSS/JavaScript frontend.

## Run it
1. Install Node.js 18+ from nodejs.org
2. In this folder run:  `npm install`
3. Start:  `npm start`
4. Open http://localhost:3000

The database (`urbankart.db`) is created and filled with 24 products automatically on first run.
Reset it any time with `npm run seed`.

Demo login: demo@urbankart.com / demo1234
Coupons: WELCOME10 (10%), URBAN200 (Rs.200 off above Rs.1499), FESTIVE15 (15% above Rs.2999)

## Structure
server.js            Express app entry point
db.js                SQLite tables + seed data + placeholder product images
lib/auth.js          JWT sign/verify + login-required middleware
lib/pricing.js       Cart totals, coupons, delivery fee (server-side, tamper-proof)
routes/auth.js       Register, login, profile
routes/products.js   Listing, filters, sort, pagination, search suggestions, detail, reviews
routes/orders.js     Quote, place order, order history, order tracking
routes/account.js    Wishlist, saved addresses, newsletter
public/css/style.css All styling (navy/coral/green theme, responsive)
public/js/app.js     Shared: header, footer, search suggestions, cart, wishlist, API helper
public/index.html + js/home.js          Home page
public/products.html + js/products.js   Product listing
public/product.html + js/product.js     Product detail
public/cart.html + js/cart.js           Cart
public/checkout.html + js/checkout.js   Checkout
public/login.html                       Login / Register
public/account.html + js/account.js     My Account
public/track.html                       Order tracking
public/info.html                        Return policy, shipping, FAQ

## Notes
- Payments are simulated (nothing is charged or stored).
- Order tracking advances one stage per minute for demo purposes
  (change MINUTES_PER_STAGE in routes/orders.js).
- Set JWT_SECRET as an environment variable before any real deployment.

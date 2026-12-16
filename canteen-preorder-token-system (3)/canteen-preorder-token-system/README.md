# Campus Canteen: Pre-Order and Token Management System

A three-portal canteen app (Student, Staff, Admin) that lets students pre-order food, pay (simulated), get a digital token and collect when it is ready. Everything is stored in **MongoDB**. There is no MySQL or MariaDB anywhere in the project.

## Features

**Student:** register and log in, browse the menu by category with search, cart sidebar with +/- controls, simulated payment (UPI, Google Pay, Card, Cash on Pickup), unique digital token, live order tracking (PLACED > PREPARING > READY > COLLECTED), notifications, order history.

**Staff:** a kitchen board with New, Preparing, Ready and Completed columns. Buttons: Start Preparing, Mark as Ready, Mark as Collected. Every change is saved in MongoDB and the student is notified.

**Admin:** dashboard stats, user management (add staff, edit, activate/deactivate), menu management (add, edit, delete, price, stock, availability, category, image upload, prep time), order management with status/date filters, and reports with charts.

## Technology stack

HTML5, CSS3, Bootstrap 5, Bootstrap Icons, JavaScript, Chart.js, Node.js, Express.js, MongoDB, Mongoose, bcryptjs, express-session, dotenv.

## Setup

### 1. Install MongoDB
Install MongoDB Community Edition from https://www.mongodb.com/try/download/community and start it.

- Windows: it runs as a service (or run `mongod`).
- macOS: `brew tap mongodb/brew && brew install mongodb-community && brew services start mongodb-community`
- Linux: `sudo systemctl start mongod`

### 2. Database setup
Nothing to create by hand. On first start the app creates the `canteen_db` database, its collections, three demo accounts and a sample menu.

### 3. Environment configuration
Copy `.env.example` to `.env`:

```
PORT=3000
MONGODB_URI=mongodb://127.0.0.1:27017/canteen_db
SESSION_SECRET=canteen_secret_2026
```

### 4. Install and run
```
npm install
npm start
```
Open **http://localhost:3000**

## Demo logins (created automatically)

| Portal  | Email                | Password     |
|---------|----------------------|--------------|
| Student | student@canteen.com  | Student@123  |
| Staff   | staff@canteen.com    | Staff@123    |
| Admin   | admin@canteen.com    | Admin@123    |

Students can also register themselves. Staff and admin accounts are created by an admin. Change the demo passwords before real use.

## Workflow

1. Landing page: choose Student, Staff or Admin.
2. **Student:** Menu > Add to Cart > Proceed to Payment > Order placed > Token (for example `#001`) > Track status.
3. **Staff:** Order queue > Start Preparing > Mark as Ready (student gets "Your food has been prepared! Token #001 is ready for collection.") > Mark as Collected.
4. **Admin:** Dashboard > Users > Menu and stock > Orders > Reports.

Tip: to see the student and staff sides talk to each other, log in as the student in one browser and as staff in another (or a private window), because both share one session cookie per browser.

## How data flows

- Orders, tokens, status changes and notifications are all written to MongoDB. The student and staff screens refresh every few seconds from the database.
- Prices and totals are calculated on the server from the menu, never trusted from the browser.
- Stock is reserved atomically when an order is placed, so two students cannot buy the last portion.
- Token numbers come from an atomic counter in MongoDB, so they are never duplicated.
- Payment is simulated. Card numbers and CVV are validated and then discarded; only a masked reference (for example "Card ending 4242") is stored.
- Cash on Pickup orders stay "Pending" until staff mark them Collected, then become "Paid".
- "Today's Sales" counts paid orders only.

## REST API

| Method | Route | Access |
|---|---|---|
| POST | /api/register, /api/login, /api/logout | public / session |
| GET | /api/menu | logged in |
| POST, GET | /api/orders | student |
| GET | /api/orders/:id | owner, staff, admin |
| GET | /api/staff/orders | staff |
| PATCH | /api/orders/:id/status | staff |
| GET | /api/notifications | logged in |
| GET | /api/admin/stats, /users, /menu, /orders, /reports | admin |
| POST, PATCH | /api/admin/users, /api/admin/users/:id | admin |
| POST, PATCH, DELETE | /api/admin/menu, /api/admin/menu/:id | admin |

## Folder structure

```
canteen-preorder-token-system/
├── public/            index.html, app.js, style.css
├── models/            User.js, MenuItem.js, Order.js, Notification.js, Counter.js
├── routes/            authRoutes.js, menuRoutes.js, orderRoutes.js, staffRoutes.js, adminRoutes.js
├── middleware/        auth.js (requireLogin, requireRole), helpers.js
├── seed.js            demo accounts and sample menu (runs on first start)
├── server.js
├── .env, .env.example
├── package.json
└── README.md
```

## Troubleshooting

- "Could not connect to MongoDB": start `mongod` and check `MONGODB_URI` in `.env`.
- Port in use: change `PORT` in `.env`.
- Sessions use the default in-memory store, which is fine for a college demo. Logins reset when the server restarts.

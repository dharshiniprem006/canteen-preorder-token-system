# 🍽️ Campus Canteen – Pre-Order and Token Management System

A web-based campus canteen management application that allows students to browse food menus, place orders in advance, make simulated payments, and receive digital tokens for easy food collection.

The system provides three separate portals — **Student, Staff, and Admin** — to simplify canteen operations and improve the ordering experience.

## 🎯 Project Objective

The main objective of this project is to reduce waiting time in college canteens, simplify food ordering, manage digital tokens, and improve coordination between students and canteen staff.

## ✨ Key Features

### 👨‍🎓 Student Portal
- Student registration and login.
- Browse food items by category.
- Search and add food items to cart.
- Simulated payment options.
- Generate unique digital order tokens.
- Track order status.
- View order history and notifications.

### 👨‍🍳 Staff Portal
- View incoming orders.
- Manage the kitchen order queue.
- Update order status:
  - New
  - Preparing
  - Ready
  - Collected
- Notify students when orders are ready.

### 👨‍💼 Admin Portal
- Dashboard with order statistics.
- Manage student and staff accounts.
- Add, edit, and delete menu items.
- Manage food prices, stock, and availability.
- Monitor orders and their status.
- View sales reports and charts.

## 🛠️ Technologies Used

| Category | Technologies |
|---|---|
| Frontend | HTML5, CSS3, JavaScript |
| UI Framework | Bootstrap 5, Bootstrap Icons |
| Charts | Chart.js |
| Backend | Node.js, Express.js |
| Database | MongoDB |
| ODM | Mongoose |
| Authentication | bcryptjs, express-session |
| Environment Configuration | dotenv |

## 🔄 Application Workflow

1. Students log in and browse the food menu.
2. Students add food items to their cart.
3. Students place orders using the simulated payment process.
4. A unique digital token is generated.
5. Staff receive and prepare the order.
6. Staff update the order status.
7. Students receive notifications when their food is ready.
8. Staff mark the order as collected.

## 🗄️ Database

The application uses MongoDB to store:
- User details
- Menu items
- Orders
- Notifications
- Token counter information

## ⚙️ Installation and Setup

### Prerequisites
- Node.js and npm
- MongoDB Community Server

### Step 1: Clone the repository

```bash
git clone https://github.com/dharshiniprem006/canteen-preorder-token-system.git
```

### Step 2: Navigate to the project folder

```bash
cd canteen-preorder-token-system
```

### Step 3: Install dependencies

```bash
npm install
```

### Step 4: Configure environment variables

Create a `.env` file in the project root using `.env.example` as a reference.

```env
PORT=3000
MONGODB_URI=mongodb://127.0.0.1:27017/canteen_db
SESSION_SECRET=your_private_session_secret
```

### Step 5: Start MongoDB

Make sure your MongoDB server is running.

### Step 6: Run the application

```bash
npm start
```

### Step 7: Open in browser

```text
http://localhost:3000
```

## 📁 Project Structure

```text
canteen-preorder-token-system/
│
├── middleware/
│   ├── auth.js
│   └── helpers.js
│
├── models/
│   ├── Counter.js
│   ├── MenuItem.js
│   ├── Notification.js
│   ├── Order.js
│   └── User.js
│
├── public/
│   ├── index.html
│   ├── app.js
│   └── style.css
│
├── routes/
│   ├── adminRoutes.js
│   ├── authRoutes.js
│   ├── menuRoutes.js
│   ├── orderRoutes.js
│   └── staffRoutes.js
│
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── seed.js
├── server.js
└── README.md
```

## 🔐 Security and Data Handling

- Passwords are hashed using bcryptjs.
- Session-based authentication is implemented.
- Role-based access is used for student, staff, and admin operations.
- Order totals are calculated on the server.
- Stock reservation and token generation use MongoDB operations.

## 💳 Payment Information

This project uses a **simulated payment process** for demonstration purposes. It does not process real financial transactions.

## 🚀 Future Enhancements

- Real payment gateway integration.
- Mobile-friendly application enhancements.
- Advanced analytics and demand forecasting.
- Email or SMS order notifications.
- Cloud deployment.

## 👩‍💻 Developer

**Dharshini P**

Computer Science and Engineering Student

GitHub: [@dharshiniprem006](https://github.com/dharshiniprem006)

---

⭐ If you find this project interesting, feel free to explore the repository!

**Built with passion to make campus canteen ordering smarter and faster.**

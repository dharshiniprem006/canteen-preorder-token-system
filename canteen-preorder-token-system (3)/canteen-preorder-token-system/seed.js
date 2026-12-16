const bcrypt = require('bcryptjs');
const User = require('./models/User');
const MenuItem = require('./models/MenuItem');

const DEMO_USERS = [
  { name: 'Canteen Admin', email: 'admin@canteen.com', phone: '9000000001', role: 'admin', password: 'Admin@123' },
  { name: 'Kitchen Staff', email: 'staff@canteen.com', phone: '9000000002', role: 'staff', password: 'Staff@123' },
  { name: 'Demo Student', email: 'student@canteen.com', phone: '9000000003', role: 'student', password: 'Student@123' }
];

const DEMO_MENU = [
  ['Idli (3 pcs)', 'Soft steamed idlis with sambar and coconut chutney', 'Breakfast', 30, 60, 5],
  ['Masala Dosa', 'Crisp dosa with spiced potato filling', 'Breakfast', 50, 40, 8],
  ['Pongal', 'Ghee pongal with sambar and chutney', 'Breakfast', 40, 30, 6],
  ['Veg Meals', 'Rice, sambar, rasam, two poriyals, curd and pickle', 'Meals', 80, 50, 10],
  ['Chicken Biryani', 'Seera samba biryani with raita', 'Meals', 120, 35, 12],
  ['Veg Fried Rice', 'Wok-tossed rice with fresh vegetables', 'Meals', 70, 8, 10],
  ['Samosa (2 pcs)', 'Crispy samosas with mint chutney', 'Snacks', 25, 80, 3],
  ['Veg Puff', 'Flaky puff pastry with spiced vegetable filling', 'Snacks', 20, 6, 2],
  ['Veg Sandwich', 'Grilled sandwich with cheese and veggies', 'Fast Food', 45, 40, 6],
  ['Veg Burger', 'Crunchy patty with lettuce and sauce', 'Fast Food', 60, 25, 8],
  ['Filter Coffee', 'Strong South Indian filter coffee', 'Beverages', 15, 100, 2],
  ['Masala Tea', 'Ginger and cardamom tea', 'Beverages', 12, 100, 2],
  ['Fresh Lime Soda', 'Sweet or salted, chilled', 'Beverages', 25, 60, 3],
  ['Gulab Jamun (2 pcs)', 'Warm gulab jamun in sugar syrup', 'Desserts', 30, 40, 3],
  ['Chocolate Ice Cream', 'Single scoop cup', 'Desserts', 35, 0, 2]
];

async function seedDatabase() {
  if ((await User.countDocuments()) === 0) {
    for (const u of DEMO_USERS) {
      await User.create({ ...u, password: await bcrypt.hash(u.password, 10) });
    }
    console.log('Seeded demo admin, staff and student accounts.');
  }
  if ((await MenuItem.countDocuments()) === 0) {
    await MenuItem.insertMany(DEMO_MENU.map(([name, description, category, price, stock, prepMinutes]) => ({
      name, description, category, price, stock, prepMinutes, available: stock > 0
    })));
    console.log('Seeded sample menu items.');
  }
}

module.exports = { seedDatabase };

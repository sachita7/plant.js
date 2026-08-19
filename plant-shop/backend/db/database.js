// database.js
// Sets up a local SQLite database file (plantshop.db) using better-sqlite3.
// This gives us a REAL persistent database (not an in-memory mock).

const path = require("path");
const Database = require("better-sqlite3");

const DB_PATH = path.join(__dirname, "plantshop.db");
const db = new Database(DB_PATH);

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

// ---------- Schema ----------
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS plants (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price REAL NOT NULL,
  stock INTEGER NOT NULL DEFAULT 20,
  description TEXT,
  care TEXT,
  image_url TEXT
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  plant_id INTEGER NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  total_price REAL NOT NULL,
  payment_method TEXT NOT NULL,        -- 'esewa' | 'bank'
  payment_status TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'paid' | 'failed'
  transaction_uuid TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (plant_id) REFERENCES plants(id)
);

CREATE TABLE IF NOT EXISTS cart_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  plant_id INTEGER NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (plant_id) REFERENCES plants(id),
  UNIQUE(user_id, plant_id)
);
`);

// ---------- Seed plants (only if table is empty) ----------
const plantCount = db.prepare("SELECT COUNT(*) as c FROM plants").get().c;

if (plantCount === 0) {
  const insert = db.prepare(`
    INSERT INTO plants (name, category, price, stock, description, care, image_url)
    VALUES (@name, @category, @price, @stock, @description, @care, @image_url)
  `);

  const plants = [
    {
      name: "Monstera Deliciosa",
      category: "Indoor",
      price: 1200,
      stock: 15,
      description: "A large-leafed tropical favorite known for its dramatic split leaves.",
      care: "Bright indirect light, water when top soil is dry.",
      image_url: "https://images.unsplash.com/photo-1614594975525-e45190c55d0b?w=500&q=80"
    },
    {
      name: "Snake Plant",
      category: "Indoor",
      price: 650,
      stock: 25,
      description: "Extremely hardy, air-purifying plant that thrives on neglect.",
      care: "Low to bright light, water every 2-3 weeks.",
      image_url: "https://images.unsplash.com/photo-1593482892290-f54927ae1bb6?w=500&q=80"
    },
    {
      name: "Fiddle Leaf Fig",
      category: "Indoor",
      price: 1800,
      stock: 10,
      description: "Statement plant with large violin-shaped glossy leaves.",
      care: "Bright indirect light, keep soil consistently moist.",
      image_url: "https://images.unsplash.com/photo-1616690248363-89c9eb2d3ba7?w=500&q=80"
    },
    {
      name: "Areca Palm",
      category: "Indoor",
      price: 950,
      stock: 18,
      description: "Feathery fronds that bring a tropical resort feel indoors.",
      care: "Bright indirect light, keep soil lightly moist.",
      image_url: "https://images.unsplash.com/photo-1521334884684-d80222895322?w=500&q=80"
    },
    {
      name: "Peace Lily",
      category: "Flowering",
      price: 750,
      stock: 20,
      description: "Elegant white blooms and glossy leaves; great air purifier.",
      care: "Low to medium light, keep soil moist, avoid direct sun.",
      image_url: "https://images.unsplash.com/photo-1593691509543-c55fb32d8de5?w=500&q=80"
    },
    {
      name: "Aloe Vera",
      category: "Succulent",
      price: 400,
      stock: 30,
      description: "Medicinal succulent with soothing gel-filled leaves.",
      care: "Bright light, water deeply but infrequently.",
      image_url: "https://images.unsplash.com/photo-1509423350716-97f9360b4e09?w=500&q=80"
    },
    {
      name: "Echeveria",
      category: "Succulent",
      price: 350,
      stock: 35,
      description: "Rosette-shaped succulent, perfect for sunny windowsills.",
      care: "Full sun, water sparingly, well-draining soil.",
      image_url: "https://images.unsplash.com/photo-1459156212016-c812468e2115?w=500&q=80"
    },
    {
      name: "Jade Plant",
      category: "Succulent",
      price: 500,
      stock: 22,
      description: "Thick woody stems and plump leaves; a symbol of good luck.",
      care: "Bright light, water when soil is fully dry.",
      image_url: "https://images.unsplash.com/photo-1509937528035-ad76254b0356?w=500&q=80"
    },
    {
      name: "Money Plant (Pothos)",
      category: "Indoor",
      price: 300,
      stock: 40,
      description: "Trailing vine that's nearly impossible to kill; great for beginners.",
      care: "Low to bright indirect light, water when soil is dry.",
      image_url: "https://images.unsplash.com/photo-1616500163246-742dad1e9a3f?w=500&q=80"
    },
    {
      name: "Bird of Paradise",
      category: "Indoor",
      price: 2200,
      stock: 8,
      description: "Bold banana-like leaves for a lush, jungle statement.",
      care: "Bright light, regular watering, likes humidity.",
      image_url: "https://images.unsplash.com/photo-1597055181449-b9be4c67af53?w=500&q=80"
    },
    {
      name: "Lavender",
      category: "Flowering",
      price: 550,
      stock: 20,
      description: "Fragrant purple blooms, great for pots or garden borders.",
      care: "Full sun, well-draining soil, water moderately.",
      image_url: "https://images.unsplash.com/photo-1611909023032-2d6b3134ecba?w=500&q=80"
    },
    {
      name: "Rose Plant",
      category: "Flowering",
      price: 700,
      stock: 16,
      description: "Classic flowering shrub with fragrant, colorful blooms.",
      care: "Full sun, regular watering, prune after flowering.",
      image_url: "https://images.unsplash.com/photo-1496062031456-07b8f162a322?w=500&q=80"
    }
  ];

  const insertMany = db.transaction((rows) => {
    for (const row of rows) insert.run(row);
  });
  insertMany(plants);
  console.log(`Seeded ${plants.length} plants into the database.`);
}

module.exports = db;

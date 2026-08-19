const express = require("express");
const crypto = require("crypto");
const db = require("../db/database");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();
router.use(requireAuth);

// POST /api/orders  { plant_id, quantity, payment_method }
// Creates a pending order and returns it. This is the step that runs
// right after "Add to Cart / Buy Now" -> "Proceed to Payment".
router.post("/", (req, res) => {
  const { plant_id, quantity = 1, payment_method } = req.body;

  if (!plant_id || !payment_method) {
    return res.status(400).json({ error: "plant_id and payment_method are required." });
  }
  if (!["esewa", "bank"].includes(payment_method)) {
    return res.status(400).json({ error: "payment_method must be 'esewa' or 'bank'." });
  }

  const plant = db.prepare("SELECT * FROM plants WHERE id = ?").get(plant_id);
  if (!plant) return res.status(404).json({ error: "Plant not found." });

  const total_price = Math.round(plant.price * quantity * 100) / 100;
  const transaction_uuid = crypto.randomUUID();

  const info = db
    .prepare(
      `INSERT INTO orders (user_id, plant_id, quantity, total_price, payment_method, payment_status, transaction_uuid)
       VALUES (?, ?, ?, ?, ?, 'pending', ?)`
    )
    .run(req.user.id, plant_id, quantity, total_price, payment_method, transaction_uuid);

  const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(info.lastInsertRowid);
  res.status(201).json({ order, plant });
});

// GET /api/orders -> list current user's orders (most recent first)
router.get("/", (req, res) => {
  const rows = db
    .prepare(
      `SELECT o.*, p.name as plant_name, p.image_url
       FROM orders o
       JOIN plants p ON p.id = o.plant_id
       WHERE o.user_id = ?
       ORDER BY o.id DESC`
    )
    .all(req.user.id);
  res.json({ orders: rows });
});

// GET /api/orders/:id -> single order (must belong to user)
router.get("/:id", (req, res) => {
  const order = db
    .prepare("SELECT * FROM orders WHERE id = ? AND user_id = ?")
    .get(req.params.id, req.user.id);
  if (!order) return res.status(404).json({ error: "Order not found." });
  res.json({ order });
});

module.exports = router;

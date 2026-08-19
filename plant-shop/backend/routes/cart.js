const express = require("express");
const db = require("../db/database");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();
router.use(requireAuth);

// GET /api/cart -> current user's cart with plant details
router.get("/", (req, res) => {
  const rows = db
    .prepare(
      `SELECT c.id as cart_id, c.quantity, p.*
       FROM cart_items c
       JOIN plants p ON p.id = c.plant_id
       WHERE c.user_id = ?
       ORDER BY c.id DESC`
    )
    .all(req.user.id);
  res.json({ cart: rows });
});

// POST /api/cart  { plant_id, quantity } -> add or increment
router.post("/", (req, res) => {
  const { plant_id, quantity = 1 } = req.body;
  const plant = db.prepare("SELECT * FROM plants WHERE id = ?").get(plant_id);
  if (!plant) return res.status(404).json({ error: "Plant not found." });

  const existing = db
    .prepare("SELECT * FROM cart_items WHERE user_id = ? AND plant_id = ?")
    .get(req.user.id, plant_id);

  if (existing) {
    db.prepare("UPDATE cart_items SET quantity = quantity + ? WHERE id = ?").run(
      quantity,
      existing.id
    );
  } else {
    db.prepare("INSERT INTO cart_items (user_id, plant_id, quantity) VALUES (?, ?, ?)").run(
      req.user.id,
      plant_id,
      quantity
    );
  }

  res.status(201).json({ message: "Added to cart." });
});

// DELETE /api/cart/:cartId -> remove item
router.delete("/:cartId", (req, res) => {
  db.prepare("DELETE FROM cart_items WHERE id = ? AND user_id = ?").run(
    req.params.cartId,
    req.user.id
  );
  res.json({ message: "Removed from cart." });
});

module.exports = router;

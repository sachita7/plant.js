const express = require("express");
const db = require("../db/database");

const router = express.Router();

// GET /api/plants  -> list all plants (optional ?category=Indoor)
router.get("/", (req, res) => {
  const { category } = req.query;
  let rows;
  if (category && category !== "All") {
    rows = db.prepare("SELECT * FROM plants WHERE category = ? ORDER BY id").all(category);
  } else {
    rows = db.prepare("SELECT * FROM plants ORDER BY id").all();
  }
  res.json({ plants: rows });
});

// GET /api/plants/:id -> single plant
router.get("/:id", (req, res) => {
  const plant = db.prepare("SELECT * FROM plants WHERE id = ?").get(req.params.id);
  if (!plant) return res.status(404).json({ error: "Plant not found." });
  res.json({ plant });
});

module.exports = router;

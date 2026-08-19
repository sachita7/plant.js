const express = require("express");
const crypto = require("crypto");
const db = require("../db/database");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

// ---------------------------------------------------------------------
// eSewa ePay v2 integration
// Docs: https://developer.esewa.com.np/pages/Epay#epay-v2
// These are eSewa's PUBLIC test/sandbox credentials, safe to use for dev.
// Replace with your real merchant code + secret key in production (.env).
// ---------------------------------------------------------------------
const ESEWA_MERCHANT_CODE = process.env.ESEWA_MERCHANT_CODE || "EPAYTEST";
const ESEWA_SECRET_KEY = process.env.ESEWA_SECRET_KEY || "8gBm/:&EnhH.1/q(";
const ESEWA_PAYMENT_URL =
  process.env.ESEWA_PAYMENT_URL || "https://rc-epay.esewa.com.np/api/epay/main/v2/form";

const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5500";

function signEsewaMessage({ total_amount, transaction_uuid, product_code }) {
  const message = `total_amount=${total_amount},transaction_uuid=${transaction_uuid},product_code=${product_code}`;
  return crypto.createHmac("sha256", ESEWA_SECRET_KEY).update(message).digest("base64");
}

// POST /api/payment/esewa/initiate  { order_id }
// Builds the signed form fields the frontend must auto-POST to eSewa.
router.post("/esewa/initiate", requireAuth, (req, res) => {
  const { order_id } = req.body;
  const order = db
    .prepare("SELECT * FROM orders WHERE id = ? AND user_id = ?")
    .get(order_id, req.user.id);

  if (!order) return res.status(404).json({ error: "Order not found." });
  if (order.payment_method !== "esewa") {
    return res.status(400).json({ error: "This order is not set up for eSewa payment." });
  }

  const total_amount = order.total_price;
  const product_code = ESEWA_MERCHANT_CODE;
  const signature = signEsewaMessage({
    total_amount,
    transaction_uuid: order.transaction_uuid,
    product_code
  });

  const fields = {
    amount: order.total_price,
    tax_amount: 0,
    total_amount,
    transaction_uuid: order.transaction_uuid,
    product_code,
    product_service_charge: 0,
    product_delivery_charge: 0,
    success_url: `${FRONTEND_URL}/payment-success.html?order_id=${order.id}`,
    failure_url: `${FRONTEND_URL}/payment.html?order_id=${order.id}&status=failed`,
    signed_field_names: "total_amount,transaction_uuid,product_code",
    signature
  };

  res.json({ payment_url: ESEWA_PAYMENT_URL, fields });
});

// GET /api/payment/esewa/verify?data=BASE64  (eSewa redirects here after payment)
// eSewa sends a base64-encoded JSON payload in `data` on the success_url.
router.get("/esewa/verify", (req, res) => {
  try {
    const { data } = req.query;
    if (!data) return res.status(400).json({ error: "Missing payment data." });

    const decoded = JSON.parse(Buffer.from(data, "base64").toString("utf-8"));
    const { transaction_uuid, total_amount, status, signature } = decoded;

    const expectedSignature = signEsewaMessage({
      total_amount,
      transaction_uuid,
      product_code: ESEWA_MERCHANT_CODE
    });

    const order = db.prepare("SELECT * FROM orders WHERE transaction_uuid = ?").get(transaction_uuid);
    if (!order) return res.status(404).json({ error: "Order not found for this transaction." });

    if (signature !== expectedSignature) {
      db.prepare("UPDATE orders SET payment_status = 'failed' WHERE id = ?").run(order.id);
      return res.status(400).json({ error: "Signature verification failed. Payment rejected." });
    }

    const newStatus = status === "COMPLETE" ? "paid" : "failed";
    db.prepare("UPDATE orders SET payment_status = ? WHERE id = ?").run(newStatus, order.id);

    res.json({ message: `Payment ${newStatus}.`, order_id: order.id, status: newStatus });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not verify eSewa payment." });
  }
});

// ---------------------------------------------------------------------
// Bank transfer flow (manual verification style, common for small shops)
// ---------------------------------------------------------------------
const BANK_DETAILS = {
  bank_name: "Nepal Standard Bank Ltd.",
  account_name: "Ash & Platinum Plant Shop Pvt. Ltd.",
  account_number: "0123456789012",
  branch: "Itahari, Koshi Province"
};

// GET /api/payment/bank/details
router.get("/bank/details", requireAuth, (req, res) => {
  res.json({ bank: BANK_DETAILS });
});

// POST /api/payment/bank/confirm  { order_id, reference_number }
// Buyer submits their transfer reference number; order is marked
// "pending" -> stays pending for real admin verification, but we
// record the reference number so staff can check it against the bank statement.
router.post("/bank/confirm", requireAuth, (req, res) => {
  const { order_id, reference_number } = req.body;
  if (!reference_number) {
    return res.status(400).json({ error: "Please provide your bank transfer reference number." });
  }

  const order = db
    .prepare("SELECT * FROM orders WHERE id = ? AND user_id = ?")
    .get(order_id, req.user.id);
  if (!order) return res.status(404).json({ error: "Order not found." });

  db.prepare(
    "UPDATE orders SET payment_status = 'pending', transaction_uuid = ? WHERE id = ?"
  ).run(`BANK-${reference_number}`, order.id);

  res.json({
    message: "Thanks! We've recorded your transfer reference and will confirm your payment shortly.",
    order_id: order.id
  });
});

module.exports = router;

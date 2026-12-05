const express = require("express");
const rateLimit = require("express-rate-limit");
const Payment = require("../models/Payment");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

// Prices live on the server so a customer can't change the amount.
// If you change a price here, change it in App.jsx too.
const PLANS = {
  "Basic Scan": 99,
  Standard: 299,
  Advanced: 599,
  Premium: 999,
};

const submitLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: { message: "Too many submissions. Please try again later." },
});

const isString = (v) => typeof v === "string";

// SUBMIT PAYMENT DETAILS (logged-in customers)
router.post("/", requireAuth, submitLimiter, async (req, res) => {
  try {
    const { plan, name, email, phone, transactionId } = req.body;

    if (![plan, name, email, phone, transactionId].every(isString)) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const amount = PLANS[plan];
    if (!amount) {
      return res.status(400).json({ message: "Unknown plan" });
    }

    const cleanPhone = phone.replace(/[\s-]/g, "");
    if (!/^(\+91|91)?[6-9]\d{9}$/.test(cleanPhone)) {
      return res.status(400).json({ message: "Please enter a valid 10-digit phone number" });
    }

    const utr = transactionId.trim();
    if (!/^[A-Za-z0-9]{8,30}$/.test(utr)) {
      return res.status(400).json({ message: "Please enter a valid transaction ID / UTR number" });
    }

    if (!name.trim() || !email.trim()) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const payment = await Payment.create({
      user: req.user.id,
      plan,
      amount,
      name: name.trim().slice(0, 100),
      email: email.trim().toLowerCase().slice(0, 150),
      phone: cleanPhone,
      transactionId: utr,
    });

    res.status(201).json({
      message: "Payment details received. We'll verify it shortly.",
      paymentId: payment._id,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: "This transaction ID has already been submitted." });
    }
    console.error("Payment submit error:", error);
    res.status(500).json({ message: "Could not save your payment details" });
  }
});

// A customer's own payments
router.get("/mine", requireAuth, async (req, res) => {
  try {
    const payments = await Payment.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .select("plan amount status createdAt");
    res.json({ success: true, payments });
  } catch (error) {
    console.error("Fetch my payments error:", error);
    res.status(500).json({ message: "Failed to load payments" });
  }
});

module.exports = router;

const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const rateLimit = require("express-rate-limit");
const User = require("../models/User");
const Payment = require("../models/Payment");
const { requireAuth, requireAdmin } = require("../middleware/auth");

const router = express.Router();

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  skipSuccessfulRequests: true,
  message: { message: "Too many attempts. Try again in 15 minutes." },
});

// ADMIN LOGIN
router.post("/login", adminLoginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const admin = await User.findOne({ email: email.trim().toLowerCase(), role: "admin" });
    const ok = admin && (await bcrypt.compare(password, admin.password));

    if (!ok) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    await User.updateOne(
      { _id: admin._id },
      { $set: { lastLoginAt: new Date() }, $inc: { loginCount: 1 } }
    );

    const token = jwt.sign(
      { id: admin._id, role: admin.role },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    res.json({
      message: "Admin login successful!",
      token,
      user: { id: admin._id, name: admin.name, email: admin.email, role: admin.role },
    });
  } catch (error) {
    console.error("Admin login error:", error);
    res.status(500).json({ message: "Admin login failed" });
  }
});

// Everything below needs a valid admin token
router.use(requireAuth, requireAdmin);

// DASHBOARD NUMBERS
router.get("/stats", async (req, res) => {
  try {
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [totalCustomers, newCustomers, pending, verified, rejected, revenueAgg, recent] =
      await Promise.all([
        User.countDocuments({ role: "user" }),
        User.countDocuments({ role: "user", createdAt: { $gte: weekAgo } }),
        Payment.countDocuments({ status: "pending" }),
        Payment.countDocuments({ status: "verified" }),
        Payment.countDocuments({ status: "rejected" }),
        Payment.aggregate([
          { $match: { status: "verified" } },
          { $group: { _id: null, total: { $sum: "$amount" } } },
        ]),
        Payment.find().sort({ createdAt: -1 }).limit(5).lean(),
      ]);

    res.json({
      success: true,
      stats: {
        totalCustomers,
        newCustomers,
        pending,
        verified,
        rejected,
        revenue: revenueAgg[0]?.total || 0,
      },
      recentPayments: recent,
    });
  } catch (error) {
    console.error("Stats error:", error);
    res.status(500).json({ success: false, message: "Failed to load stats" });
  }
});

// ALL CUSTOMERS, with login info and payment totals
router.get("/customers", async (req, res) => {
  try {
    const [users, paymentStats] = await Promise.all([
      User.find({ role: "user" }).select("-password").sort({ createdAt: -1 }).lean(),
      Payment.aggregate([
        { $sort: { createdAt: -1 } },
        {
          $group: {
            _id: "$user",
            payments: { $sum: 1 },
            paid: { $sum: { $cond: [{ $eq: ["$status", "verified"] }, "$amount", 0] } },
            phone: { $first: "$phone" },
            lastPlan: { $first: "$plan" },
            lastPaymentAt: { $first: "$createdAt" },
          },
        },
      ]),
    ]);

    const byUser = new Map(paymentStats.map((p) => [String(p._id), p]));

    const customers = users.map((u) => {
      const p = byUser.get(String(u._id));
      return {
        ...u,
        phone: p?.phone || "",
        paymentsCount: p?.payments || 0,
        totalPaid: p?.paid || 0,
        lastPlan: p?.lastPlan || "",
        lastPaymentAt: p?.lastPaymentAt || null,
      };
    });

    res.json({ success: true, customers });
  } catch (error) {
    console.error("Fetch customers error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch customers" });
  }
});

// ALL PAYMENTS (optional ?status=pending|verified|rejected)
router.get("/payments", async (req, res) => {
  try {
    const filter = {};
    if (["pending", "verified", "rejected"].includes(req.query.status)) {
      filter.status = req.query.status;
    }

    const payments = await Payment.find(filter)
      .sort({ createdAt: -1 })
      .limit(500)
      .populate("user", "name email lastLoginAt")
      .lean();

    res.json({ success: true, payments });
  } catch (error) {
    console.error("Fetch payments error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch payments" });
  }
});

// VERIFY / REJECT A PAYMENT
router.patch("/payments/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { status, note } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid payment id" });
    }
    if (!["pending", "verified", "rejected"].includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const payment = await Payment.findByIdAndUpdate(
      id,
      {
        status,
        adminNote: typeof note === "string" ? note.slice(0, 300) : "",
        verifiedAt: status === "verified" ? new Date() : null,
        verifiedBy: status === "verified" ? req.user.id : null,
      },
      { new: true }
    ).lean();

    if (!payment) {
      return res.status(404).json({ message: "Payment not found" });
    }

    res.json({ success: true, payment });
  } catch (error) {
    console.error("Update payment error:", error);
    res.status(500).json({ message: "Failed to update payment" });
  }
});

module.exports = router;

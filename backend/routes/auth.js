const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const rateLimit = require("express-rate-limit");
const User = require("../models/User");

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  message: { message: "Too many attempts. Try again in 15 minutes." },
});

const isString = (v) => typeof v === "string";
const normalizeEmail = (e) => e.trim().toLowerCase();

// SIGNUP
router.post("/signup", loginLimiter, async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (![name, email, password].every(isString) || !name.trim() || !email.trim() || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters" });
    }

    const cleanEmail = normalizeEmail(email);

    if (await User.findOne({ email: cleanEmail })) {
      return res.status(400).json({ message: "Email already registered. Please login." });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = await User.create({
      name: name.trim(),
      email: cleanEmail,
      password: hashedPassword,
      lastLoginAt: new Date(),
      loginCount: 1,
    });

    const token = jwt.sign(
      { id: newUser._id, role: newUser.role },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.status(201).json({
      message: "Account created successfully!",
      token,
      user: { id: newUser._id, name: newUser.name, email: newUser.email, role: newUser.role },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: "Email already registered. Please login." });
    }
    console.error("Signup error:", error);
    res.status(500).json({ message: "Signup failed" });
  }
});

// LOGIN
router.post("/login", loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!isString(email) || !isString(password)) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const user = await User.findOne({ email: normalizeEmail(email) });
    const ok = user && (await bcrypt.compare(password, user.password));

    if (!ok) {
      return res.status(400).json({ message: "Invalid email or password" });
    }

    await User.updateOne(
      { _id: user._id },
      { $set: { lastLoginAt: new Date() }, $inc: { loginCount: 1 } }
    );

    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: user.role === "admin" ? "1d" : "7d" }
    );

    res.json({
      message: "Login successful!",
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ message: "Login failed" });
  }
});

module.exports = router;

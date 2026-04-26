const express = require("express");
const rateLimit = require("express-rate-limit");
const router = express.Router();
const { register, login, logout, refresh } = require("../controllers/auth.controller");

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 80,
  standardHeaders: true,
  legacyHeaders: false,
});

const refreshLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
});

// POST /api/auth/register
router.post("/register", authLimiter, register);

// POST /api/auth/login
router.post("/login", authLimiter, login);

// POST /api/auth/refresh — cookie `refreshToken` (opaque)
router.post("/refresh", refreshLimiter, refresh);

// POST /api/auth/logout
router.post("/logout", logout);

module.exports = router;

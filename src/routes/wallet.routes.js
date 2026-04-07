const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/auth.middleware");
const {
  getWalletBalance,
  rechargeWallet,
} = require("../controllers/wallet.controller");

// GET /api/wallet/balance
router.get("/balance", authMiddleware, getWalletBalance);

// POST /api/wallet/recharge
router.post("/recharge", authMiddleware, rechargeWallet);

module.exports = router;

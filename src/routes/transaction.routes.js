const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/auth.middleware");
const {
  getMyTransactions,
  getTransactionById,
} = require("../controllers/transaction.controller");

// GET /api/transactions
router.get("/", authMiddleware, getMyTransactions);

// GET /api/transactions/:id
router.get("/:id", authMiddleware, getTransactionById);

module.exports = router;

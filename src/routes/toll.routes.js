const express = require("express");
const rateLimit = require("express-rate-limit");
const router = express.Router();
const authMiddleware = require("../middleware/auth.middleware");
const roleMiddleware = require("../middleware/role.middleware");
const {
  getAllPlazas,
  chargeTollHandler,
} = require("../controllers/toll.controller");

const tollChargeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
});

// GET /api/plazas — any authenticated user can view plazas
router.get("/plazas", authMiddleware, getAllPlazas);

// POST /api/toll/charge — only OPERATOR or ADMIN
router.post(
  "/toll/charge",
  authMiddleware,
  roleMiddleware(["OPERATOR", "ADMIN"]),
  tollChargeLimiter,
  chargeTollHandler
);

module.exports = router;

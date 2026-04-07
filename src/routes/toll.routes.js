const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/auth.middleware");
const roleMiddleware = require("../middleware/role.middleware");
const {
  getAllPlazas,
  chargeTollHandler,
} = require("../controllers/toll.controller");

// GET /api/plazas — any authenticated user can view plazas
router.get("/plazas", authMiddleware, getAllPlazas);

// POST /api/toll/charge — only OPERATOR or ADMIN
router.post(
  "/toll/charge",
  authMiddleware,
  roleMiddleware(["OPERATOR", "ADMIN"]),
  chargeTollHandler
);

module.exports = router;

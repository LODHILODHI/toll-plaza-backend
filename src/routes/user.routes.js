const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/auth.middleware");
const {
  getMe,
  registerVehicle,
  getMyTag,
  getMyTagQR,
} = require("../controllers/user.controller");

// GET /api/user/me
router.get("/me", authMiddleware, getMe);

// POST /api/vehicle/register
router.post("/vehicle/register", authMiddleware, registerVehicle);

// GET /api/tag/me
router.get("/tag/me", authMiddleware, getMyTag);

// GET /api/tag/qr
router.get("/tag/qr", authMiddleware, getMyTagQR);

module.exports = router;

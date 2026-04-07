const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/auth.middleware");
const roleMiddleware = require("../middleware/role.middleware");
const {
  createPlaza,
  updatePlaza,
  getAllTransactions,
  getAllUsers,
} = require("../controllers/admin.controller");

// All admin routes require ADMIN role
router.use(authMiddleware, roleMiddleware(["ADMIN"]));

// GET /api/admin/users
router.get("/users", getAllUsers);

// POST /api/admin/plazas
router.post("/plazas", createPlaza);

// PUT /api/admin/plazas/:id
router.put("/plazas/:id", updatePlaza);

// GET /api/admin/transactions
router.get("/transactions", getAllTransactions);

module.exports = router;

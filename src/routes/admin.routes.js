const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/auth.middleware");
const roleMiddleware = require("../middleware/role.middleware");
const {
  listPlazasAdmin,
  createPlaza,
  updatePlaza,
  getAllTransactions,
  getAllUsers,
  updateUserRole,
} = require("../controllers/admin.controller");
const {
  statsSummary,
  systemHealth,
  exportTransactionsCsv,
  exportAuditCsv,
  listBlocklist,
  addBlocklist,
  updateBlocklist,
  setOperatorPlazas,
  reconcileSample,
  updateAccountStatus,
  operatorsPerformanceReport,
} = require("../controllers/admin.expert.controller");

// All admin routes require ADMIN role
router.use(authMiddleware, roleMiddleware(["ADMIN"]));

router.get("/stats/summary", statsSummary);
router.get("/system/health", systemHealth);
router.get("/export/transactions", exportTransactionsCsv);
router.get("/export/audit", exportAuditCsv);
router.get("/reconcile", reconcileSample);

router.get("/blocklist", listBlocklist);
router.post("/blocklist", addBlocklist);
router.patch("/blocklist/:id", updateBlocklist);

router.get("/operators/performance", operatorsPerformanceReport);
router.put("/operators/:operatorId/plazas", setOperatorPlazas);

router.get("/users", getAllUsers);
router.patch("/users/:id/role", updateUserRole);
router.patch("/users/:id/account-status", updateAccountStatus);

router.get("/plazas", listPlazasAdmin);
router.post("/plazas", createPlaza);
router.put("/plazas/:id", updatePlaza);

router.get("/transactions", getAllTransactions);

module.exports = router;

const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/auth.middleware");
const roleMiddleware = require("../middleware/role.middleware");
const {
  startShift,
  endShift,
  currentShift,
  shiftSummary,
  myOperatorStats,
} = require("../controllers/operator.controller");

router.use(authMiddleware, roleMiddleware(["OPERATOR", "ADMIN"]));

router.post("/shifts/start", startShift);
router.post("/shifts/end", endShift);
router.get("/shifts/current", currentShift);
router.get("/stats/summary", myOperatorStats);
router.get("/shifts/:id/summary", shiftSummary);

module.exports = router;

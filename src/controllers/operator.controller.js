const { PrismaClient } = require("@prisma/client");
const { writeAudit } = require("../utils/auditLog");
const {
  parseRange,
  tollTxsInRangeForOperators,
  aggregateOperatorRollup,
  shiftsOverlappingRange,
  enrichShiftsWithScanStats,
} = require("../services/operatorAnalytics.service");

const prisma = new PrismaClient();

async function getOpenShift(operatorId) {
  return prisma.operatorShift.findFirst({
    where: { operatorId, status: "OPEN" },
    include: { plaza: true },
  });
}

// POST /api/operator/shifts/start
const startShift = async (req, res) => {
  try {
    const { plazaId } = req.body || {};
    const existing = await getOpenShift(req.user.id);
    if (existing) {
      return res
        .status(409)
        .json({ error: "Already have an open shift; end it first", shift: existing });
    }
    if (plazaId) {
      const p = await prisma.plaza.findUnique({ where: { id: plazaId } });
      if (!p) return res.status(404).json({ error: "Plaza not found" });
      if (req.user.role === "OPERATOR") {
        const links = await prisma.operatorPlaza.findMany({
          where: { operatorId: req.user.id },
        });
        if (links.length > 0 && !links.some((l) => l.plazaId === plazaId)) {
          return res.status(403).json({ error: "Plaza not assigned to this operator" });
        }
      }
    }
    const shift = await prisma.operatorShift.create({
      data: {
        operatorId: req.user.id,
        plazaId: plazaId || null,
        status: "OPEN",
      },
      include: { plaza: true },
    });
    await writeAudit({
      actorId: req.user.id,
      action: "SHIFT_START",
      resource: `shift:${shift.id}`,
      details: { plazaId: shift.plazaId },
      req,
    });
    res.status(201).json({ message: "Shift started", shift });
  } catch (e) {
    console.error("startShift", e);
    res.status(500).json({ error: "Internal server error" });
  }
};

// POST /api/operator/shifts/end
const endShift = async (req, res) => {
  try {
    const open = await getOpenShift(req.user.id);
    if (!open) {
      return res.status(404).json({ error: "No open shift" });
    }
    const shift = await prisma.operatorShift.update({
      where: { id: open.id },
      data: { status: "CLOSED", endedAt: new Date() },
      include: { plaza: true },
    });
    await writeAudit({
      actorId: req.user.id,
      action: "SHIFT_END",
      resource: `shift:${shift.id}`,
      details: {},
      req,
    });
    res.json({ message: "Shift closed", shift });
  } catch (e) {
    console.error("endShift", e);
    res.status(500).json({ error: "Internal server error" });
  }
};

// GET /api/operator/shifts/current
const currentShift = async (req, res) => {
  try {
    const shift = await getOpenShift(req.user.id);
    if (!shift) return res.json({ shift: null });
    res.json({ shift });
  } catch (e) {
    console.error("currentShift", e);
    res.status(500).json({ error: "Internal server error" });
  }
};

// GET /api/operator/stats/summary?from=&to=
const myOperatorStats = async (req, res) => {
  try {
    if (req.user.role !== "OPERATOR") {
      return res.status(403).json({ error: "Only operators can view this dashboard" });
    }
    const { from, to } = parseRange(req.query);
    const id = req.user.id;
    const txs = await tollTxsInRangeForOperators([id], from, to);
    const rollup = aggregateOperatorRollup(txs);
    const agg = rollup.get(id) || { scanCount: 0, totalRevenue: 0 };
    const shifts = await shiftsOverlappingRange([id], from, to);
    const shiftRows = await enrichShiftsWithScanStats(shifts, from, to);
    res.json({
      range: { from, to },
      summary: {
        scanCount: agg.scanCount,
        totalRevenue: agg.totalRevenue,
      },
      shifts: shiftRows,
    });
  } catch (e) {
    console.error("myOperatorStats", e);
    res.status(500).json({ error: "Internal server error" });
  }
};

// GET /api/operator/shifts/:id/summary
const shiftSummary = async (req, res) => {
  try {
    const { id } = req.params;
    const shift = await prisma.operatorShift.findUnique({ where: { id } });
    if (!shift) return res.status(404).json({ error: "Shift not found" });
    if (shift.operatorId !== req.user.id && req.user.role !== "ADMIN") {
      return res.status(403).json({ error: "Forbidden" });
    }
    const txs = await prisma.transactionMirror.findMany({
      where: {
        shiftId: id,
        plazaId: { not: "RECHARGE" },
      },
    });
    const totalAmount = txs.reduce((s, t) => s + t.amount, 0);
    res.json({
      shiftId: id,
      status: shift.status,
      startedAt: shift.startedAt,
      endedAt: shift.endedAt,
      chargeCount: txs.length,
      totalAmount,
      transactions: txs,
    });
  } catch (e) {
    console.error("shiftSummary", e);
    res.status(500).json({ error: "Internal server error" });
  }
};

module.exports = {
  startShift,
  endShift,
  currentShift,
  shiftSummary,
  getOpenShift,
  myOperatorStats,
};

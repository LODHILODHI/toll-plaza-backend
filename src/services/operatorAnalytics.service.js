const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

function parseRange(query) {
  const from = query.from ? new Date(query.from) : new Date(0);
  const to = query.to ? new Date(query.to) : new Date();
  return { from, to };
}

async function tollTxsInRangeForOperators(operatorIds, from, to) {
  if (!operatorIds.length) return [];
  return prisma.transactionMirror.findMany({
    where: {
      createdAt: { gte: from, lte: to },
      plazaId: { not: "RECHARGE" },
      shiftId: { not: null },
      shift: { operatorId: { in: operatorIds } },
    },
    include: { shift: { select: { operatorId: true } } },
  });
}

function aggregateOperatorRollup(txs) {
  const byOp = new Map();
  for (const t of txs) {
    const oid = t.shift?.operatorId;
    if (!oid) continue;
    if (!byOp.has(oid)) byOp.set(oid, { scanCount: 0, totalRevenue: 0 });
    const a = byOp.get(oid);
    a.scanCount += 1;
    a.totalRevenue += t.amount;
  }
  return byOp;
}

/** Shifts overlapping [from, to] for these operators. */
async function shiftsOverlappingRange(operatorIds, from, to) {
  if (!operatorIds.length) return [];
  return prisma.operatorShift.findMany({
    where: {
      operatorId: { in: operatorIds },
      startedAt: { lte: to },
      OR: [{ endedAt: null }, { endedAt: { gte: from } }],
    },
    orderBy: { startedAt: "desc" },
    take: 300,
    include: { plaza: { select: { plazaName: true } } },
  });
}

async function lifetimeTotalsByShiftId(shiftIds) {
  if (!shiftIds.length) return new Map();
  const rows = await prisma.transactionMirror.groupBy({
    by: ["shiftId"],
    where: {
      shiftId: { in: shiftIds },
      plazaId: { not: "RECHARGE" },
    },
    _count: { id: true },
    _sum: { amount: true },
  });
  const m = new Map();
  for (const r of rows) {
    if (!r.shiftId) continue;
    m.set(r.shiftId, {
      scansTotal: r._count.id,
      revenueTotal: r._sum.amount || 0,
    });
  }
  return m;
}

async function inRangeTotalsByShiftId(shiftIds, from, to) {
  if (!shiftIds.length) return new Map();
  const txs = await prisma.transactionMirror.findMany({
    where: {
      shiftId: { in: shiftIds },
      plazaId: { not: "RECHARGE" },
      createdAt: { gte: from, lte: to },
    },
    select: { shiftId: true, amount: true },
  });
  const m = new Map();
  for (const t of txs) {
    if (!t.shiftId) continue;
    if (!m.has(t.shiftId)) m.set(t.shiftId, { scansInRange: 0, revenueInRange: 0 });
    const x = m.get(t.shiftId);
    x.scansInRange += 1;
    x.revenueInRange += t.amount;
  }
  return m;
}

async function enrichShiftsWithScanStats(shifts, from, to) {
  const shiftIds = shifts.map((s) => s.id);
  const [lifetimeMap, inRangeMap] = await Promise.all([
    lifetimeTotalsByShiftId(shiftIds),
    inRangeTotalsByShiftId(shiftIds, from, to),
  ]);

  return shifts.map((s) => {
    const life = lifetimeMap.get(s.id) || { scansTotal: 0, revenueTotal: 0 };
    const ir = inRangeMap.get(s.id) || { scansInRange: 0, revenueInRange: 0 };
    return {
      shiftId: s.id,
      operatorId: s.operatorId,
      status: s.status,
      startedAt: s.startedAt,
      endedAt: s.endedAt,
      plazaId: s.plazaId,
      plazaName: s.plaza?.plazaName ?? null,
      scansTotal: life.scansTotal,
      revenueTotal: life.revenueTotal,
      scansInRange: ir.scansInRange,
      revenueInRange: ir.revenueInRange,
    };
  });
}

module.exports = {
  prisma,
  parseRange,
  tollTxsInRangeForOperators,
  aggregateOperatorRollup,
  shiftsOverlappingRange,
  enrichShiftsWithScanStats,
};

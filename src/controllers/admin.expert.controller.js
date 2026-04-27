const { PrismaClient } = require("@prisma/client");
const { getRpcHealth, getBalance } = require("../services/blockchain.service");
const { writeAudit } = require("../utils/auditLog");
const {
  parseRange,
  tollTxsInRangeForOperators,
  aggregateOperatorRollup,
  shiftsOverlappingRange,
  enrichShiftsWithScanStats,
} = require("../services/operatorAnalytics.service");

const prisma = new PrismaClient();

function csvEscape(v) {
  if (v === null || v === undefined) return "";
  const s = String(v);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

// GET /api/admin/stats/summary?from=&to=  (ISO dates optional)
const statsSummary = async (req, res) => {
  try {
    const from = req.query.from ? new Date(req.query.from) : new Date(0);
    const to = req.query.to ? new Date(req.query.to) : new Date();

    const tollWhere = {
      createdAt: { gte: from, lte: to },
      plazaId: { not: "RECHARGE" },
    };
    const rechargeWhere = {
      createdAt: { gte: from, lte: to },
      plazaId: "RECHARGE",
    };

    const [tollAgg, tollCount, rechargeAgg, byPlaza] = await Promise.all([
      prisma.transactionMirror.aggregate({
        where: tollWhere,
        _sum: { amount: true },
      }),
      prisma.transactionMirror.count({ where: tollWhere }),
      prisma.transactionMirror.aggregate({
        where: rechargeWhere,
        _sum: { amount: true },
      }),
      prisma.transactionMirror.groupBy({
        by: ["plazaId"],
        where: tollWhere,
        _sum: { amount: true },
        _count: { id: true },
      }),
    ]);

    const plazaNames = await prisma.plaza.findMany({
      select: { id: true, plazaName: true },
    });
    const nameById = Object.fromEntries(plazaNames.map((p) => [p.id, p.plazaName]));

    const byPlazaEnriched = byPlaza.map((row) => ({
      plazaId: row.plazaId,
      plazaName: nameById[row.plazaId] || row.plazaId,
      totalAmount: row._sum.amount || 0,
      count: row._count.id,
    }));

    res.json({
      range: { from, to },
      tollTransactions: tollCount,
      tollRevenue: tollAgg._sum.amount || 0,
      rechargeTotal: rechargeAgg._sum.amount || 0,
      byPlaza: byPlazaEnriched,
    });
  } catch (e) {
    console.error("statsSummary", e);
    res.status(500).json({ error: "Internal server error" });
  }
};

// GET /api/admin/system/health
const systemHealth = async (req, res) => {
  try {
    const rpc = await getRpcHealth();
    let databaseOk = false;
    try {
      await prisma.$queryRaw`SELECT 1`;
      databaseOk = true;
    } catch {
      databaseOk = false;
    }
    res.json({
      database: { ok: databaseOk },
      blockchain: rpc,
    });
  } catch (e) {
    console.error("systemHealth", e);
    res.status(500).json({ error: "Internal server error" });
  }
};

// GET /api/admin/export/transactions.csv
const exportTransactionsCsv = async (req, res) => {
  try {
    const rows = await prisma.transactionMirror.findMany({
      orderBy: { createdAt: "desc" },
      take: 5000,
      include: {
        user: { select: { fullName: true, cnic: true } },
      },
    });
    const header =
      "id,createdAt,userName,cnic,tagId,plazaId,amount,status,txHash,shiftId,idempotencyKey\n";
    const body = rows
      .map((r) =>
        [
          r.id,
          r.createdAt.toISOString(),
          r.user?.fullName,
          r.user?.cnic,
          r.tagId,
          r.plazaId,
          r.amount,
          r.status,
          r.txHash,
          r.shiftId || "",
          r.idempotencyKey || "",
        ]
          .map(csvEscape)
          .join(",")
      )
      .join("\n");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="transactions.csv"'
    );
    res.send(header + body);
    await writeAudit({
      actorId: req.user.id,
      action: "EXPORT_TRANSACTIONS",
      resource: "csv",
      details: { count: rows.length },
      req,
    });
  } catch (e) {
    console.error("exportTransactionsCsv", e);
    res.status(500).json({ error: "Internal server error" });
  }
};

// GET /api/admin/export/audit.csv
const exportAuditCsv = async (req, res) => {
  try {
    const rows = await prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 5000,
      include: { actor: { select: { cnic: true, fullName: true } } },
    });
    const header =
      "id,createdAt,actorCnic,actorName,action,resource,ip,details\n";
    const body = rows
      .map((r) =>
        [
          r.id,
          r.createdAt.toISOString(),
          r.actor?.cnic || "",
          r.actor?.fullName || "",
          r.action,
          r.resource,
          r.ip || "",
          r.details ? JSON.stringify(r.details) : "",
        ]
          .map(csvEscape)
          .join(",")
      )
      .join("\n");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="audit.csv"');
    res.send(header + body);
  } catch (e) {
    console.error("exportAuditCsv", e);
    res.status(500).json({ error: "Internal server error" });
  }
};

// GET /api/admin/blocklist
const listBlocklist = async (req, res) => {
  try {
    const items = await prisma.blocklistEntry.findMany({
      where: { active: true },
      orderBy: { createdAt: "desc" },
    });
    res.json({ items });
  } catch (e) {
    console.error("listBlocklist", e);
    res.status(500).json({ error: "Internal server error" });
  }
};

// POST /api/admin/blocklist
const addBlocklist = async (req, res) => {
  try {
    const { kind, value, reason } = req.body;
    if (!["TAG", "CNIC"].includes(kind) || !value) {
      return res.status(400).json({ error: "kind (TAG|CNIC) and value required" });
    }
    const entry = await prisma.blocklistEntry.create({
      data: {
        kind,
        value: String(value).trim(),
        reason: reason || null,
        createdById: req.user.id,
      },
    });
    await writeAudit({
      actorId: req.user.id,
      action: "BLOCKLIST_ADD",
      resource: `blocklist:${entry.id}`,
      details: { kind, value: entry.value },
      req,
    });
    res.status(201).json({ item: entry });
  } catch (e) {
    console.error("addBlocklist", e);
    res.status(500).json({ error: "Internal server error" });
  }
};

// PATCH /api/admin/blocklist/:id  { active: true|false }
const updateBlocklist = async (req, res) => {
  try {
    const { id } = req.params;
    const { active } = req.body;
    if (typeof active !== "boolean") {
      return res.status(400).json({ error: "active (boolean) required" });
    }
    const entry = await prisma.blocklistEntry.update({
      where: { id },
      data: { active },
    });
    await writeAudit({
      actorId: req.user.id,
      action: "BLOCKLIST_UPDATE",
      resource: `blocklist:${id}`,
      details: { active: entry.active },
      req,
    });
    res.json({ item: entry });
  } catch (e) {
    if (e.code === "P2025")
      return res.status(404).json({ error: "Entry not found" });
    console.error("updateBlocklist", e);
    res.status(500).json({ error: "Internal server error" });
  }
};

// PUT /api/admin/operators/:operatorId/plazas  { plazaIds: string[] }
const setOperatorPlazas = async (req, res) => {
  try {
    const { operatorId } = req.params;
    const { plazaIds } = req.body;
    if (!Array.isArray(plazaIds)) {
      return res.status(400).json({ error: "plazaIds array required" });
    }
    const op = await prisma.user.findUnique({ where: { id: operatorId } });
    if (!op || op.role !== "OPERATOR") {
      return res.status(400).json({ error: "Target must be an OPERATOR user" });
    }
    await prisma.operatorPlaza.deleteMany({ where: { operatorId } });
    if (plazaIds.length > 0) {
      const valid = await prisma.plaza.findMany({
        where: { id: { in: plazaIds } },
        select: { id: true },
      });
      const ids = valid.map((p) => p.id);
      await prisma.operatorPlaza.createMany({
        data: ids.map((plazaId) => ({ operatorId, plazaId })),
      });
    }
    const links = await prisma.operatorPlaza.findMany({
      where: { operatorId },
      include: { plaza: true },
    });
    await writeAudit({
      actorId: req.user.id,
      action: "OPERATOR_PLAZAS_SET",
      resource: `user:${operatorId}`,
      details: { plazaIds },
      req,
    });
    res.json({ operatorId, plazas: links });
  } catch (e) {
    console.error("setOperatorPlazas", e);
    res.status(500).json({ error: "Internal server error" });
  }
};

// GET /api/admin/reconcile  (sample: first 40 users with wallet)
const reconcileSample = async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      where: { walletAddress: { not: null } },
      take: 40,
      select: { id: true, cnic: true, walletAddress: true },
    });
    const rows = [];
    for (const u of users) {
      let onChain = null;
      try {
        onChain = await getBalance(u.walletAddress);
      } catch (e) {
        rows.push({
          userId: u.id,
          cnic: u.cnic,
          error: e.message || "balance_failed",
        });
        continue;
      }
      const mirrorToll = await prisma.transactionMirror.aggregate({
        where: {
          userId: u.id,
          status: "SUCCESS",
          plazaId: { not: "RECHARGE" },
        },
        _sum: { amount: true },
      });
      const mirrorRecharge = await prisma.transactionMirror.aggregate({
        where: {
          userId: u.id,
          status: "SUCCESS",
          plazaId: "RECHARGE",
        },
        _sum: { amount: true },
      });
      const spent = mirrorToll._sum.amount || 0;
      const topped = mirrorRecharge._sum.amount || 0;
      const implied = topped - spent;
      const drift = onChain - implied;
      rows.push({
        userId: u.id,
        cnic: u.cnic,
        onChainBalance: onChain,
        mirrorRechargeSum: topped,
        mirrorTollSum: spent,
        impliedBalance: implied,
        drift,
      });
    }
    res.json({ note: "Prototype: mirror vs on-chain heuristic (toll=recharge−toll sums)", rows });
  } catch (e) {
    console.error("reconcileSample", e);
    res.status(500).json({ error: "Internal server error" });
  }
};

// GET /api/admin/operators/performance?from=&to=&operatorId=
// Per-operator toll scans (linked via shift), revenue in range, and shifts overlapping range with scan totals.
const operatorsPerformanceReport = async (req, res) => {
  try {
    const { from, to } = parseRange(req.query);
    const operatorId = req.query.operatorId || null;

    const operators = await prisma.user.findMany({
      where: { role: "OPERATOR", ...(operatorId ? { id: operatorId } : {}) },
      select: { id: true, fullName: true, cnic: true, mobile: true },
      orderBy: { fullName: "asc" },
    });
    const ids = operators.map((o) => o.id);
    if (!ids.length) {
      return res.json({ range: { from, to }, operators: [] });
    }

    const txs = await tollTxsInRangeForOperators(ids, from, to);
    const rollup = aggregateOperatorRollup(txs);
    const shifts = await shiftsOverlappingRange(ids, from, to);
    const shiftRows = await enrichShiftsWithScanStats(shifts, from, to);
    const shiftsByOp = new Map(ids.map((i) => [i, []]));
    for (const row of shiftRows) {
      shiftsByOp.get(row.operatorId).push(row);
    }

    const operatorsEnriched = operators.map((o) => ({
      ...o,
      scanCount: rollup.get(o.id)?.scanCount ?? 0,
      totalRevenue: rollup.get(o.id)?.totalRevenue ?? 0,
      shifts: shiftsByOp.get(o.id) || [],
    }));

    res.json({ range: { from, to }, operators: operatorsEnriched });
  } catch (e) {
    console.error("operatorsPerformanceReport", e);
    res.status(500).json({ error: "Internal server error" });
  }
};

// PATCH /api/admin/users/:id/account-status  { accountStatus: ACTIVE|SUSPENDED }
const updateAccountStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { accountStatus } = req.body;
    if (!["ACTIVE", "SUSPENDED"].includes(accountStatus)) {
      return res.status(400).json({ error: "Invalid accountStatus" });
    }
    if (id === req.user.id) {
      return res.status(400).json({ error: "Cannot change your own status" });
    }
    const updated = await prisma.user.update({
      where: { id },
      data: { accountStatus },
      select: {
        id: true,
        fullName: true,
        cnic: true,
        role: true,
        accountStatus: true,
      },
    });
    await writeAudit({
      actorId: req.user.id,
      action: "USER_ACCOUNT_STATUS",
      resource: `user:${id}`,
      details: { accountStatus },
      req,
    });
    res.json({ user: updated });
  } catch (e) {
    if (e.code === "P2025")
      return res.status(404).json({ error: "User not found" });
    console.error("updateAccountStatus", e);
    res.status(500).json({ error: "Internal server error" });
  }
};

module.exports = {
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
};

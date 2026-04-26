const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();
const { chargeToll } = require("../services/blockchain.service");
const { mapBlockchainError } = require("../utils/blockchainErrors");
const { getOpenShift } = require("./operator.controller");
const { writeAudit } = require("../utils/auditLog");

// GET /api/plazas
const getAllPlazas = async (req, res) => {
  try {
    let plazas = await prisma.plaza.findMany({
      where: { status: "active" },
      orderBy: { plazaName: "asc" },
    });

    if (
      req.user &&
      req.user.role === "OPERATOR" &&
      req.user.operatorPlazas?.length > 0
    ) {
      const allow = new Set(req.user.operatorPlazas.map((o) => o.plazaId));
      plazas = plazas.filter((p) => allow.has(p.id));
    }

    res.json({ plazas });
  } catch (error) {
    console.error("GetAllPlazas error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// POST /api/toll/charge
const chargeTollHandler = async (req, res) => {
  try {
    const { tagId, plazaId, amount, shiftId: bodyShiftId } = req.body;
    const idempotencyKey =
      req.headers["idempotency-key"] || req.body.idempotencyKey || null;

    if (!tagId || !plazaId || !amount) {
      return res
        .status(400)
        .json({ error: "tagId, plazaId and amount are required" });
    }

    if (idempotencyKey) {
      const dup = await prisma.transactionMirror.findUnique({
        where: { idempotencyKey },
      });
      if (dup) {
        const plaza = await prisma.plaza.findUnique({
          where: { id: dup.plazaId },
        });
        return res.status(200).json({
          message: "Already processed (idempotent)",
          duplicate: true,
          txHash: dup.txHash,
          tagId: dup.tagId,
          plazaId: dup.plazaId,
          plazaName: plaza?.plazaName ?? dup.plazaId,
          amount: dup.amount,
        });
      }
    }

    const tagBlock = await prisma.blocklistEntry.findFirst({
      where: { kind: "TAG", value: tagId, active: true },
    });
    if (tagBlock) {
      return res.status(403).json({ error: "This Tag ID is blocked" });
    }

    const vehicle = await prisma.vehicle.findUnique({
      where: { tagId },
      include: { user: true },
    });
    const userOnly =
      !vehicle &&
      (await prisma.user.findUnique({
        where: { tagId },
      }));
    const billableUser = vehicle?.user || userOnly;

    if (!billableUser) {
      return res.status(404).json({ error: "No account found for this Tag ID" });
    }

    const cnicBlock = await prisma.blocklistEntry.findFirst({
      where: { kind: "CNIC", value: billableUser.cnic, active: true },
    });
    if (cnicBlock) {
      return res.status(403).json({ error: "This account is blocked" });
    }

    if (!billableUser.walletAddress) {
      return res
        .status(400)
        .json({ error: "User does not have a wallet address" });
    }

    const plaza = await prisma.plaza.findUnique({ where: { id: plazaId } });
    if (!plaza) {
      return res.status(404).json({ error: "Plaza not found" });
    }

    let operatorOpenShift = null;
    if (req.user.role === "OPERATOR") {
      const links = req.user.operatorPlazas || [];
      if (links.length > 0 && !links.some((l) => l.plazaId === plazaId)) {
        return res
          .status(403)
          .json({ error: "This plaza is not assigned to you" });
      }
      operatorOpenShift = await getOpenShift(req.user.id);
      if (!operatorOpenShift) {
        return res.status(400).json({
          error: "Start an operator shift before charging toll",
        });
      }
    }

    const tollAmount = Number(plaza.tollAmount);
    const requested = parseFloat(amount);
    if (Number.isNaN(requested) || Math.abs(requested - tollAmount) > 0.001) {
      return res.status(400).json({
        error: `Amount must match plaza toll (${tollAmount})`,
      });
    }

    let shiftId = null;
    if (req.user.role === "OPERATOR") {
      shiftId = operatorOpenShift?.id || null;
    } else if (req.user.role === "ADMIN" && bodyShiftId) {
      const s = await prisma.operatorShift.findUnique({
        where: { id: bodyShiftId },
      });
      if (s) shiftId = s.id;
    }

    const txHash = await chargeToll(
      billableUser.walletAddress,
      tagId,
      plazaId,
      amount
    );

    await prisma.transactionMirror.create({
      data: {
        userId: billableUser.id,
        tagId,
        plazaId,
        amount: requested,
        txHash,
        status: "SUCCESS",
        shiftId,
        idempotencyKey: idempotencyKey || undefined,
      },
    });

    await writeAudit({
      actorId: req.user.id,
      action: "TOLL_CHARGE",
      resource: `tx:${txHash}`,
      details: { tagId, plazaId, amount: requested, shiftId },
      req,
    });

    res.json({
      message: "Toll charged successfully",
      txHash,
      tagId,
      plazaId,
      plazaName: plaza.plazaName,
      amount: requested,
      shiftId,
    });
  } catch (error) {
    console.error("ChargeToll error:", error);

    const rpcHint = mapBlockchainError(error);
    if (rpcHint) {
      return res.status(rpcHint.status).json({ error: rpcHint.error });
    }

    if (error.reason) {
      return res.status(400).json({ error: error.reason });
    }

    if (error.code === "P2002") {
      return res.status(409).json({ error: "Duplicate idempotency key" });
    }

    res.status(500).json({
      error: error?.message || "Failed to charge toll",
    });
  }
};

module.exports = { getAllPlazas, chargeTollHandler };

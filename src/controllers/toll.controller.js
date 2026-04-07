const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();
const { chargeToll } = require("../services/blockchain.service");

// GET /api/plazas
const getAllPlazas = async (req, res) => {
  try {
    const plazas = await prisma.plaza.findMany({
      where: { status: "active" },
    });

    res.json({ plazas });
  } catch (error) {
    console.error("GetAllPlazas error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// POST /api/toll/charge
const chargeTollHandler = async (req, res) => {
  try {
    const { tagId, plazaId, amount } = req.body;

    if (!tagId || !plazaId || !amount) {
      return res
        .status(400)
        .json({ error: "tagId, plazaId and amount are required" });
    }

    // Find vehicle by tagId to get user wallet
    const vehicle = await prisma.vehicle.findUnique({
      where: { tagId },
      include: { user: true },
    });

    if (!vehicle) {
      return res.status(404).json({ error: "Vehicle with this tag not found" });
    }

    if (!vehicle.user.walletAddress) {
      return res
        .status(400)
        .json({ error: "User does not have a wallet address" });
    }

    // Verify plaza exists
    const plaza = await prisma.plaza.findUnique({ where: { id: plazaId } });
    if (!plaza) {
      return res.status(404).json({ error: "Plaza not found" });
    }

    // Call smart contract chargeToll
    const txHash = await chargeToll(
      vehicle.user.walletAddress,
      tagId,
      plazaId,
      amount
    );

    // Save mirror record
    await prisma.transactionMirror.create({
      data: {
        userId: vehicle.user.id,
        tagId,
        plazaId,
        amount: parseFloat(amount),
        txHash,
        status: "SUCCESS",
      },
    });

    res.json({
      message: "Toll charged successfully",
      txHash,
      tagId,
      plazaId,
      plazaName: plaza.plazaName,
      amount: parseFloat(amount),
    });
  } catch (error) {
    console.error("ChargeToll error:", error);

    // If blockchain revert (insufficient balance, etc.)
    if (error.reason) {
      return res.status(400).json({ error: error.reason });
    }

    res.status(500).json({ error: "Failed to charge toll" });
  }
};

module.exports = { getAllPlazas, chargeTollHandler };

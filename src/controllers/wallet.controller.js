const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();
const { getBalance, topUp } = require("../services/blockchain.service");
const { mapBlockchainError } = require("../utils/blockchainErrors");
const { writeAudit } = require("../utils/auditLog");

// GET /api/wallet/balance
const getWalletBalance = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
    });

    if (!user || !user.walletAddress) {
      return res.status(404).json({ error: "Wallet address not found" });
    }

    const balance = await getBalance(user.walletAddress);

    res.json({
      walletAddress: user.walletAddress,
      balance,
      currency: "PKR",
    });
  } catch (error) {
    console.error("GetWalletBalance error:", error);
    const rpcHint = mapBlockchainError(error);
    if (rpcHint) {
      return res.status(rpcHint.status).json({ error: rpcHint.error });
    }
    res.status(500).json({
      error: error?.message || "Failed to fetch balance",
    });
  }
};

// POST /api/wallet/recharge
const rechargeWallet = async (req, res) => {
  try {
    const { amount } = req.body;

    if (!amount || amount <= 0) {
      return res
        .status(400)
        .json({ error: "Valid positive amount is required" });
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
    });

    if (!user || !user.walletAddress) {
      return res.status(404).json({ error: "Wallet address not found" });
    }

    // Call smart contract topUp
    const txHash = await topUp(user.walletAddress, amount);

    // Save mirror record
    const userRow = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { vehicle: true },
    });
    const tagForMirror =
      userRow?.vehicle?.tagId || userRow?.tagId || "N/A";

    await prisma.transactionMirror.create({
      data: {
        userId: req.user.id,
        tagId: tagForMirror,
        plazaId: "RECHARGE",
        amount: parseFloat(amount),
        txHash,
        status: "SUCCESS",
      },
    });

    // Get updated balance
    const newBalance = await getBalance(user.walletAddress);

    await writeAudit({
      actorId: req.user.id,
      action: "WALLET_RECHARGE",
      resource: `user:${req.user.id}`,
      details: { amount: parseFloat(amount), txHash },
      req,
    });

    res.json({
      message: "Wallet recharged successfully",
      txHash,
      amount: parseFloat(amount),
      newBalance,
      currency: "PKR",
    });
  } catch (error) {
    console.error("RechargeWallet error:", error);
    const rpcHint = mapBlockchainError(error);
    if (rpcHint) {
      return res.status(rpcHint.status).json({ error: rpcHint.error });
    }
    res.status(500).json({
      error: error?.message || "Failed to recharge wallet",
    });
  }
};

module.exports = { getWalletBalance, rechargeWallet };

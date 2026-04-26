const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

// GET /api/transactions — return user's transaction history
const getMyTransactions = async (req, res) => {
  try {
    const transactions = await prisma.transactionMirror.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: "desc" },
    });

    const enriched = await Promise.all(
      transactions.map(async (t) => {
        if (t.plazaId === "RECHARGE") {
          return { ...t, plazaName: "Wallet recharge", kind: "RECHARGE" };
        }
        const plaza = await prisma.plaza.findUnique({
          where: { id: t.plazaId },
        });
        return {
          ...t,
          plazaName: plaza?.plazaName ?? null,
          kind: "TOLL",
        };
      })
    );

    res.json({ transactions: enriched });
  } catch (error) {
    console.error("GetMyTransactions error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// GET /api/transactions/:id — return single transaction detail
const getTransactionById = async (req, res) => {
  try {
    const { id } = req.params;

    const transaction = await prisma.transactionMirror.findUnique({
      where: { id },
    });

    if (!transaction) {
      return res.status(404).json({ error: "Transaction not found" });
    }

    // Ensure user can only see their own transactions (unless admin)
    if (transaction.userId !== req.user.id && req.user.role !== "ADMIN") {
      return res.status(403).json({ error: "Forbidden" });
    }

    let plazaName =
      transaction.plazaId === "RECHARGE"
        ? "Wallet recharge"
        : null;
    if (transaction.plazaId !== "RECHARGE") {
      const plaza = await prisma.plaza.findUnique({
        where: { id: transaction.plazaId },
      });
      plazaName = plaza?.plazaName ?? null;
    }

    res.json({
      transaction: {
        ...transaction,
        plazaName,
        kind: transaction.plazaId === "RECHARGE" ? "RECHARGE" : "TOLL",
      },
    });
  } catch (error) {
    console.error("GetTransactionById error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

module.exports = { getMyTransactions, getTransactionById };

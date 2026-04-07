const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

// GET /api/transactions — return user's transaction history
const getMyTransactions = async (req, res) => {
  try {
    const transactions = await prisma.transactionMirror.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: "desc" },
    });

    res.json({ transactions });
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

    res.json({ transaction });
  } catch (error) {
    console.error("GetTransactionById error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

module.exports = { getMyTransactions, getTransactionById };

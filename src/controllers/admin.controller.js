const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

// POST /api/admin/plazas — create new plaza
const createPlaza = async (req, res) => {
  try {
    const { plazaName, tollAmount } = req.body;

    if (!plazaName || tollAmount === undefined) {
      return res
        .status(400)
        .json({ error: "plazaName and tollAmount are required" });
    }

    const plaza = await prisma.plaza.create({
      data: {
        plazaName,
        tollAmount: parseFloat(tollAmount),
      },
    });

    res.status(201).json({ message: "Plaza created successfully", plaza });
  } catch (error) {
    console.error("CreatePlaza error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// PUT /api/admin/plazas/:id — update plaza
const updatePlaza = async (req, res) => {
  try {
    const { id } = req.params;
    const { plazaName, tollAmount, status } = req.body;

    const existing = await prisma.plaza.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: "Plaza not found" });
    }

    const plaza = await prisma.plaza.update({
      where: { id },
      data: {
        ...(plazaName && { plazaName }),
        ...(tollAmount !== undefined && { tollAmount: parseFloat(tollAmount) }),
        ...(status && { status }),
      },
    });

    res.json({ message: "Plaza updated successfully", plaza });
  } catch (error) {
    console.error("UpdatePlaza error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// GET /api/admin/transactions — return all transactions (all users)
const getAllTransactions = async (req, res) => {
  try {
    const transactions = await prisma.transactionMirror.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            cnic: true,
          },
        },
      },
    });

    res.json({ transactions });
  } catch (error) {
    console.error("GetAllTransactions error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// GET /api/admin/users — return all users
const getAllUsers = async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      orderBy: { fullName: "asc" },
      select: {
        id: true,
        fullName: true,
        cnic: true,
        mobile: true,
        role: true,
        walletAddress: true,
        vehicle: true,
      },
    });

    res.json({ users });
  } catch (error) {
    console.error("GetAllUsers error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

module.exports = { createPlaza, updatePlaza, getAllTransactions, getAllUsers };

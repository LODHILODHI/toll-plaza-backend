const { PrismaClient } = require("@prisma/client");
const { writeAudit } = require("../utils/auditLog");

const prisma = new PrismaClient();

// GET /api/admin/plazas — all plazas (any status) for admin console
const listPlazasAdmin = async (req, res) => {
  try {
    const plazas = await prisma.plaza.findMany({
      orderBy: { plazaName: "asc" },
    });
    res.json({ plazas });
  } catch (error) {
    console.error("ListPlazasAdmin error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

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

    await writeAudit({
      actorId: req.user.id,
      action: "PLAZA_CREATE",
      resource: `plaza:${plaza.id}`,
      details: { plazaName, tollAmount },
      req,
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

    await writeAudit({
      actorId: req.user.id,
      action: "PLAZA_UPDATE",
      resource: `plaza:${id}`,
      details: { plazaName, tollAmount, status },
      req,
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
        accountStatus: true,
        walletAddress: true,
        tagId: true,
        vehicle: true,
        operatorPlazas: { include: { plaza: true } },
      },
    });

    res.json({ users });
  } catch (error) {
    console.error("GetAllUsers error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// PATCH /api/admin/users/:id/role — promote/demote operators (FYP admin console)
const updateUserRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!["USER", "OPERATOR", "ADMIN"].includes(role)) {
      return res.status(400).json({ error: "Invalid role" });
    }

    if (id === req.user.id) {
      return res.status(400).json({ error: "Cannot change your own role" });
    }

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) {
      return res.status(404).json({ error: "User not found" });
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { role },
      select: {
        id: true,
        fullName: true,
        cnic: true,
        mobile: true,
        role: true,
        accountStatus: true,
        tagId: true,
      },
    });

    await writeAudit({
      actorId: req.user.id,
      action: "USER_ROLE",
      resource: `user:${id}`,
      details: { role },
      req,
    });

    res.json({ message: "Role updated", user: updated });
  } catch (error) {
    console.error("UpdateUserRole error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

module.exports = {
  listPlazasAdmin,
  createPlaza,
  updatePlaza,
  getAllTransactions,
  getAllUsers,
  updateUserRole,
};

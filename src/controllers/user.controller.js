const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();
const { generateTagId } = require("../utils/tagGenerator");
const { generateQR } = require("../utils/qrGenerator");

// GET /api/user/me
const getMe = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { vehicle: true },
    });

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json({
      id: user.id,
      fullName: user.fullName,
      cnic: user.cnic,
      mobile: user.mobile,
      role: user.role,
      accountStatus: user.accountStatus,
      walletAddress: user.walletAddress,
      tagId: user.tagId,
      vehicle: user.vehicle || null,
    });
  } catch (error) {
    console.error("GetMe error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// POST /api/vehicle/register
const registerVehicle = async (req, res) => {
  try {
    const { vehicleNumber, vehicleType, vehicleModel } = req.body;

    if (!vehicleNumber || !vehicleType || !vehicleModel) {
      return res.status(400).json({ error: "All vehicle fields are required" });
    }

    // Check if user already has a vehicle (one vehicle per user)
    const existingVehicle = await prisma.vehicle.findUnique({
      where: { userId: req.user.id },
    });

    if (existingVehicle) {
      return res
        .status(409)
        .json({ error: "User already has a registered vehicle" });
    }

    const userRow = await prisma.user.findUnique({ where: { id: req.user.id } });
    let tagId = userRow.tagId;
    if (!tagId) {
      tagId = await generateTagId();
      await prisma.user.update({
        where: { id: req.user.id },
        data: { tagId },
      });
    }

    const vehicle = await prisma.vehicle.create({
      data: {
        userId: req.user.id,
        vehicleNumber,
        vehicleType,
        vehicleModel,
        tagId,
      },
    });

    res.status(201).json({
      message: "Vehicle registered successfully",
      vehicle,
    });
  } catch (error) {
    console.error("RegisterVehicle error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// GET /api/tag/me
const getMyTag = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { vehicle: true },
    });

    const tagId = user?.vehicle?.tagId || user?.tagId;
    if (!tagId) {
      return res.status(404).json({ error: "No Tag ID assigned yet" });
    }

    res.json({ tagId });
  } catch (error) {
    console.error("GetMyTag error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// GET /api/tag/qr
const getMyTagQR = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { vehicle: true },
    });

    const tagId = user?.vehicle?.tagId || user?.tagId;
    if (!tagId) {
      return res.status(404).json({ error: "No Tag ID assigned yet" });
    }

    const qrBase64 = await generateQR(tagId);

    res.json({ tagId, qrCode: qrBase64 });
  } catch (error) {
    console.error("GetMyTagQR error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

module.exports = { getMe, registerVehicle, getMyTag, getMyTagQR };

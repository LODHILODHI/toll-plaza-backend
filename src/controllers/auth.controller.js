const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { PrismaClient } = require("@prisma/client");
const { ethers } = require("ethers");
const { generateTagId } = require("../utils/tagGenerator");
const {
  createRefreshSession,
  revokeByOpaque,
  findValidSessionByOpaque,
  REFRESH_MS,
} = require("../services/session.service");
const { writeAudit } = require("../utils/auditLog");

const prisma = new PrismaClient();

const cookieOpts = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  maxAge: REFRESH_MS,
  path: "/",
});

const generateAccessToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "15m" });
};

const userPublic = (user) => ({
  id: user.id,
  fullName: user.fullName,
  cnic: user.cnic,
  mobile: user.mobile,
  role: user.role,
  walletAddress: user.walletAddress,
  tagId: user.tagId,
  accountStatus: user.accountStatus,
});

// POST /api/auth/register — public signup is always USER
const register = async (req, res) => {
  try {
    const { fullName, cnic, mobile, password } = req.body;

    if (!fullName || !cnic || !mobile || !password) {
      return res.status(400).json({ error: "All fields are required" });
    }

    const existingUser = await prisma.user.findUnique({ where: { cnic } });
    if (existingUser) {
      return res
        .status(409)
        .json({ error: "User with this CNIC already exists" });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);
    const wallet = ethers.Wallet.createRandom();
    const walletAddress = wallet.address;
    const tagId = await generateTagId();

    const user = await prisma.user.create({
      data: {
        fullName,
        cnic,
        mobile,
        passwordHash,
        role: "USER",
        walletAddress,
        tagId,
        accountStatus: "ACTIVE",
      },
    });

    const accessToken = generateAccessToken(user.id);
    const { opaque } = await createRefreshSession(user.id, { rotateAll: false });
    res.cookie("refreshToken", opaque, cookieOpts());

    await writeAudit({
      actorId: user.id,
      action: "REGISTER",
      resource: `user:${user.id}`,
      details: {},
      req,
    });

    res.status(201).json({
      message: "User registered successfully",
      accessToken,
      user: userPublic(user),
    });
  } catch (error) {
    console.error("Register error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// POST /api/auth/login
const login = async (req, res) => {
  try {
    const { cnic, password } = req.body;

    if (!cnic || !password) {
      return res.status(400).json({ error: "CNIC and password are required" });
    }

    const user = await prisma.user.findUnique({ where: { cnic } });
    if (!user) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    if (user.accountStatus !== "ACTIVE") {
      return res.status(403).json({ error: "Account suspended" });
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const accessToken = generateAccessToken(user.id);
    const { opaque } = await createRefreshSession(user.id, { rotateAll: true });
    res.cookie("refreshToken", opaque, cookieOpts());

    await writeAudit({
      actorId: user.id,
      action: "LOGIN",
      resource: `user:${user.id}`,
      details: {},
      req,
    });

    res.json({
      message: "Login successful",
      accessToken,
      user: userPublic(user),
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// POST /api/auth/refresh — cookie refreshToken (opaque); returns new accessToken
const refresh = async (req, res) => {
  try {
    const opaque = req.cookies?.refreshToken;
    const session = await findValidSessionByOpaque(opaque);
    if (!session || session.user.accountStatus !== "ACTIVE") {
      return res.status(401).json({ error: "Invalid or expired session" });
    }

    const accessToken = generateAccessToken(session.user.id);
    res.json({
      accessToken,
      user: userPublic(session.user),
    });
  } catch (error) {
    console.error("Refresh error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// POST /api/auth/logout — revoke server session + clear cookie
const logout = async (req, res) => {
  try {
    const opaque = req.cookies?.refreshToken;
    await revokeByOpaque(opaque);
    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });
    res.json({ message: "Logged out successfully" });
  } catch (error) {
    console.error("Logout error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

module.exports = { register, login, logout, refresh };

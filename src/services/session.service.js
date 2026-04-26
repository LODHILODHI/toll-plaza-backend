const crypto = require("crypto");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();
const REFRESH_MS = 7 * 24 * 60 * 60 * 1000;

function sha256(s) {
  return crypto.createHash("sha256").update(s, "utf8").digest("hex");
}

function randomOpaque() {
  return crypto.randomBytes(48).toString("hex");
}

async function revokeAllActiveSessions(userId) {
  await prisma.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

async function createRefreshSession(userId, { rotateAll } = { rotateAll: true }) {
  if (rotateAll) await revokeAllActiveSessions(userId);
  const opaque = randomOpaque();
  const refreshLookup = sha256(opaque);
  const expiresAt = new Date(Date.now() + REFRESH_MS);
  await prisma.session.create({
    data: { userId, refreshLookup, expiresAt },
  });
  return { opaque, expiresAt };
}

async function revokeByOpaque(opaque) {
  if (!opaque || typeof opaque !== "string") return;
  const refreshLookup = sha256(opaque);
  await prisma.session.updateMany({
    where: { refreshLookup, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

async function findValidSessionByOpaque(opaque) {
  if (!opaque) return null;
  const refreshLookup = sha256(opaque);
  const session = await prisma.session.findUnique({
    where: { refreshLookup },
    include: { user: true },
  });
  if (!session || session.revokedAt) return null;
  if (session.expiresAt < new Date()) return null;
  return session;
}

module.exports = {
  createRefreshSession,
  revokeByOpaque,
  findValidSessionByOpaque,
  REFRESH_MS,
};

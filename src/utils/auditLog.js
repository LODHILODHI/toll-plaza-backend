const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

/**
 * Append-only audit trail for admin / operator sensitive actions.
 */
async function writeAudit({ actorId, action, resource, details, req }) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: actorId || null,
        action,
        resource,
        details: details === undefined ? undefined : details,
        ip: req?.ip || req?.connection?.remoteAddress || null,
        userAgent: req?.get?.("user-agent") || null,
      },
    });
  } catch (e) {
    console.error("writeAudit failed:", e.message);
  }
}

module.exports = { writeAudit };

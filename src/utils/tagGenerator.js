const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

const generateTagId = async () => {
  let tagId;
  let exists = true;

  while (exists) {
    const randomDigits = Math.floor(100000 + Math.random() * 900000); // 6 digits
    tagId = `TAG-${randomDigits}`;

    const [existingVehicle, existingUser] = await Promise.all([
      prisma.vehicle.findUnique({ where: { tagId } }),
      prisma.user.findUnique({ where: { tagId } }),
    ]);

    exists = !!(existingVehicle || existingUser);
  }

  return tagId;
};

module.exports = { generateTagId };

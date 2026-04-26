const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");
const { ethers } = require("ethers");
const { generateTagId } = require("../src/utils/tagGenerator");

const prisma = new PrismaClient();

const ADMIN_CNIC = "3740535007303";
const ADMIN_MOBILE = "03125656182";
const ADMIN_PASSWORD = "03125656182";
const ADMIN_FULL_NAME = "Administrator";

/** Demo accounts (login CNIC + password). Admin unchanged above. */
const DEMO_USER = {
  cnic: "3740535007304",
  password: "03125656183",
  mobile: "03125656183",
  fullName: "Demo User",
  role: "USER",
};
const DEMO_OPERATOR = {
  cnic: "3740535007305",
  password: "03125656184",
  mobile: "03125656184",
  fullName: "Demo Operator",
  role: "OPERATOR",
};

async function removeUsersByIds(userIds) {
  if (!userIds.length) return;
  await prisma.transactionMirror.deleteMany({
    where: { userId: { in: userIds } },
  });
  await prisma.vehicle.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
}

async function main() {
  const stale = await prisma.user.findMany({
    where: {
      OR: [
        { role: "ADMIN" },
        { cnic: { in: [ADMIN_CNIC, "374053500730"] } },
      ],
    },
    select: { id: true },
  });
  const staleIds = stale.map((u) => u.id);
  await removeUsersByIds(staleIds);
  if (staleIds.length) {
    console.log(`Removed ${staleIds.length} previous admin / conflicting user(s).`);
  }

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, salt);
  const wallet = ethers.Wallet.createRandom();
  const adminTagId = await generateTagId();

  await prisma.user.create({
    data: {
      fullName: ADMIN_FULL_NAME,
      cnic: ADMIN_CNIC,
      mobile: ADMIN_MOBILE,
      passwordHash,
      role: "ADMIN",
      accountStatus: "ACTIVE",
      walletAddress: wallet.address,
      tagId: adminTagId,
    },
  });
  console.log("Seeded admin user (CNIC login):", ADMIN_CNIC);

  const demoCnics = [DEMO_USER.cnic, DEMO_OPERATOR.cnic];
  const existingDemo = await prisma.user.findMany({
    where: { cnic: { in: demoCnics } },
    select: { id: true },
  });
  await removeUsersByIds(existingDemo.map((u) => u.id));

  const saltUser = await bcrypt.genSalt(10);
  const userPassHash = await bcrypt.hash(DEMO_USER.password, saltUser);
  const opPassHash = await bcrypt.hash(DEMO_OPERATOR.password, saltUser);
  const walletUser = ethers.Wallet.createRandom();
  const walletOp = ethers.Wallet.createRandom();

  await prisma.user.create({
    data: {
      fullName: DEMO_USER.fullName,
      cnic: DEMO_USER.cnic,
      mobile: DEMO_USER.mobile,
      passwordHash: userPassHash,
      role: DEMO_USER.role,
      accountStatus: "ACTIVE",
      walletAddress: walletUser.address,
      tagId: await generateTagId(),
    },
  });
  console.log("Seeded USER:", DEMO_USER.cnic, "/", DEMO_USER.password);

  await prisma.user.create({
    data: {
      fullName: DEMO_OPERATOR.fullName,
      cnic: DEMO_OPERATOR.cnic,
      mobile: DEMO_OPERATOR.mobile,
      passwordHash: opPassHash,
      role: DEMO_OPERATOR.role,
      accountStatus: "ACTIVE",
      walletAddress: walletOp.address,
      tagId: await generateTagId(),
    },
  });
  console.log("Seeded OPERATOR:", DEMO_OPERATOR.cnic, "/", DEMO_OPERATOR.password);

  await prisma.plaza.deleteMany();

  const plazas = [
    { plazaName: "M2 Lahore Toll Plaza", tollAmount: 50 },
    { plazaName: "M2 Sheikhupura Toll Plaza", tollAmount: 65 },
    { plazaName: "GT Road Rawalpindi Toll Plaza", tollAmount: 45 },
    { plazaName: "M1 Peshawar Toll Plaza", tollAmount: 70 },
    { plazaName: "M3 Faisalabad Toll Plaza", tollAmount: 55 },
  ];

  for (const plaza of plazas) {
    await prisma.plaza.create({ data: plaza });
  }

  console.log("Seeded 5 plazas successfully.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

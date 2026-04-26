/**
 * One-off: delete user + vehicle + transaction mirrors by CNIC.
 * Usage: node scripts/delete-user-by-cnic.js <cnic>
 */
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

const cnic = process.argv[2];
if (!cnic) {
  console.error("Usage: node scripts/delete-user-by-cnic.js <cnic>");
  process.exit(1);
}

async function main() {
  const u = await prisma.user.findUnique({
    where: { cnic },
    select: { id: true, fullName: true, cnic: true, tagId: true },
  });
  if (!u) {
    console.log("No user with CNIC:", cnic);
    return;
  }
  await prisma.transactionMirror.deleteMany({ where: { userId: u.id } });
  await prisma.vehicle.deleteMany({ where: { userId: u.id } });
  await prisma.user.delete({ where: { id: u.id } });
  console.log("Deleted user:", u);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  // Clear existing plazas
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

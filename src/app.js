require("dotenv").config();

const http = require("http");
const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");

const { PrismaClient } = require("@prisma/client");
const { initBlockchain } = require("./services/blockchain.service");

async function logDatabaseStatus() {
  const probe = new PrismaClient();
  try {
    await probe.$connect();
    await probe.$queryRaw`SELECT 1`;
    console.log("Database connected (Prisma → MySQL)");
  } catch (err) {
    console.error(
      "Database connection failed:",
      err.message || err,
      "\nCheck DATABASE_URL in .env and that MySQL is running (e.g. port 3306)."
    );
    process.exit(1);
  } finally {
    await probe.$disconnect();
  }
}

// Import routes
const authRoutes = require("./routes/auth.routes");
const userRoutes = require("./routes/user.routes");
const walletRoutes = require("./routes/wallet.routes");
const tollRoutes = require("./routes/toll.routes");
const transactionRoutes = require("./routes/transaction.routes");
const adminRoutes = require("./routes/admin.routes");
const operatorRoutes = require("./routes/operator.routes");
const swaggerUi = require("swagger-ui-express");
const openApiSpec = require("./config/openapi.json");

const app = express();

const DEFAULT_API_PORT = 5000;
const hasExplicitPort =
  process.env.PORT != null && String(process.env.PORT).trim() !== "";
const explicitPort = hasExplicitPort
  ? Number(process.env.PORT)
  : DEFAULT_API_PORT;

// Middleware
app.use(
  cors({
    origin: "http://localhost:5173",
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

// Health check
app.get("/", (req, res) => {
  res.json({ message: "TollPay Backend is running!" });
});

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(openApiSpec));

// Routes
app.use("/api/auth", authRoutes);
app.use("/api", userRoutes);
app.use("/api/wallet", walletRoutes);
app.use("/api", tollRoutes);
app.use("/api/transactions", transactionRoutes);
app.use("/api/operator", operatorRoutes);
app.use("/api/admin", adminRoutes);

// Initialize blockchain service
try {
  initBlockchain();
} catch (error) {
  console.error("Failed to initialize blockchain service:", error.message);
  console.log("Server will continue without blockchain. Deploy contract first.");
}

// Start server (if .env has no PORT, try 5000–5010 so a stray old node does not block dev)
function startServer(port, maxPort) {
  const server = http.createServer(app);
  server.listen(port, () => {
    if (!hasExplicitPort && port !== DEFAULT_API_PORT) {
      console.warn(
        `\n[TollPay] Port ${DEFAULT_API_PORT} was busy — using ${port}. Update Vite proxy or VITE_API_URL to http://localhost:${port}\n`
      );
    }
    console.log(`TollPay server running on http://localhost:${port}`);
    console.log(`CORS enabled for http://localhost:5173`);
  });
  server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      server.close();
      if (hasExplicitPort || port >= maxPort) {
        console.error(
          `\nPort ${port} is already in use (pehle se koi API / Node chal rahi hai).`
        );
        if (!hasExplicitPort && port >= maxPort) {
          console.error(`Tried ${DEFAULT_API_PORT}–${maxPort}; sab busy.`);
        }
        console.error(
          "Fix: doosri terminal band karo, ya .env mein khali PORT hata kar manually PORT=5001 set karo."
        );
        console.error(
          `Windows: netstat -ano | findstr :${port}  →  PID  →  taskkill /PID <pid> /F\n`
        );
        process.exit(1);
        return;
      }
      console.warn(`Port ${port} busy, trying ${port + 1}…`);
      startServer(port + 1, maxPort);
      return;
    }
    console.error(err);
    process.exit(1);
  });
}

async function main() {
  await logDatabaseStatus();

  if (hasExplicitPort) {
    if (!Number.isFinite(explicitPort) || explicitPort < 1) {
      console.error("Invalid PORT in .env");
      process.exit(1);
    }
    startServer(explicitPort, explicitPort);
  } else {
    startServer(DEFAULT_API_PORT, DEFAULT_API_PORT + 10);
  }
}

main().catch((err) => {
  console.error("Startup error:", err);
  process.exit(1);
});

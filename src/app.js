require("dotenv").config();

const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");

const { initBlockchain } = require("./services/blockchain.service");

// Import routes
const authRoutes = require("./routes/auth.routes");
const userRoutes = require("./routes/user.routes");
const walletRoutes = require("./routes/wallet.routes");
const tollRoutes = require("./routes/toll.routes");
const transactionRoutes = require("./routes/transaction.routes");
const adminRoutes = require("./routes/admin.routes");

const app = express();
const PORT = process.env.PORT || 5000;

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

// Routes
app.use("/api/auth", authRoutes);
app.use("/api", userRoutes);
app.use("/api/wallet", walletRoutes);
app.use("/api", tollRoutes);
app.use("/api/transactions", transactionRoutes);
app.use("/api/admin", adminRoutes);

// Initialize blockchain service
try {
  initBlockchain();
} catch (error) {
  console.error("Failed to initialize blockchain service:", error.message);
  console.log("Server will continue without blockchain. Deploy contract first.");
}

// Start server
app.listen(PORT, () => {
  console.log(`TollPay server running on http://localhost:${PORT}`);
  console.log(`CORS enabled for http://localhost:5173`);
});

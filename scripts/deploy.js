const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const TollPay = await hre.ethers.getContractFactory("TollPay");
  const tollPay = await TollPay.deploy();
  await tollPay.waitForDeployment();

  const contractAddress = await tollPay.getAddress();
  console.log("TollPay deployed to:", contractAddress);

  // Get the deployer (first Hardhat account) private key info
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deployed by:", deployer.address);

  // Update .env file with CONTRACT_ADDRESS
  const envPath = path.resolve(__dirname, "..", ".env");
  let envContent = fs.readFileSync(envPath, "utf-8");

  // Update CONTRACT_ADDRESS
  if (envContent.includes("CONTRACT_ADDRESS=")) {
    envContent = envContent.replace(
      /CONTRACT_ADDRESS=.*/,
      `CONTRACT_ADDRESS=${contractAddress}`
    );
  } else {
    envContent += `\nCONTRACT_ADDRESS=${contractAddress}`;
  }

  // Set Hardhat account #0 private key as BACKEND_WALLET_PRIVATE_KEY
  // Hardhat's default first account private key:
  const hardhatAccount0PrivateKey =
    "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";

  if (envContent.includes("BACKEND_WALLET_PRIVATE_KEY=")) {
    envContent = envContent.replace(
      /BACKEND_WALLET_PRIVATE_KEY=.*/,
      `BACKEND_WALLET_PRIVATE_KEY=${hardhatAccount0PrivateKey}`
    );
  } else {
    envContent += `\nBACKEND_WALLET_PRIVATE_KEY=${hardhatAccount0PrivateKey}`;
  }

  fs.writeFileSync(envPath, envContent);
  console.log(".env updated with CONTRACT_ADDRESS and BACKEND_WALLET_PRIVATE_KEY");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

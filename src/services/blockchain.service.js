/**
 * TollPay blockchain integration (Hardhat local / Sepolia).
 *
 * Env (see .env):
 *   RPC_URL                  — JSON-RPC endpoint (e.g. http://127.0.0.1:8545)
 *   CONTRACT_ADDRESS         — deployed TollPay.sol
 *   BACKEND_WALLET_PRIVATE_KEY — hot wallet that signs topUp / chargeTx (must be contract owner or authorized operator)
 *
 * Flow:
 *   1) User recharge  → topUp(userWallet, amount) credits mapping in TollPay
 *   2) Toll booth     → chargeToll(userWallet, tagId, plazaId, amount) debits + emits TollPaid
 *   3) Balances       → getBalance(userWallet) reads on-chain mapping
 *
 * QR / USB scanner only supplies tagId; mapping tag → wallet happens in toll.controller.js before these calls.
 */
const { ethers } = require("ethers");
const path = require("path");

// Load the compiled contract ABI from Hardhat artifacts (run: npx hardhat compile)
const TollPayArtifact = require(path.resolve(
  __dirname,
  "../../artifacts/contracts/TollPay.sol/TollPay.json"
));

let provider;
let signer;
let contract;

const initBlockchain = () => {
  provider = new ethers.JsonRpcProvider(process.env.RPC_URL);

  signer = new ethers.Wallet(process.env.BACKEND_WALLET_PRIVATE_KEY, provider);

  contract = new ethers.Contract(
    process.env.CONTRACT_ADDRESS,
    TollPayArtifact.abi,
    signer
  );

  console.log("Blockchain service initialized");
  console.log("Contract address:", process.env.CONTRACT_ADDRESS);
};

// Read mapping(address => uint256) balances via getBalance
const getBalance = async (walletAddress) => {
  if (!contract) initBlockchain();
  const balance = await contract.getBalance(walletAddress);
  return Number(balance);
};

// Owner/operator-only: credits user's on-chain balance (prototype "recharge")
const topUp = async (walletAddress, amount) => {
  if (!contract) initBlockchain();
  const tx = await contract.topUp(walletAddress, BigInt(amount));
  const receipt = await tx.wait();
  return receipt.hash;
};

// Owner/operator-only: deduct toll; emits TollPaid for immutable audit trail
const chargeToll = async (walletAddress, tagId, plazaId, amount) => {
  if (!contract) initBlockchain();
  const tx = await contract.chargeToll(
    walletAddress,
    tagId,
    plazaId,
    BigInt(amount)
  );
  const receipt = await tx.wait();
  return receipt.hash;
};

/** JSON-RPC reachability + block number (admin system health). */
const getRpcHealth = async () => {
  try {
    if (!provider) initBlockchain();
    const blockNumber = await provider.getBlockNumber();
    return {
      ok: true,
      rpcUrl: process.env.RPC_URL,
      contractAddress: process.env.CONTRACT_ADDRESS,
      blockNumber: Number(blockNumber),
    };
  } catch (e) {
    return {
      ok: false,
      rpcUrl: process.env.RPC_URL,
      contractAddress: process.env.CONTRACT_ADDRESS,
      error: e.message || String(e),
    };
  }
};

module.exports = { initBlockchain, getBalance, topUp, chargeToll, getRpcHealth };

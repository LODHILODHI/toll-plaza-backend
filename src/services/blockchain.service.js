const { ethers } = require("ethers");
const path = require("path");

// Load the compiled contract ABI from Hardhat artifacts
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

// Get wallet balance from the smart contract (returns integer PKR)
const getBalance = async (walletAddress) => {
  if (!contract) initBlockchain();
  const balance = await contract.getBalance(walletAddress);
  return Number(balance);
};

// Top up wallet balance on the smart contract
const topUp = async (walletAddress, amount) => {
  if (!contract) initBlockchain();
  const tx = await contract.topUp(walletAddress, BigInt(amount));
  const receipt = await tx.wait();
  return receipt.hash;
};

// Charge toll from user's wallet balance on the smart contract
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

module.exports = { initBlockchain, getBalance, topUp, chargeToll };

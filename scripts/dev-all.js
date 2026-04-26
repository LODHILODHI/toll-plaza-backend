/**
 * One command: local chain + deploy + API.
 * If 127.0.0.1:8545 is already in use, skips starting hardhat node (avoids EADDRINUSE).
 */
const net = require("net");
const { execSync } = require("child_process");

function portOpen(port, host = "127.0.0.1") {
  return new Promise((resolve) => {
    const s = net.connect(port, host);
    s.setTimeout(1500);
    s.on("connect", () => {
      s.destroy();
      resolve(true);
    });
    s.on("timeout", () => {
      s.destroy();
      resolve(false);
    });
    s.on("error", () => resolve(false));
  });
}

async function main() {
  const busy = await portOpen(8545);

  if (busy) {
    console.log(
      "\n[dev:all] Port 8545 is already in use — not starting another `hardhat node`."
    );
    console.log(
      "[dev:all] Using existing RPC → deploy (refreshes .env) + API.\n"
    );
    execSync("npm run dev:with-chain", { stdio: "inherit", env: process.env });
    return;
  }

  console.log("\n[dev:all] Starting Hardhat node, then deploy + API...\n");
  execSync(
    'npx concurrently -k -n chain,api -c blue,green "npm run chain" "npm run dev:with-chain"',
    { stdio: "inherit", env: process.env, shell: true }
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

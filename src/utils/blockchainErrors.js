/**
 * Map ethers / node socket errors to a clear API message for the UI.
 */
function isRpcUnreachable(error) {
  const code = error?.code;
  const msg = String(
    error?.message || error?.shortMessage || error?.info?.error?.message || ""
  );
  if (code === "ECONNREFUSED" || code === "ENOTFOUND") return true;
  if (/ECONNREFUSED|ENOTFOUND|could not detect network|network and cannot start/i.test(msg))
    return true;
  return false;
}

function rpcUnreachableMessage() {
  const rpc = process.env.RPC_URL || "(RPC_URL not set)";
  return (
    `Blockchain RPC is not reachable (${rpc}). ` +
    `Start a local node (e.g. in repo root: npm run chain), then deploy: npm run deploy. ` +
    `Keep that terminal open while using wallet / toll APIs.`
  );
}

function mapBlockchainError(error) {
  if (isRpcUnreachable(error)) {
    return { status: 503, error: rpcUnreachableMessage() };
  }
  return null;
}

module.exports = { isRpcUnreachable, mapBlockchainError };

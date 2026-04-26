import { useEffect, useState } from "react";
import { api } from "../api/client.js";

export default function Wallet() {
  const [balance, setBalance] = useState(null);
  const [amount, setAmount] = useState("500");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const refresh = async () => {
    try {
      const b = await api("/api/wallet/balance");
      setBalance(b);
      setErr("");
    } catch (e) {
      setErr(e.message);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const recharge = async (e) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    try {
      const n = Number(amount);
      if (!Number.isFinite(n) || n <= 0) throw new Error("Enter a valid amount");
      const res = await api("/api/wallet/recharge", {
        method: "POST",
        body: JSON.stringify({ amount: n }),
      });
      setMsg(`Credited. Tx: ${res.txHash}. New balance: ${res.newBalance}`);
      setBalance({
        walletAddress: res.walletAddress,
        balance: res.newBalance,
        currency: res.currency,
      });
    } catch (e) {
      setErr(e.message);
    }
  };

  return (
    <div>
      <h1>Wallet</h1>
      <div className="card">
        <p>
          On-chain balance (prototype contract):{" "}
          <strong>{balance ? `${balance.balance} ${balance.currency}` : "—"}</strong>
        </p>
        {balance?.walletAddress ? (
          <p className="mono" style={{ fontSize: "0.8rem" }}>
            {balance.walletAddress}
          </p>
        ) : null}
        <form onSubmit={recharge}>
          <label htmlFor="amt">Recharge amount (PKR units on contract)</label>
          <input
            id="amt"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <button type="submit">Recharge (calls topUp)</button>
        </form>
        {msg ? <p className="success">{msg}</p> : null}
        {err ? <p className="error">{err}</p> : null}
        <p style={{ fontSize: "0.85rem", color: "#64748b" }}>
          Backend signs <code>topUp(userWallet, amount)</code> using{" "}
          <code>BACKEND_WALLET_PRIVATE_KEY</code> — must be contract owner or authorized operator.
        </p>
      </div>
    </div>
  );
}

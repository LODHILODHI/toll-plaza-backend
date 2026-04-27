import { useEffect, useMemo, useState } from "react";
import { api } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";

const LOW_BALANCE_PKR = 200;

function travellerTier(tollCount) {
  if (tollCount >= 50) return { label: "Gold traveller", emoji: "🏆", hint: "Heavy network use" };
  if (tollCount >= 20) return { label: "Silver traveller", emoji: "🥈", hint: "Regular crossings" };
  if (tollCount >= 5) return { label: "Bronze traveller", emoji: "🥉", hint: "Building the habit" };
  return { label: "Explorer", emoji: "🛣️", hint: "Every trip counts" };
}

export default function Dashboard() {
  const { user } = useAuth();
  const [me, setMe] = useState(null);
  const [balance, setBalance] = useState(null);
  const [qr, setQr] = useState(null);
  const [recent, setRecent] = useState([]);
  const [allTx, setAllTx] = useState([]);
  const [error, setError] = useState("");
  const [vehicleForm, setVehicleForm] = useState({
    vehicleNumber: "",
    vehicleType: "",
    vehicleModel: "",
  });
  const [vehicleMsg, setVehicleMsg] = useState("");

  const load = async () => {
    setError("");
    try {
      const [profile, bal, txRes] = await Promise.all([
        api("/api/user/me"),
        api("/api/wallet/balance").catch(() => null),
        api("/api/transactions"),
      ]);
      setMe(profile);
      setBalance(bal);
      const list = txRes.transactions || [];
      setAllTx(list);
      setRecent(list.slice(0, 5));
      try {
        const q = await api("/api/tag/qr");
        setQr(q);
      } catch {
        setQr(null);
      }
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const tollTrips = useMemo(
    () => allTx.filter((t) => t.plazaId !== "RECHARGE" && t.kind !== "RECHARGE").length,
    [allTx]
  );
  const tier = travellerTier(tollTrips);
  const balNum =
    balance != null && Number.isFinite(Number(balance.balance)) ? Number(balance.balance) : null;
  const lowBalance = user?.role === "USER" && balNum !== null && balNum < LOW_BALANCE_PKR;

  const registerVehicle = async (e) => {
    e.preventDefault();
    setVehicleMsg("");
    try {
      await api("/api/vehicle/register", {
        method: "POST",
        body: JSON.stringify(vehicleForm),
      });
      setVehicleMsg("Vehicle saved.");
      await load();
    } catch (err) {
      setVehicleMsg(err.message);
    }
  };

  if (!me) return error ? <p className="error">{error}</p> : <p>Loading…</p>;

  return (
    <div>
      <h1>Dashboard</h1>

      {lowBalance ? (
        <div className="banner-warn">
          <strong>Low balance</strong> — {balNum?.toFixed(2)} {balance?.currency || "PKR"} is below{" "}
          {LOW_BALANCE_PKR}. Recharge soon so toll scans do not fail on-chain.
        </div>
      ) : null}

      {user?.role === "USER" && (
        <div className="card traveller-card">
          <h2 style={{ marginTop: 0 }}>
            {tier.emoji} {tier.label}
          </h2>
          <p style={{ marginBottom: "0.25rem" }}>
            <strong>{tollTrips}</strong> toll trip{tollTrips === 1 ? "" : "s"} recorded (all time).
          </p>
          <p className="muted small" style={{ margin: 0 }}>
            {tier.hint} — in-app only, no SMS.
          </p>
        </div>
      )}

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Profile</h2>
        <p>
          <strong>Name:</strong> {me.fullName}
        </p>
        <p>
          <strong>CNIC:</strong> {me.cnic}
        </p>
        <p>
          <strong>Mobile:</strong> {me.mobile}
        </p>
        <p>
          <strong>Tag ID:</strong>{" "}
          <span className="mono">{me.tagId || me.vehicle?.tagId || "—"}</span>
        </p>
        {me.walletAddress ? (
          <p className="mono">
            <strong>Wallet:</strong> {me.walletAddress}
          </p>
        ) : null}
        {balance ? (
          <p>
            <strong>On-chain balance:</strong> {balance.balance} {balance.currency}
          </p>
        ) : (
          <p style={{ color: "#64748b" }}>
            Balance unavailable (deploy contract + .env to enable blockchain).
          </p>
        )}
      </div>

      <div className="card" id="print-qr-area">
        <h2 style={{ marginTop: 0 }}>QR code (Tag ID)</h2>
        {qr?.qrCode ? (
          <>
            <p className="mono">{qr.tagId}</p>
            <img src={qr.qrCode} alt="Tag QR" width={280} height={280} />
            <p>
              <button type="button" className="secondary" onClick={() => window.print()}>
                Print QR
              </button>
            </p>
          </>
        ) : (
          <p style={{ color: "#64748b" }}>QR will appear once a Tag ID is assigned.</p>
        )}
      </div>

      {!me.vehicle ? (
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Register vehicle</h2>
          <form onSubmit={registerVehicle}>
            <label>Vehicle number</label>
            <input
              value={vehicleForm.vehicleNumber}
              onChange={(e) =>
                setVehicleForm({ ...vehicleForm, vehicleNumber: e.target.value })
              }
              required
            />
            <label>Type</label>
            <input
              value={vehicleForm.vehicleType}
              onChange={(e) =>
                setVehicleForm({ ...vehicleForm, vehicleType: e.target.value })
              }
              required
            />
            <label>Model</label>
            <input
              value={vehicleForm.vehicleModel}
              onChange={(e) =>
                setVehicleForm({ ...vehicleForm, vehicleModel: e.target.value })
              }
              required
            />
            <button type="submit">Save vehicle</button>
          </form>
          {vehicleMsg ? (
            <p className={vehicleMsg.includes("saved") ? "success" : "error"}>{vehicleMsg}</p>
          ) : null}
        </div>
      ) : (
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Vehicle</h2>
          <p>{me.vehicle.vehicleModel}</p>
          <p className="mono">
            {me.vehicle.vehicleNumber} · {me.vehicle.vehicleType}
          </p>
        </div>
      )}

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Recent activity</h2>
        {recent.length === 0 ? (
          <p>No transactions yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>When</th>
                <th>Kind</th>
                <th>Plaza</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((t) => (
                <tr key={t.id}>
                  <td>{new Date(t.createdAt).toLocaleString()}</td>
                  <td>{t.kind || (t.plazaId === "RECHARGE" ? "RECHARGE" : "TOLL")}</td>
                  <td>{t.plazaName || t.plazaId}</td>
                  <td>{t.amount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

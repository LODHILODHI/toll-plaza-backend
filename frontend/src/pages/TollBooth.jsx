import { useEffect, useRef, useState, useCallback } from "react";
import { api } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";

function rangeLast7d() {
  const to = new Date();
  const from = new Date(to.getTime() - 7 * 86400000);
  return { from: from.toISOString(), to: to.toISOString() };
}

/**
 * USB QR scanner = keyboard: types Tag ID + Enter.
 */
export default function TollBooth() {
  const { user } = useAuth();
  const tagRef = useRef(null);
  const [plazas, setPlazas] = useState([]);
  const [plazaId, setPlazaId] = useState("");
  const [tagId, setTagId] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const [lastScan, setLastScan] = useState(null);

  const [currentShift, setCurrentShift] = useState(null);
  const [shiftBusy, setShiftBusy] = useState(false);
  const [opStats, setOpStats] = useState(null);
  const [statsErr, setStatsErr] = useState("");

  const isOperator = user?.role === "OPERATOR";

  const loadShift = useCallback(async () => {
    if (!isOperator) return;
    try {
      const d = await api("/api/operator/shifts/current");
      setCurrentShift(d.shift || null);
    } catch {
      setCurrentShift(null);
    }
  }, [isOperator]);

  const loadOpStats = useCallback(async () => {
    if (!isOperator) return;
    setStatsErr("");
    try {
      const q = new URLSearchParams(rangeLast7d());
      const d = await api(`/api/operator/stats/summary?${q}`);
      setOpStats(d);
    } catch (e) {
      setStatsErr(e.message);
    }
  }, [isOperator]);

  useEffect(() => {
    api("/api/plazas")
      .then((d) => {
        const list = d.plazas || [];
        setPlazas(list);
        if (list[0]) setPlazaId(list[0].id);
      })
      .catch((e) => setErr(e.message));
  }, []);

  useEffect(() => {
    tagRef.current?.focus();
  }, []);

  useEffect(() => {
    loadShift();
    loadOpStats();
  }, [loadShift, loadOpStats]);

  const selectedPlaza = plazas.find((p) => p.id === plazaId);

  const startShift = async () => {
    setShiftBusy(true);
    setErr("");
    try {
      await api("/api/operator/shifts/start", {
        method: "POST",
        body: JSON.stringify(plazaId ? { plazaId } : {}),
      });
      await loadShift();
    } catch (e) {
      setErr(e.message);
    } finally {
      setShiftBusy(false);
    }
  };

  const endShift = async () => {
    setShiftBusy(true);
    setErr("");
    try {
      await api("/api/operator/shifts/end", { method: "POST" });
      await loadShift();
      await loadOpStats();
    } catch (e) {
      setErr(e.message);
    } finally {
      setShiftBusy(false);
    }
  };

  const charge = async (e) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    const trimmed = tagId.trim();
    if (!trimmed) {
      setErr("Tag ID is required");
      return;
    }
    if (!plazaId || !selectedPlaza) {
      setErr("Select a plaza");
      return;
    }
    setLoading(true);
    try {
      const res = await api("/api/toll/charge", {
        method: "POST",
        body: JSON.stringify({
          tagId: trimmed,
          plazaId,
          amount: selectedPlaza.tollAmount,
        }),
      });
      setMsg(`Charged ${res.amount} at ${res.plazaName}. Tx: ${res.txHash}`);
      setLastScan({
        tagId: trimmed,
        plazaName: res.plazaName,
        amount: res.amount,
        at: new Date().toISOString(),
      });
      setTagId("");
      tagRef.current?.focus();
      await loadOpStats();
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setLoading(false);
    }
  };

  const closedShifts = opStats?.shifts?.filter((s) => s.status === "CLOSED") || [];
  const bestShiftScans = closedShifts.reduce(
    (m, s) => Math.max(m, s.scansTotal || 0),
    0
  );

  return (
    <div>
      <h1>Toll booth</h1>

      {isOperator && (
        <div className="card operator-strip">
          <h2 style={{ marginTop: 0 }}>My booth (7 days)</h2>
          {statsErr ? <p className="error">{statsErr}</p> : null}
          {opStats && (
            <div className="stat-grid stat-grid-tight">
              <div className="stat-tile alt">
                <div className="stat-val">{opStats.summary?.scanCount ?? 0}</div>
                <div className="stat-lbl">Scans (7d)</div>
              </div>
              <div className="stat-tile alt">
                <div className="stat-val">
                  {Number(opStats.summary?.totalRevenue || 0).toFixed(0)}
                </div>
                <div className="stat-lbl">Toll PKR (7d)</div>
              </div>
              <div className="stat-tile alt">
                <div className="stat-val">{bestShiftScans}</div>
                <div className="stat-lbl">Best shift scans</div>
              </div>
            </div>
          )}
          <div className="shift-row">
            <div>
              <strong>Shift</strong>{" "}
              {currentShift ? (
                <span className="success">
                  OPEN — started {new Date(currentShift.startedAt).toLocaleString()}
                </span>
              ) : (
                <span className="muted">No open shift (start before charging toll)</span>
              )}
            </div>
            <div className="shift-actions">
              {!currentShift ? (
                <button type="button" disabled={shiftBusy} onClick={startShift}>
                  {shiftBusy ? "…" : "Start shift"}
                </button>
              ) : (
                <button type="button" className="secondary" disabled={shiftBusy} onClick={endShift}>
                  {shiftBusy ? "…" : "End shift"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {user?.role === "ADMIN" && (
        <p className="card muted small" style={{ padding: "0.75rem 1rem" }}>
          Admin: toll charge does not require a shift. Operators must start a shift before charging.
        </p>
      )}

      {lastScan && (
        <div className="last-scan-chip">
          Last OK: <span className="mono">{lastScan.tagId}</span> · {lastScan.plazaName} ·{" "}
          {lastScan.amount} PKR · {new Date(lastScan.at).toLocaleTimeString()}
        </div>
      )}

      <div className="card">
        <form onSubmit={charge}>
          <label htmlFor="tagId">Tag ID (scanner focus)</label>
          <input
            id="tagId"
            ref={tagRef}
            autoFocus
            value={tagId}
            onChange={(e) => setTagId(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder="TAG-XXXXXX"
            autoComplete="off"
          />
          <label htmlFor="plaza">Plaza</label>
          <select id="plaza" value={plazaId} onChange={(e) => setPlazaId(e.target.value)}>
            {plazas.map((p) => (
              <option key={p.id} value={p.id}>
                {p.plazaName} — {p.tollAmount} PKR
              </option>
            ))}
          </select>
          <button type="submit" disabled={loading}>
            {loading ? "Charging…" : "Charge toll"}
          </button>
        </form>
        <p className="muted small" style={{ marginBottom: 0 }}>
          Tip: <kbd>Enter</kbd> submits the form (scanner-friendly).
        </p>
        {msg ? <p className="success">{msg}</p> : null}
        {err ? <p className="error">{err}</p> : null}
      </div>
    </div>
  );
}

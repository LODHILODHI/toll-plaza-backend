import { useCallback, useEffect, useState } from "react";
import { api, downloadWithAuth } from "../api/client.js";

const EXPERT_LS = "tollpay_admin_expert";

function rangeFromPreset(preset) {
  const to = new Date();
  const from = new Date();
  if (preset === "today") {
    from.setHours(0, 0, 0, 0);
  } else if (preset === "7d") {
    from.setTime(to.getTime() - 7 * 86400000);
  } else if (preset === "30d") {
    from.setTime(to.getTime() - 30 * 86400000);
  } else {
    from.setTime(0);
  }
  return { from: from.toISOString(), to: to.toISOString() };
}

export default function Admin() {
  const [plazas, setPlazas] = useState([]);
  const [users, setUsers] = useState([]);
  const [tx, setTx] = useState([]);
  const [err, setErr] = useState("");
  const [newPlaza, setNewPlaza] = useState({ plazaName: "", tollAmount: "50" });
  const [edit, setEdit] = useState({});

  const [expertMode, setExpertMode] = useState(
    () => localStorage.getItem(EXPERT_LS) === "1"
  );
  const [expertTab, setExpertTab] = useState("analytics");
  const [rangePreset, setRangePreset] = useState("7d");
  const [range, setRange] = useState(() => rangeFromPreset("7d"));

  const [health, setHealth] = useState(null);
  const [stats, setStats] = useState(null);
  const [perf, setPerf] = useState(null);
  const [blocklist, setBlocklist] = useState([]);
  const [blForm, setBlForm] = useState({ kind: "TAG", value: "", reason: "" });
  const [expertLoadErr, setExpertLoadErr] = useState("");

  const reload = useCallback(async () => {
    setErr("");
    try {
      const [p, u, t] = await Promise.all([
        api("/api/admin/plazas"),
        api("/api/admin/users"),
        api("/api/admin/transactions"),
      ]);
      setPlazas(p.plazas || []);
      setUsers(u.users || []);
      setTx(t.transactions || []);
    } catch (e) {
      setErr(e.message);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  useEffect(() => {
    localStorage.setItem(EXPERT_LS, expertMode ? "1" : "0");
  }, [expertMode]);

  useEffect(() => {
    setRange(rangeFromPreset(rangePreset));
  }, [rangePreset]);

  const loadHealth = useCallback(async () => {
    try {
      const h = await api("/api/admin/system/health");
      setHealth(h);
    } catch {
      setHealth(null);
    }
  }, []);

  const loadExpertPanels = useCallback(async () => {
    if (!expertMode) return;
    setExpertLoadErr("");
    const q = new URLSearchParams();
    q.set("from", range.from);
    q.set("to", range.to);
    try {
      if (expertTab === "analytics") {
        const s = await api(`/api/admin/stats/summary?${q}`);
        setStats(s);
      } else if (expertTab === "operators") {
        const p = await api(`/api/admin/operators/performance?${q}`);
        setPerf(p);
      } else if (expertTab === "blocklist") {
        const b = await api("/api/admin/blocklist");
        setBlocklist(b.items || []);
      } else if (expertTab === "system") {
        await loadHealth();
      }
    } catch (e) {
      setExpertLoadErr(e.message);
    }
  }, [expertMode, expertTab, range.from, range.to, loadHealth]);

  useEffect(() => {
    loadExpertPanels();
  }, [loadExpertPanels]);

  useEffect(() => {
    if (expertMode) loadHealth();
  }, [expertMode, loadHealth]);

  const createPlaza = async (e) => {
    e.preventDefault();
    try {
      await api("/api/admin/plazas", {
        method: "POST",
        body: JSON.stringify({
          plazaName: newPlaza.plazaName,
          tollAmount: Number(newPlaza.tollAmount),
        }),
      });
      setNewPlaza({ plazaName: "", tollAmount: "50" });
      await reload();
    } catch (e) {
      setErr(e.message);
    }
  };

  const savePlaza = async (id) => {
    const p = plazas.find((x) => x.id === id);
    if (!p) return;
    const row = edit[id] || {
      plazaName: p.plazaName,
      tollAmount: String(p.tollAmount),
      status: p.status,
    };
    try {
      await api(`/api/admin/plazas/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          plazaName: row.plazaName,
          tollAmount: row.tollAmount !== "" ? Number(row.tollAmount) : undefined,
          status: row.status,
        }),
      });
      setEdit((prev) => {
        const n = { ...prev };
        delete n[id];
        return n;
      });
      await reload();
    } catch (e) {
      setErr(e.message);
    }
  };

  const setRole = async (userId, role) => {
    try {
      await api(`/api/admin/users/${userId}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });
      await reload();
    } catch (e) {
      setErr(e.message);
    }
  };

  const addBlock = async (e) => {
    e.preventDefault();
    setExpertLoadErr("");
    try {
      await api("/api/admin/blocklist", {
        method: "POST",
        body: JSON.stringify({
          kind: blForm.kind,
          value: blForm.value.trim(),
          reason: blForm.reason.trim() || undefined,
        }),
      });
      setBlForm({ kind: blForm.kind, value: "", reason: "" });
      const b = await api("/api/admin/blocklist");
      setBlocklist(b.items || []);
    } catch (e) {
      setExpertLoadErr(e.message);
    }
  };

  const deactivateBlock = async (id) => {
    setExpertLoadErr("");
    try {
      await api(`/api/admin/blocklist/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: false }),
      });
      const b = await api("/api/admin/blocklist");
      setBlocklist(b.items || []);
    } catch (e) {
      setExpertLoadErr(e.message);
    }
  };

  const healthOk = !!(health?.database?.ok && health?.blockchain?.ok);

  const sortedOperators =
    perf?.operators?.slice().sort((a, b) => (b.scanCount || 0) - (a.scanCount || 0)) ||
    [];

  return (
    <div>
      <h1>Admin</h1>
      {err ? <p className="error">{err}</p> : null}

      <div className="card expert-toggle-card">
        <label className="expert-toggle">
          <input
            type="checkbox"
            checked={expertMode}
            onChange={(e) => setExpertMode(e.target.checked)}
          />
          <span>
            <strong>Expert mode</strong> — analytics, operator performance, health, blocklist,
            CSV exports
          </span>
        </label>
      </div>

      {expertMode && health && (
        <div className={`health-strip ${healthOk ? "health-ok" : "health-bad"}`}>
          <strong>System</strong>
          <span>
            Database: {health.database?.ok ? "OK" : "down"} · Blockchain / RPC:{" "}
            {health.blockchain?.ok ? "OK" : "issue"}
            {health.blockchain?.rpcUrl ? (
              <span className="mono" style={{ marginLeft: "0.35rem", fontSize: "0.75rem" }}>
                {health.blockchain.rpcUrl}
              </span>
            ) : null}
          </span>
        </div>
      )}

      {expertMode && (
        <>
          <div className="expert-tabs">
            {[
              ["analytics", "Analytics"],
              ["operators", "Operators"],
              ["system", "System"],
              ["blocklist", "Blocklist"],
              ["exports", "CSV"],
              ["data", "Core data"],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={expertTab === id ? "tab-active" : "tab-inactive"}
                onClick={() => setExpertTab(id)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="card" style={{ marginBottom: "1rem" }}>
            <div className="range-row">
              <span className="range-label">Date range (stats & operators)</span>
              <select
                value={rangePreset}
                onChange={(e) => setRangePreset(e.target.value)}
                style={{ maxWidth: "200px", marginBottom: 0 }}
              >
                <option value="today">Today</option>
                <option value="7d">Last 7 days</option>
                <option value="30d">Last 30 days</option>
                <option value="all">All time</option>
              </select>
            </div>
            <p className="muted small">
              {new Date(range.from).toLocaleString()} → {new Date(range.to).toLocaleString()}
            </p>
          </div>

          {expertLoadErr ? <p className="error">{expertLoadErr}</p> : null}

          {expertTab === "analytics" && !stats && !expertLoadErr ? (
            <p className="muted">Loading analytics…</p>
          ) : null}
          {expertTab === "operators" && !perf && !expertLoadErr ? (
            <p className="muted">Loading operator performance…</p>
          ) : null}

          {expertTab === "analytics" && stats && (
            <div className="card">
              <h2 style={{ marginTop: 0 }}>Revenue snapshot</h2>
              <div className="stat-grid">
                <div className="stat-tile">
                  <div className="stat-val">{stats.tollTransactions ?? "—"}</div>
                  <div className="stat-lbl">Toll scans</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-val">{Number(stats.tollRevenue || 0).toFixed(2)}</div>
                  <div className="stat-lbl">Toll revenue</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-val">{Number(stats.rechargeTotal || 0).toFixed(2)}</div>
                  <div className="stat-lbl">Recharges</div>
                </div>
              </div>
              {stats.byPlaza?.length ? (
                <>
                  <h3>By plaza</h3>
                  <table>
                    <thead>
                      <tr>
                        <th>Plaza</th>
                        <th>Count</th>
                        <th>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.byPlaza.map((row) => (
                        <tr key={row.plazaId}>
                          <td>{row.plazaName}</td>
                          <td>{row.count}</td>
                          <td>{Number(row.totalAmount || 0).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              ) : null}
            </div>
          )}

          {expertTab === "operators" && perf && (
            <div className="card">
              <h2 style={{ marginTop: 0 }}>Operator performance</h2>
              <p className="muted small">
                Scans = toll charges linked to operator shifts in the selected range. Rows sorted
                by scans.
              </p>
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Name</th>
                    <th>CNIC</th>
                    <th>Scans</th>
                    <th>Revenue</th>
                    <th>Shifts (overlap)</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedOperators.map((o, i) => (
                    <tr key={o.id} className={i === 0 && o.scanCount > 0 ? "row-highlight" : ""}>
                      <td>{i + 1}</td>
                      <td>
                        {o.fullName}
                        {i === 0 && o.scanCount > 0 ? (
                          <span className="badge-mini" title="Top in this range">
                            {" "}
                            top
                          </span>
                        ) : null}
                      </td>
                      <td className="mono">{o.cnic}</td>
                      <td>{o.scanCount}</td>
                      <td>{Number(o.totalRevenue || 0).toFixed(2)}</td>
                      <td>{o.shifts?.length ?? 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {sortedOperators
                .filter((o) => o.shifts?.length)
                .map((o) => (
                  <details key={`d-${o.id}`} style={{ marginTop: "0.75rem" }}>
                    <summary className="mono">
                      Shifts — {o.fullName} ({o.shifts.length})
                    </summary>
                    <table className="nested-table">
                      <thead>
                        <tr>
                          <th>Start</th>
                          <th>End</th>
                          <th>Status</th>
                          <th>Scans (range)</th>
                          <th>Revenue (range)</th>
                          <th>Scans (shift total)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {o.shifts.map((s) => (
                          <tr key={s.shiftId}>
                            <td>{new Date(s.startedAt).toLocaleString()}</td>
                            <td>{s.endedAt ? new Date(s.endedAt).toLocaleString() : "—"}</td>
                            <td>{s.status}</td>
                            <td>{s.scansInRange}</td>
                            <td>{Number(s.revenueInRange || 0).toFixed(2)} PKR</td>
                            <td>{s.scansTotal}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </details>
                ))}
            </div>
          )}

          {expertTab === "system" && (
            <div className="card">
              <h2 style={{ marginTop: 0 }}>Raw health JSON</h2>
              <button type="button" className="secondary" onClick={() => loadHealth()}>
                Refresh
              </button>
              <pre className="json-block">{JSON.stringify(health, null, 2)}</pre>
            </div>
          )}

          {expertTab === "blocklist" && (
            <div className="card">
              <h2 style={{ marginTop: 0 }}>Blocklist (active)</h2>
              <form onSubmit={addBlock} className="inline-form">
                <select
                  value={blForm.kind}
                  onChange={(e) => setBlForm({ ...blForm, kind: e.target.value })}
                  style={{ maxWidth: "120px", marginBottom: 0 }}
                >
                  <option value="TAG">TAG</option>
                  <option value="CNIC">CNIC</option>
                </select>
                <input
                  placeholder="Value"
                  value={blForm.value}
                  onChange={(e) => setBlForm({ ...blForm, value: e.target.value })}
                  style={{ marginBottom: 0 }}
                  required
                />
                <input
                  placeholder="Reason (optional)"
                  value={blForm.reason}
                  onChange={(e) => setBlForm({ ...blForm, reason: e.target.value })}
                  style={{ marginBottom: 0 }}
                />
                <button type="submit">Add</button>
              </form>
              <table>
                <thead>
                  <tr>
                    <th>Kind</th>
                    <th>Value</th>
                    <th>Reason</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {blocklist.map((b) => (
                    <tr key={b.id}>
                      <td>{b.kind}</td>
                      <td className="mono">{b.value}</td>
                      <td>{b.reason || "—"}</td>
                      <td>
                        <button type="button" className="secondary" onClick={() => deactivateBlock(b.id)}>
                          Deactivate
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {expertTab === "exports" && (
            <div className="card">
              <h2 style={{ marginTop: 0 }}>Downloads</h2>
              <p className="muted small">Uses your session token — file saves in browser.</p>
              <p>
                <button
                  type="button"
                  onClick={() =>
                    downloadWithAuth("/api/admin/export/transactions", "transactions.csv")
                  }
                >
                  transactions.csv
                </button>
              </p>
              <p>
                <button
                  type="button"
                  onClick={() => downloadWithAuth("/api/admin/export/audit", "audit.csv")}
                >
                  audit.csv
                </button>
              </p>
            </div>
          )}
        </>
      )}

      {(!expertMode || expertTab === "data") && (
        <>
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Plazas</h2>
            <form onSubmit={createPlaza} style={{ marginBottom: "1rem" }}>
              <label>New plaza name</label>
              <input
                value={newPlaza.plazaName}
                onChange={(e) => setNewPlaza({ ...newPlaza, plazaName: e.target.value })}
                required
              />
              <label>Toll amount</label>
              <input
                value={newPlaza.tollAmount}
                onChange={(e) => setNewPlaza({ ...newPlaza, tollAmount: e.target.value })}
                required
              />
              <button type="submit">Add plaza</button>
            </form>
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Toll</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {plazas.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <input
                        value={edit[p.id]?.plazaName ?? p.plazaName}
                        onChange={(e) =>
                          setEdit({
                            ...edit,
                            [p.id]: {
                              plazaName: e.target.value,
                              tollAmount: edit[p.id]?.tollAmount ?? String(p.tollAmount),
                              status: edit[p.id]?.status ?? p.status,
                            },
                          })
                        }
                      />
                    </td>
                    <td>
                      <input
                        style={{ maxWidth: "100px" }}
                        value={edit[p.id]?.tollAmount ?? String(p.tollAmount)}
                        onChange={(e) =>
                          setEdit({
                            ...edit,
                            [p.id]: {
                              plazaName: edit[p.id]?.plazaName ?? p.plazaName,
                              tollAmount: e.target.value,
                              status: edit[p.id]?.status ?? p.status,
                            },
                          })
                        }
                      />
                    </td>
                    <td>
                      <select
                        value={edit[p.id]?.status ?? p.status}
                        onChange={(e) =>
                          setEdit({
                            ...edit,
                            [p.id]: {
                              plazaName: edit[p.id]?.plazaName ?? p.plazaName,
                              tollAmount: edit[p.id]?.tollAmount ?? String(p.tollAmount),
                              status: e.target.value,
                            },
                          })
                        }
                      >
                        <option value="active">active</option>
                        <option value="inactive">inactive</option>
                      </select>
                    </td>
                    <td>
                      <button type="button" onClick={() => savePlaza(p.id)}>
                        Save
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card">
            <h2 style={{ marginTop: 0 }}>Users & operators</h2>
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>CNIC</th>
                  <th>Role</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>{u.fullName}</td>
                    <td className="mono">{u.cnic}</td>
                    <td>
                      <select value={u.role} onChange={(e) => setRole(u.id, e.target.value)}>
                        <option value="USER">USER</option>
                        <option value="OPERATOR">OPERATOR</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card">
            <h2 style={{ marginTop: 0 }}>All transactions</h2>
            <table>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>User</th>
                  <th>Tag</th>
                  <th>Plaza</th>
                  <th>Amount</th>
                  <th>Hash</th>
                </tr>
              </thead>
              <tbody>
                {tx.map((t) => (
                  <tr key={t.id}>
                    <td>{new Date(t.createdAt).toLocaleString()}</td>
                    <td>{t.user?.fullName}</td>
                    <td className="mono">{t.tagId}</td>
                    <td className="mono">{t.plazaId}</td>
                    <td>{t.amount}</td>
                    <td className="mono">{t.txHash.slice(0, 12)}…</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

import { useEffect, useState } from "react";
import { api } from "../api/client.js";

export default function Admin() {
  const [plazas, setPlazas] = useState([]);
  const [users, setUsers] = useState([]);
  const [tx, setTx] = useState([]);
  const [err, setErr] = useState("");
  const [newPlaza, setNewPlaza] = useState({ plazaName: "", tollAmount: "50" });
  const [edit, setEdit] = useState({});

  const reload = async () => {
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
  };

  useEffect(() => {
    reload();
  }, []);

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

  return (
    <div>
      <h1>Admin</h1>
      {err ? <p className="error">{err}</p> : null}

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
                          tollAmount:
                            edit[p.id]?.tollAmount ?? String(p.tollAmount),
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
                          tollAmount:
                            edit[p.id]?.tollAmount ?? String(p.tollAmount),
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
                  <select
                    value={u.role}
                    onChange={(e) => setRole(u.id, e.target.value)}
                  >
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
    </div>
  );
}

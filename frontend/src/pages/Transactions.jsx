import { useEffect, useState } from "react";
import { api } from "../api/client.js";

export default function Transactions() {
  const [rows, setRows] = useState([]);
  const [err, setErr] = useState("");

  useEffect(() => {
    api("/api/transactions")
      .then((d) => setRows(d.transactions || []))
      .catch((e) => setErr(e.message));
  }, []);

  return (
    <div>
      <h1>Transactions</h1>
      <div className="card">
        {err ? <p className="error">{err}</p> : null}
        {rows.length === 0 && !err ? <p>No records.</p> : null}
        {rows.length > 0 ? (
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Type</th>
                <th>Plaza</th>
                <th>Amount</th>
                <th>Tx hash</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id}>
                  <td>{new Date(t.createdAt).toLocaleString()}</td>
                  <td>{t.kind || (t.plazaId === "RECHARGE" ? "RECHARGE" : "TOLL")}</td>
                  <td>{t.plazaName || t.plazaId}</td>
                  <td>{t.amount}</td>
                  <td className="mono" title={t.txHash}>
                    {t.txHash.slice(0, 16)}…
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </div>
    </div>
  );
}

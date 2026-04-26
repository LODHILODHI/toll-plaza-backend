import { useEffect, useRef, useState } from "react";
import { api } from "../api/client.js";

/**
 * USB QR scanner = keyboard: types Tag ID + Enter.
 * Input only holds text; charging runs in form onSubmit (backend + contract).
 */
export default function TollBooth() {
  const tagRef = useRef(null);
  const [plazas, setPlazas] = useState([]);
  const [plazaId, setPlazaId] = useState("");
  const [tagId, setTagId] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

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

  const selectedPlaza = plazas.find((p) => p.id === plazaId);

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
      setMsg(
        `Charged ${res.amount} at ${res.plazaName}. Tx: ${res.txHash}`
      );
      setTagId("");
      tagRef.current?.focus();
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1>Toll booth</h1>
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
          <select
            id="plaza"
            value={plazaId}
            onChange={(e) => setPlazaId(e.target.value)}
          >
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
        {msg ? <p className="success">{msg}</p> : null}
        {err ? <p className="error">{err}</p> : null}
      </div>
    </div>
  );
}

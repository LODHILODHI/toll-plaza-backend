import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

/** Public signup — backend forces this role; OPERATOR / ADMIN only via admin panel. */
const PUBLIC_SIGNUP_ROLE = "USER";

function homePath(role) {
  if (role === "ADMIN") return "/admin";
  if (role === "OPERATOR") return "/toll-booth";
  return "/dashboard";
}

export default function Register() {
  const { register, user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: "",
    cnic: "",
    mobile: "",
    password: "",
  });
  const [error, setError] = useState("");

  if (user) return <Navigate to={homePath(user.role)} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const u = await register({
        ...form,
        role: PUBLIC_SIGNUP_ROLE,
      });
      navigate(homePath(u.role), { replace: true });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="card">
      <h1>Register</h1>
      <p style={{ marginTop: 0, color: "#64748b" }}>
        New accounts are <strong>User</strong> only. Operator / Admin access is assigned from
        the admin panel.
      </p>
      <p style={{ marginTop: "-0.5rem", color: "#64748b", fontSize: "0.9rem" }}>
        You get a Tag ID and wallet on signup; add vehicle details on the dashboard.
      </p>
      <form onSubmit={submit}>
        <label htmlFor="fullName">Full name</label>
        <input
          id="fullName"
          value={form.fullName}
          onChange={(e) => setForm({ ...form, fullName: e.target.value })}
          required
        />
        <label htmlFor="cnic">CNIC</label>
        <input
          id="cnic"
          value={form.cnic}
          onChange={(e) => setForm({ ...form, cnic: e.target.value })}
          required
        />
        <label htmlFor="mobile">Mobile</label>
        <input
          id="mobile"
          value={form.mobile}
          onChange={(e) => setForm({ ...form, mobile: e.target.value })}
          required
        />
        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          required
        />
        {error ? <p className="error">{error}</p> : null}
        <button type="submit">Create account</button>
      </form>
      <p>
        Already have an account? <Link to="/login">Login</Link>
      </p>
    </div>
  );
}

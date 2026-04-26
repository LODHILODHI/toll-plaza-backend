import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

function homePath(role) {
  if (role === "ADMIN") return "/admin";
  if (role === "OPERATOR") return "/toll-booth";
  return "/dashboard";
}

export default function Login() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [cnic, setCnic] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  if (user) return <Navigate to={homePath(user.role)} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const u = await login(cnic, password);
      navigate(homePath(u.role), { replace: true });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="card">
      <h1>Login</h1>
      <form onSubmit={submit}>
        <label htmlFor="cnic">CNIC</label>
        <input
          id="cnic"
          value={cnic}
          onChange={(e) => setCnic(e.target.value)}
          autoComplete="username"
          required
        />
        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          required
        />
        {error ? <p className="error">{error}</p> : null}
        <button type="submit">Sign in</button>
      </form>
      <p>
        New user? <Link to="/register">Register</Link>
      </p>
    </div>
  );
}

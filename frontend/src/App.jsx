import { Routes, Route, Navigate, Link, useNavigate } from "react-router-dom";
import { useAuth } from "./context/AuthContext.jsx";
import Register from "./pages/Register.jsx";
import Login from "./pages/Login.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Wallet from "./pages/Wallet.jsx";
import Transactions from "./pages/Transactions.jsx";
import TollBooth from "./pages/TollBooth.jsx";
import Admin from "./pages/Admin.jsx";

function homePath(role) {
  if (role === "ADMIN") return "/admin";
  if (role === "OPERATOR") return "/toll-booth";
  return "/dashboard";
}

function NavBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) {
    return (
      <nav>
        <strong>TollPay</strong>
        <Link to="/login">Login</Link>
        <Link to="/register">Register</Link>
      </nav>
    );
  }

  return (
    <nav>
      <strong>TollPay</strong>
      {(user.role === "USER" || !user.role) && (
        <>
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/wallet">Wallet</Link>
          <Link to="/transactions">Transactions</Link>
        </>
      )}
      {(user.role === "OPERATOR" || user.role === "ADMIN") && (
        <Link to="/toll-booth">Toll booth</Link>
      )}
      {user.role === "ADMIN" && <Link to="/admin">Admin</Link>}
      <span style={{ marginLeft: "auto", fontSize: "0.9rem" }}>
        {user.fullName} ({user.role})
      </span>
      <button
        type="button"
        className="secondary"
        style={{ marginLeft: "0.5rem" }}
        onClick={async () => {
          await logout();
          navigate("/login");
        }}
      >
        Logout
      </button>
    </nav>
  );
}

function RequireAuth({ children, roles }) {
  const { user, ready } = useAuth();
  if (!ready) return <p>Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={homePath(user.role)} replace />;
  }
  return children;
}

export default function App() {
  return (
    <div className="layout">
      <NavBar />
      <Routes>
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />
        <Route
          path="/dashboard"
          element={
            <RequireAuth roles={["USER", "ADMIN"]}>
              <Dashboard />
            </RequireAuth>
          }
        />
        <Route
          path="/wallet"
          element={
            <RequireAuth roles={["USER", "ADMIN"]}>
              <Wallet />
            </RequireAuth>
          }
        />
        <Route
          path="/transactions"
          element={
            <RequireAuth roles={["USER", "ADMIN"]}>
              <Transactions />
            </RequireAuth>
          }
        />
        <Route
          path="/toll-booth"
          element={
            <RequireAuth roles={["OPERATOR", "ADMIN"]}>
              <TollBooth />
            </RequireAuth>
          }
        />
        <Route
          path="/admin"
          element={
            <RequireAuth roles={["ADMIN"]}>
              <Admin />
            </RequireAuth>
          }
        />
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </div>
  );
}

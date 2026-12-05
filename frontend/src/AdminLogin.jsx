import React, { useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function AdminLogin({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    try {
      const response = await fetch(`${API_URL}/api/admin/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || "Admin login failed");
        return;
      }

      localStorage.setItem("cyvoraAdminToken", data.token);
      localStorage.setItem("cyvoraAdminUser", JSON.stringify(data.user));

      onLogin();
    } catch (error) {
      setError("Cannot connect to server. Please try again.");
    }
  };

  return (
    <div className="admin-login-page">
      <div className="admin-login-card">
        <div className="admin-login-logo">CYVORA<span>.</span></div>
        <p className="admin-login-tag">ADMINISTRATION PORTAL</p>

        <h1>Admin Sign In</h1>
        <p className="admin-login-subtitle">
          Sign in to manage your CYVORA platform.
        </p>

        <form onSubmit={handleSubmit}>
          <label>Admin Email</label>
          <input
            type="email"
            placeholder="Enter admin email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <label>Password</label>
          <input
            type="password"
            placeholder="Enter admin password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          {error && <p className="admin-login-error">{error}</p>}

          <button type="submit">Sign In to Admin</button>
        </form>

        <p className="admin-login-footer">Restricted access · Authorized personnel only</p>
      </div>
    </div>
  );
}

export default AdminLogin;
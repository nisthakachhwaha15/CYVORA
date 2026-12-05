import React, { useState, useEffect } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const money = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
const when = (d) =>
  d
    ? new Date(d).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
    : "—";

const th = {
  textAlign: "left",
  padding: "12px",
  fontSize: 13,
  color: "#5b6366",
  borderBottom: "1px solid #e6e0d5",
  whiteSpace: "nowrap",
};
const td = {
  padding: "12px",
  fontSize: 14,
  borderBottom: "1px solid #f0ebe1",
  verticalAlign: "top",
};
const input = {
  padding: "10px 12px",
  fontSize: 14,
  border: "1.5px solid #d9d3c8",
  borderRadius: 8,
  minWidth: 240,
  fontFamily: "inherit",
};

const STATUS_STYLE = {
  pending: { background: "#fdf3dc", color: "#8a5a00" },
  verified: { background: "#e1f3e8", color: "#1f7a4d" },
  rejected: { background: "#fdecea", color: "#a1281c" },
};

function Badge({ status }) {
  return (
    <span
      style={{
        ...STATUS_STYLE[status],
        padding: "3px 10px",
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        textTransform: "capitalize",
      }}
    >
      {status}
    </span>
  );
}

function AdminDashboard({ onLogout }) {
  const [activeTab, setActiveTab] = useState("Overview");
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const api = async (path, options = {}) => {
    const token = localStorage.getItem("cyvoraAdminToken");
    const response = await fetch(`${API_URL}/api/admin${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await response.json().catch(() => ({}));

    if (response.status === 401 || response.status === 403) {
      if (onLogout) onLogout();
      throw new Error("Session expired. Please sign in again.");
    }
    if (!response.ok) {
      throw new Error(data.message || "Request failed");
    }
    return data;
  };

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        if (activeTab === "Overview") {
          const data = await api("/stats");
          setStats(data.stats);
          setRecent(data.recentPayments || []);
        } else if (activeTab === "Customers") {
          const data = await api("/customers");
          setCustomers(data.customers || []);
        } else if (activeTab === "Payments") {
          const query = paymentFilter === "all" ? "" : `?status=${paymentFilter}`;
          const data = await api(`/payments${query}`);
          setPayments(data.payments || []);
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    if (["Overview", "Customers", "Payments"].includes(activeTab)) {
      load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, paymentFilter]);

  const changeTab = (tab) => {
    setSearch("");
    setError("");
    setActiveTab(tab);
  };

  const updatePayment = async (payment, status) => {
    const action = status === "verified" ? "verify" : "reject";
    if (!window.confirm(`Mark this ${money(payment.amount)} payment as ${status}?\n\nUTR: ${payment.transactionId}`)) {
      return;
    }

    setBusyId(payment._id);
    try {
      const data = await api(`/payments/${payment._id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setPayments((list) =>
        list.map((p) => (p._id === payment._id ? { ...p, ...data.payment } : p))
      );
    } catch (err) {
      alert(`Could not ${action} payment: ${err.message}`);
    } finally {
      setBusyId("");
    }
  };

  const menuItems = [
    "Overview",
    "Customers",
    "Payments",
    "Consultation Bookings",
    "Service Requests",
    "Enquiries",
    "Settings",
  ];

  const q = search.trim().toLowerCase();
  const shownCustomers = customers.filter(
    (c) =>
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      (c.phone || "").includes(q)
  );
  const shownPayments = payments.filter(
    (p) =>
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.email.toLowerCase().includes(q) ||
      p.phone.includes(q) ||
      p.transactionId.toLowerCase().includes(q) ||
      p.plan.toLowerCase().includes(q)
  );

  const adminUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("cyvoraAdminUser")) || {};
    } catch {
      return {};
    }
  })();

  return (
    <div className="admin-dashboard">
      {/* SIDEBAR */}
      <aside className="admin-sidebar">
        <div className="admin-brand">
          CYVORA<span>.</span>
        </div>

        <p className="admin-label">ADMINISTRATION</p>

        <nav className="admin-nav">
          {menuItems.map((item) => (
            <button
              key={item}
              className={activeTab === item ? "active" : ""}
              onClick={() => changeTab(item)}
            >
              {item === "Overview" && "◫"}
              {item === "Customers" && "♙"}
              {item === "Payments" && "₹"}
              {item === "Consultation Bookings" && "◷"}
              {item === "Service Requests" && "▤"}
              {item === "Enquiries" && "✉"}
              {item === "Settings" && "⚙"}
              <span>{item}</span>
            </button>
          ))}
        </nav>

        <div className="admin-sidebar-bottom">
          <div className="admin-avatar">{(adminUser.name || "A")[0]}</div>
          <div>
            <strong>{adminUser.name || "Administrator"}</strong>
            <small>{adminUser.email || "CYVORA Admin"}</small>
            {onLogout && (
              <button
                onClick={onLogout}
                style={{
                  display: "block",
                  marginTop: 6,
                  background: "none",
                  border: "none",
                  color: "inherit",
                  textDecoration: "underline",
                  cursor: "pointer",
                  padding: 0,
                  fontSize: 12,
                  opacity: 0.8,
                }}
              >
                Log out
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <p className="admin-breadcrumb">CYVORA / ADMIN</p>
            <h1>{activeTab}</h1>
          </div>

          <div className="admin-top-right">
            <span className="admin-status">
              <span className="status-dot"></span>
              System Online
            </span>
          </div>
        </header>

        {error && (
          <p
            style={{
              background: "#fdecea",
              color: "#a1281c",
              padding: "10px 14px",
              borderRadius: 8,
              fontSize: 14,
            }}
          >
            {error}
          </p>
        )}

        {/* OVERVIEW */}
        {activeTab === "Overview" && (
          <>
            <div className="admin-welcome">
              <div>
                <h2>Welcome to CYVORA Admin 👋</h2>
                <p>
                  Manage your customers, payments and cybersecurity projects
                  from one place.
                </p>
              </div>
            </div>

            <section className="admin-stats">
              <div className="admin-stat-card">
                <div className="stat-top">
                  <span>Total Customers</span>
                  <div className="stat-icon teal">♙</div>
                </div>
                <h2>{stats ? stats.totalCustomers : "—"}</h2>
                <p>{stats ? `${stats.newCustomers} new this week` : "Registered accounts"}</p>
              </div>

              <div className="admin-stat-card">
                <div className="stat-top">
                  <span>Total Revenue</span>
                  <div className="stat-icon gold">₹</div>
                </div>
                <h2>{stats ? money(stats.revenue) : "—"}</h2>
                <p>{stats ? `${stats.verified} verified payments` : "Verified payments"}</p>
              </div>

              <div className="admin-stat-card">
                <div className="stat-top">
                  <span>Pending Payments</span>
                  <div className="stat-icon orange">◷</div>
                </div>
                <h2>{stats ? stats.pending : "—"}</h2>
                <p>Awaiting verification</p>
              </div>

              <div className="admin-stat-card">
                <div className="stat-top">
                  <span>Rejected Payments</span>
                  <div className="stat-icon navy">▤</div>
                </div>
                <h2>{stats ? stats.rejected : "—"}</h2>
                <p>Marked as invalid</p>
              </div>
            </section>

            <section className="admin-content-card">
              <div className="admin-card-heading">
                <h3>Recent Payments</h3>
                <span>Latest 5</span>
              </div>

              {loading && !stats ? (
                <p>Loading…</p>
              ) : recent.length === 0 ? (
                <div className="admin-empty-state">
                  <h4>No payments yet</h4>
                  <p>Submitted payments will appear here.</p>
                </div>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        <th style={th}>Customer</th>
                        <th style={th}>Plan</th>
                        <th style={th}>Amount</th>
                        <th style={th}>Status</th>
                        <th style={th}>Submitted</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recent.map((p) => (
                        <tr key={p._id}>
                          <td style={td}>{p.name}</td>
                          <td style={td}>{p.plan}</td>
                          <td style={td}>{money(p.amount)}</td>
                          <td style={td}><Badge status={p.status} /></td>
                          <td style={td}>{when(p.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}

        {/* CUSTOMERS */}
        {activeTab === "Customers" && (
          <section className="admin-content-card">
            <div className="admin-card-heading">
              <h3>Registered Customers</h3>
              <span>{shownCustomers.length} of {customers.length}</span>
            </div>

            <div style={{ marginBottom: 14 }}>
              <input
                style={input}
                placeholder="Search name, email or phone"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {loading ? (
              <p>Loading customers...</p>
            ) : shownCustomers.length === 0 ? (
              <div className="admin-empty-state">
                <h4>No customers found</h4>
                <p>Registered customer accounts will appear here.</p>
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr>
                      <th style={th}>Name</th>
                      <th style={th}>Email</th>
                      <th style={th}>Phone</th>
                      <th style={th}>Joined</th>
                      <th style={th}>Last login</th>
                      <th style={th}>Logins</th>
                      <th style={th}>Payments</th>
                      <th style={th}>Paid (verified)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shownCustomers.map((c) => (
                      <tr key={c._id}>
                        <td style={td}>{c.name}</td>
                        <td style={td}>{c.email}</td>
                        <td style={td}>{c.phone || "—"}</td>
                        <td style={td}>{when(c.createdAt)}</td>
                        <td style={td}>{when(c.lastLoginAt)}</td>
                        <td style={td}>{c.loginCount || 0}</td>
                        <td style={td}>
                          {c.paymentsCount}
                          {c.lastPlan && (
                            <div style={{ fontSize: 12, color: "#7a8184" }}>
                              Last: {c.lastPlan}
                            </div>
                          )}
                        </td>
                        <td style={td}>{money(c.totalPaid)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* PAYMENTS */}
        {activeTab === "Payments" && (
          <section className="admin-content-card">
            <div className="admin-card-heading">
              <h3>Payments</h3>
              <span>{shownPayments.length} shown</span>
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
              {["all", "pending", "verified", "rejected"].map((f) => (
                <button
                  key={f}
                  onClick={() => setPaymentFilter(f)}
                  style={{
                    padding: "8px 14px",
                    borderRadius: 999,
                    border: "1.5px solid #252A2B",
                    background: paymentFilter === f ? "#252A2B" : "transparent",
                    color: paymentFilter === f ? "#fff" : "#252A2B",
                    cursor: "pointer",
                    textTransform: "capitalize",
                    fontSize: 13,
                  }}
                >
                  {f}
                </button>
              ))}
              <input
                style={{ ...input, marginLeft: "auto" }}
                placeholder="Search name, email, phone or UTR"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {loading ? (
              <p>Loading payments...</p>
            ) : shownPayments.length === 0 ? (
              <div className="admin-empty-state">
                <h4>No payments found</h4>
                <p>Payments submitted by customers will appear here.</p>
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr>
                      <th style={th}>Submitted</th>
                      <th style={th}>Customer</th>
                      <th style={th}>Plan</th>
                      <th style={th}>Amount</th>
                      <th style={th}>UTR / Transaction ID</th>
                      <th style={th}>Status</th>
                      <th style={th}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shownPayments.map((p) => (
                      <tr key={p._id}>
                        <td style={td}>{when(p.createdAt)}</td>
                        <td style={td}>
                          <strong>{p.name}</strong>
                          <div style={{ fontSize: 12, color: "#5b6366" }}>{p.email}</div>
                          <div style={{ fontSize: 12, color: "#5b6366" }}>{p.phone}</div>
                          {p.user && (
                            <div style={{ fontSize: 12, color: "#7a8184" }}>
                              Last login: {when(p.user.lastLoginAt)}
                            </div>
                          )}
                        </td>
                        <td style={td}>{p.plan}</td>
                        <td style={td}>{money(p.amount)}</td>
                        <td style={{ ...td, fontFamily: "monospace" }}>{p.transactionId}</td>
                        <td style={td}>
                          <Badge status={p.status} />
                          {p.verifiedAt && (
                            <div style={{ fontSize: 12, color: "#7a8184", marginTop: 4 }}>
                              {when(p.verifiedAt)}
                            </div>
                          )}
                        </td>
                        <td style={td}>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            {p.status !== "verified" && (
                              <button
                                disabled={busyId === p._id}
                                onClick={() => updatePayment(p, "verified")}
                                style={{
                                  padding: "6px 12px",
                                  borderRadius: 8,
                                  border: "none",
                                  background: "#1f7a4d",
                                  color: "#fff",
                                  cursor: "pointer",
                                  fontSize: 13,
                                }}
                              >
                                Verify
                              </button>
                            )}
                            {p.status !== "rejected" && (
                              <button
                                disabled={busyId === p._id}
                                onClick={() => updatePayment(p, "rejected")}
                                style={{
                                  padding: "6px 12px",
                                  borderRadius: 8,
                                  border: "none",
                                  background: "#b3261e",
                                  color: "#fff",
                                  cursor: "pointer",
                                  fontSize: 13,
                                }}
                              >
                                Reject
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* OTHER SECTIONS */}
        {!["Overview", "Customers", "Payments"].includes(activeTab) && (
          <section className="admin-content-card admin-section-placeholder">
            <div className="empty-icon">▤</div>
            <h2>{activeTab}</h2>
            <p>The {activeTab} management section is ready for development.</p>
            <p>
              This section will display real data from your CYVORA database
              once we connect its functionality.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}

export default AdminDashboard;

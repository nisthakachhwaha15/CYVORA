import { useState } from "react";
import PaymentPage from "./PaymentPage";
import "./App.css";
import AdminDashboard from "./AdminDashboard";
import AdminLogin from "./AdminLogin";
import SecurityCheck from "./SecurityCheck";

function App() {
  const [language, setLanguage] = useState(null);
  const [screen, setScreen] = useState("auth");
  const [authMode, setAuthMode] = useState("login");
  const [selectedPlan, setSelectedPlan] = useState(null);

  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

  const postAuth = async (endpoint, payload) => {
    const response = await fetch(`${API_URL}/api/auth/${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, data };
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();

    const formData = new FormData(e.target);
    const email = formData.get("email");
    const password = formData.get("password");
    const name = formData.get("name");

    try {
      let result;

      if (authMode === "signup") {
        result = await postAuth("signup", { name, email, password });
        if (!result.ok) {
          alert(result.data.message || "Signup failed");
          return;
        }
        // signup may not return a token, so log in right away
        if (!result.data.token) {
          result = await postAuth("login", { email, password });
        }
      } else {
        result = await postAuth("login", { email, password });
      }

      if (!result.ok || !result.data.token) {
        alert(result.data.message || "Authentication failed");
        return;
      }

      localStorage.setItem("cyvoraToken", result.data.token);
      localStorage.setItem("cyvoraUser", JSON.stringify(result.data.user));
      setScreen("website");
    } catch (error) {
      alert("Cannot connect to CYVORA server. Please try again.");
      console.error(error);
    }
  };

  return (
    <div className="app">
      {!language ? (
        <div className="language-screen">
          <div className="language-card">
            <div className="logo">CYVORA<span>.</span></div>
            <p className="welcome">Namaste! Welcome to Cyvora</p>
            <h1>Security starts with<br />the right choice.</h1>
            <p className="subtitle">
              Smart cybersecurity solutions designed to protect your business,
              your digital assets and your peace of mind.
            </p>
            <div className="language-buttons">
              <button onClick={() => setLanguage("en")}>Continue in English →</button>
              <button className="secondary" onClick={() => setLanguage("hi")}>
                हिंदी में जारी रखें
              </button>
            </div>
            <p className="bottom-note">SECURE YOUR DIGITAL FUTURE</p>
          </div>
        </div>
      ) : screen === "auth" ? (
        <div className="auth-screen">
          <div className="auth-brand">
            <div className="logo">CYVORA<span>.</span></div>
            <p>Cybersecurity, made simple.</p>
          </div>

          <div className="auth-card">
            <a className="back-link" onClick={() => setLanguage(null)}>← Back</a>

            <div className="auth-heading">
              <p className="welcome">WELCOME TO CYVORA</p>
              <h1>{authMode === "login" ? "Welcome back." : "Create your account."}</h1>
              <p>
                {authMode === "login"
                  ? "Sign in to manage your security services."
                  : "Join Cyvora and secure your digital presence."}
              </p>
            </div>

            <div className="auth-tabs">
              <button
                className={authMode === "login" ? "active" : ""}
                onClick={() => setAuthMode("login")}
              >
                Sign In
              </button>
              <button
                className={authMode === "signup" ? "active" : ""}
                onClick={() => setAuthMode("signup")}
              >
                Sign Up
              </button>
            </div>

            <form onSubmit={handleAuthSubmit}>
              {authMode === "signup" && (
                <div className="input-group">
                  <label>Full Name</label>
                  <input type="text" name="name" placeholder="Enter your full name" required />
                </div>
              )}

              <div className="input-group">
                <label>Email Address</label>
                <input type="email" name="email" placeholder="you@example.com" required />
              </div>

              <div className="input-group">
                <label>Password</label>
                <input type="password" name="password" placeholder="Enter your password" required minLength={8} />
              </div>

              {authMode === "login" && (
                <div className="forgot-row">
                  <a onClick={() => alert("Password recovery will be connected later.")}>
                    Forgot password?
                  </a>
                </div>
              )}

              <button className="auth-submit" type="submit">
                {authMode === "login" ? "Sign In →" : "Create Account →"}
              </button>
            </form>

            <div className="auth-divider"><span>OR</span></div>

            <button className="google-button" onClick={() => alert("Google login will be connected later.")}>
              <span className="google-g">G</span> Continue with Google
            </button>

            <p className="auth-bottom">
              {authMode === "login" ? "New to Cyvora? " : "Already have an account? "}
              <a onClick={() => setAuthMode(authMode === "login" ? "signup" : "login")}>
                {authMode === "login" ? "Create account" : "Sign in"}
              </a>
            </p>
          </div>

          <p className="auth-footer">© 2026 CYVORA · DIGITAL SECURITY & TRUST</p>
        </div>
         ) : screen === "payment" ? (
  <PaymentPage
    plan={selectedPlan}
    onBack={() => setScreen("website")}
  />
) : screen === "adminLogin" ? (
  <AdminLogin
  onLogin={() => {
    setScreen("admin");
  }}
/>
) : screen === "admin" ? (
  <AdminDashboard
    onLogout={() => {
      localStorage.removeItem("cyvoraAdminToken");
      localStorage.removeItem("cyvoraAdminUser");
      setScreen("adminLogin");
    }}
  />
) : (
  <>
    <nav className="navbar">
      <div className="logo">CYVORA<span>.</span></div>
      <div className="nav-links">
        <a href="#about">About</a>
        <a href="#check">Free check</a>
        <a href="#services">Services</a>
        <a href="#process">How we work</a>
        <a href="#plans">Plans</a>
        <a href="#contact">Contact</a>
      </div>
      <button
        className="nav-button"
        onClick={() => {
          localStorage.removeItem("cyvoraToken");
          localStorage.removeItem("cyvoraUser");
          setScreen("auth");
        }}
      >
        Logout
      </button>
    </nav>

    <section className="hero">
      <div className="hero-content">
        <div className="badge">● CYBERSECURITY FOR EVERY BUSINESS</div>
        <h1>Your business deserves<br /><span>digital peace of mind.</span></h1>
        <p>We make cybersecurity simple, accessible and reliable. Protect your website and business with experts who speak your language.</p>
        <div className="hero-buttons">
          <a href="#plans" className="primary-button">Explore our plans →</a>
          <a href="#services" className="text-button">Discover our services ↗</a>
        </div>
      </div>
      <div className="hero-visual">
        <div className="security-card">
          <div className="shield">⬡</div>
          <p className="security-label">YOUR DIGITAL SECURITY</p>
          <h2>Protection that<br />works quietly.</h2>
          <div className="security-status"><span className="status-dot"></span> Security is a priority</div>
          <div className="card-bottom"><span>CYVORA SECURITY</span><span>01 / 04</span></div>
        </div>
        <div className="floating-tag tag-one">✦ Smart protection</div>
        <div className="floating-tag tag-two">Security · Simplified</div>
      </div>
    </section>

    <section className="intro-strip">
      <p>CYBERSECURITY SHOULD NOT BE COMPLICATED.</p>
      <h2>Good security isn't a luxury.<br />It's a business essential.</h2>
    </section>

    <SecurityCheck />

    <section className="section" id="about">
      <div className="section-label">01 — ABOUT CYVORA</div>
      <div className="about-grid">
        <h2>We believe every business deserves to feel <span>safe online.</span></h2>
        <p>Cyber threats aren't just a big-company problem. Small businesses, growing brands and independent founders need protection too. Cyvora makes cybersecurity easier to understand and easier to access, without overwhelming you with technical jargon.</p>
      </div>
    </section>

    <section className="section services-section" id="services">
      <div className="section-label">02 — WHAT WE DO</div>
      <h2>Security built around<br />your business.</h2>
      <div className="services-grid">
      {[
        ["01", "Website Security", "Identify vulnerabilities, weaknesses and risks that could affect your website."],
        ["02", "Vulnerability Assessment", "Discover potential security gaps before they become real problems."],
        ["03", "Security Fixes & Guidance", "Get actionable recommendations and support to improve your protection."],
        ["04", "Security Consultation", "Talk to us about your concerns and understand what your business needs."]
      ].map(item => (
        <div className="service-card" key={item[0]}>
          <span className="service-number">{item[0]}</span>
          <div className="service-icon">↗</div>
          <h3>{item[1]}</h3>
          <p>{item[2]}</p>
        </div>
      ))}
      </div>
    </section>

    <section className="section process-section" id="process">
      <div className="section-label">03 — OUR PROCESS</div>
      <h2>Clear steps.<br />No confusion.</h2>
      <div className="process-grid">
      {[
        ["01", "Choose your plan", "Pick the security service that suits your business."],
        ["02", "Share your details", "Tell us about your business and website."],
        ["03", "We get to work", "Our team reviews your request and begins."],
        ["04", "Get your results", "Receive findings, guidance and next steps."]
      ].map(step => (
        <div className="process-card" key={step[0]}>
          <div className="process-number">{step[0]}</div>
          <h3>{step[1]}</h3>
          <p>{step[2]}</p>
        </div>
      ))}
      </div>
    </section>

    <section className="plans-section section" id="plans">
      <div className="section-label">04 — OUR PLANS</div>
      <h2>Protection that fits<br />your needs.</h2>
      <p className="plans-subtitle">Straightforward services. Transparent pricing.</p>
      <div className="plans-grid">
      {[
        ["BASIC", "Basic Scan", "₹99", "Essential website security assessment"],
        ["POPULAR", "Standard", "₹299", "Assessment with security recommendations"],
        ["ADVANCED", "Advanced", "₹599", "Detailed assessment and expert guidance"],
        ["COMPLETE", "Premium", "₹999", "Comprehensive security support"]
      ].map((plan, i) => (
        <div className={`plan-card ${i === 1 ? "featured" : ""}`} key={plan[0]}>
          <span className="plan-tag">{plan[0]}</span>
          <h3>{plan[1]}</h3>
          <div className="plan-price">{plan[2]}<span> / service</span></div>
          <p>{plan[3]}</p>
          <button onClick={() => {
  setSelectedPlan({
    name: plan[1],
    price: plan[2],
    description: plan[3]
  });
  setScreen("payment");
}}>
  Choose plan →
</button>
        </div>
      ))}
      </div>
      <div className="free-consult">
        <div>
          <span>NEED HELP CHOOSING?</span>
          <h3>Let's talk about your security. No charge.</h3>
          <p>Book a free consultation call with us.</p>
        </div>
        <button onClick={() => alert("Consultation booking will be added next.")}>Book a free call ↗</button>
      </div>
    </section>

    <section className="contact-section" id="contact">
      <div className="section-label">05 — GET IN TOUCH</div>
      <h2>Let's make your<br />digital world safer.</h2>
      <p>Have a question or need help choosing a service? We're here to help.</p>
      <a href="mailto:support@cyvora.in" className="contact-email">support@cyvora.in ↗</a>
    </section>

    <footer className="footer">
  <div className="logo">CYVORA<span>.</span></div>
  <p>Cybersecurity, made simple.</p>
  <div>© 2026 Cyvora. All rights reserved.</div>

  <a
    className="admin-footer-link"
    onClick={() => setScreen("adminLogin")}
  >
    Admin Login
  </a>
</footer>
  </>
)}
    </div>
  );
}

export default App;
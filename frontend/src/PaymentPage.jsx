import { useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function PaymentPage({ plan, onBack }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!transactionId.trim()) {
      setError("Please enter your transaction ID.");
      return;
    }

    const token = localStorage.getItem("cyvoraToken");
    if (!token) {
      setError("Your session has expired. Please log in again.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`${API_URL}/api/payments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          plan: plan?.name,
          name,
          email,
          phone,
          transactionId,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(
          response.status === 401
            ? "Your session has expired. Please log in again."
            : data.message || "Could not submit your payment details."
        );
        return;
      }

      setDone(true);
    } catch {
      setError("Cannot connect to CYVORA server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="payment-page">
      <div className="payment-container">

        <button className="back-button" onClick={onBack}>
          ← Back to website
        </button>

        <div className="payment-header">
          <h1>Complete Your Payment</h1>
          <p>Secure your cybersecurity service with CYVORA.</p>
        </div>

        <div className="payment-grid">

          {/* Plan Details */}
          <div className="payment-card">
            <h2>Your Selected Plan</h2>

            <div className="selected-plan">
              <h3>{plan?.name}</h3>
              <h1>{plan?.price}</h1>
              <p>{plan?.description}</p>
            </div>

            <div className="payment-note">
              <p>✓ Selected service</p>
              <p>✓ One-time payment</p>
              <p>✓ Manual payment verification</p>
            </div>
          </div>

          {/* QR Payment */}
          <div className="payment-card qr-card">
            <h2>Scan & Pay</h2>
            <p>Scan the QR code using any UPI application.</p>

            <div className="qr-image-box">
              <img src="/Images/payment-qr.jpeg" alt="CYVORA Payment QR Code" />
            </div>

            <p className="qr-caption">
              Google Pay • PhonePe • Paytm • Any UPI App
            </p>
          </div>

        </div>

        {/* Payment Confirmation */}
        <div className="payment-card payment-form-card">
          {done ? (
            <div style={{ textAlign: "center", padding: "20px 0" }}>
              <h2>Thank you! ✓</h2>
              <p>
                We've received your payment details for the {plan?.name} plan.
                Our team will verify your payment and get started shortly.
              </p>
              <button className="payment-submit-button" onClick={onBack}>
                Back to website
              </button>
            </div>
          ) : (
            <>
              <h2>Confirm Your Payment</h2>
              <p>After completing your payment, fill in the details below.</p>

              <form onSubmit={handleSubmit} className="payment-form">

                <div className="form-group">
                  <label>Full Name</label>
                  <input
                    type="text"
                    placeholder="Enter your full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Email Address</label>
                  <input
                    type="email"
                    placeholder="Enter your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Phone Number</label>
                  <input
                    type="tel"
                    placeholder="Enter your phone number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>UPI Transaction ID / UTR Number</label>
                  <input
                    type="text"
                    placeholder="Enter your transaction reference"
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value)}
                    required
                  />
                </div>

                {error && (
                  <p style={{ color: "#b3261e", fontSize: 14, margin: "0 0 12px" }}>
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  className="payment-submit-button"
                  disabled={submitting}
                >
                  {submitting ? "Submitting…" : "I've Completed Payment →"}
                </button>

              </form>

              <p className="payment-disclaimer">
                Your payment will be manually verified by the CYVORA team.
              </p>
            </>
          )}
        </div>

      </div>
    </div>
  );
}

export default PaymentPage;

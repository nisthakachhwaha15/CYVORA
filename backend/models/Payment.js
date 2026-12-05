const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    plan: { type: String, required: true },
    amount: { type: Number, required: true },

    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },

    // UPI transaction ID / UTR. Unique so the same payment can't be claimed twice.
    transactionId: { type: String, required: true, unique: true, trim: true, uppercase: true },

    status: { type: String, enum: ["pending", "verified", "rejected"], default: "pending", index: true },
    adminNote: { type: String, default: "" },
    verifiedAt: { type: Date, default: null },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Payment", paymentSchema);

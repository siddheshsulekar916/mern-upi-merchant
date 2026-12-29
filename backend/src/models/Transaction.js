const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
    {
        merchantId: { type: String, required: true, default: 'MCH_DEMO_001' },
        razorpayOrderId: { type: String, required: true, index: true },
        razorpayPaymentId: { type: String, unique: true, sparse: true },
        amountPaise: { type: Number, required: true },
        currency: { type: String, default: 'INR' },
        status: {
            type: String,
            enum: ['CREATED', 'AUTHORIZED', 'CAPTURED', 'FAILED'],
            default: 'CREATED'
        },
        method: { type: String, default: 'upi' },
        latencyMs: { type: Number, default: 0 },
        errorCode: { type: String, default: null }
    },
    { timestamps: true }
);

module.exports = mongoose.model('Transaction', transactionSchema);
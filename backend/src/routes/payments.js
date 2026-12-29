const express = require('express');
const crypto = require('crypto');
const razorpay = require('../config/razorpay');
const Transaction = require('../models/Transaction');
const logger = require('../middleware/logger');

const router = express.Router();

// POST /api/payments/create-order
router.post('/create-order', async (req, res) => {
    const start = Date.now();
    try {
        const { amountInRupees, merchantId = 'MCH_DEMO_001' } = req.body;
        const amountPaise = Math.round(Number(amountInRupees) * 100);

        if (!amountPaise || amountPaise < 100) {
            return res.status(400).json({ error: 'Minimum amount is ₹1 (100 paise)' });
        }

        const order = await razorpay.orders.create({
            amount: amountPaise,
            currency: 'INR',
            receipt: `rcpt_${Date.now()}`
        });

        const latencyMs = Date.now() - start;
        await Transaction.create({
            merchantId,
            razorpayOrderId: order.id,
            amountPaise,
            status: 'CREATED',
            latencyMs
        });

        logger.info({
            event: 'ORDER_CREATED',
            orderId: order.id,
            merchantId,
            amountPaise,
            latencyMs
        });

        res.status(201).json({ order, keyId: process.env.RAZORPAY_KEY_ID });
    } catch (err) {
        logger.error({ event: 'ORDER_CREATE_FAILED', message: err.message });
        res.status(500).json({ error: 'Failed to create order' });
    }
});

// POST /api/payments/verify
router.post('/verify', async (req, res) => {
    const start = Date.now();
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

        const generatedSignature = crypto
            .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest('hex');

        if (generatedSignature !== razorpay_signature) {
            logger.warn({ event: 'SIGNATURE_MISMATCH', orderId: razorpay_order_id });
            return res.status(400).json({ verified: false, error: 'Invalid signature' });
        }

        const latencyMs = Date.now() - start;
        const tx = await Transaction.findOneAndUpdate(
            { razorpayOrderId: razorpay_order_id },
            {
                razorpayPaymentId: razorpay_payment_id,
                status: 'CAPTURED',
                latencyMs
            },
            { new: true }
        );

        logger.info({
            event: 'PAYMENT_VERIFIED',
            orderId: razorpay_order_id,
            paymentId: razorpay_payment_id,
            latencyMs
        });

        res.json({ verified: true, transaction: tx });
    } catch (err) {
        logger.error({ event: 'PAYMENT_VERIFY_ERROR', message: err.message });
        res.status(500).json({ error: 'Verification failed' });
    }
});

// GET /api/payments/recent (for Merchant Dashboard)
router.get('/recent', async (_req, res) => {
    try {
        const transactions = await Transaction.find().sort({ createdAt: -1 }).limit(20);
        res.json(transactions);
    } catch (err) {
        logger.error({ event: 'FETCH_RECENT_ERROR', message: err.message });
        res.status(500).json({ error: 'Failed to fetch transactions' });
    }
});

module.exports = router;
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const crypto = require('crypto');
const connectDB = require('./config/db');
const logger = require('./middleware/logger');
const Transaction = require('./models/Transaction');
const paymentRoutes = require('./routes/payments');

const app = express();
app.use(helmet());
app.use(cors());

// Raw body webhook BEFORE express.json()
app.post(
    '/api/webhooks/razorpay',
    express.raw({ type: 'application/json' }),
    async (req, res) => {
        const signature = req.headers['x-razorpay-signature'];
        const expected = crypto
            .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET || '')
            .update(req.body)
            .digest('hex');

        if (signature !== expected) {
            logger.warn({ event: 'WEBHOOK_INVALID_SIGNATURE' });
            return res.status(400).send('Invalid signature');
        }

        const payload = JSON.parse(req.body.toString());
        const payment = payload?.payload?.payment?.entity;

        if (payment) {
            await Transaction.findOneAndUpdate(
                { razorpayOrderId: payment.order_id },
                {
                    razorpayPaymentId: payment.id,
                    status: payload.event === 'payment.captured' ? 'CAPTURED' : 'FAILED',
                    errorCode: payment.error_code || null
                }
            );
            logger.info({
                event: 'WEBHOOK_PROCESSED',
                webhookEvent: payload.event,
                orderId: payment.order_id,
                paymentId: payment.id
            });
        }

        res.status(200).json({ status: 'ok' });
    }
);

app.use(express.json());

// DevOps Self-Healing Health Check Endpoint
app.get('/health', (_req, res) => {
    res.status(200).json({
        status: 'healthy',
        service: 'upi-merchant-backend',
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
    });
});

app.use('/api/payments', paymentRoutes);

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
    app.listen(PORT, () => {
        logger.info({ event: 'SERVER_STARTED', port: PORT });
    });
});
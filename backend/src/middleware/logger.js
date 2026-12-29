const winston = require('winston');

const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
    ),
    defaultMeta: { service: 'upi-merchant-backend' },
    transports: [
        new winston.transports.Console(),
        new winston.transports.File({ filename: 'logs/telemetry.log' })
    ]
});

module.exports = logger;
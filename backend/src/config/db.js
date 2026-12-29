const mongoose = require('mongoose');
const logger = require('../middleware/logger');

const connectDB = async () => {
    try {
        const conn = await mongoose.connect(process.env.MONGO_URI);
        logger.info({ event: 'DB_CONNECTED', host: conn.connection.host });
    } catch (err) {
        logger.error({ event: 'DB_CONNECTION_ERROR', message: err.message });
        process.exit(1);
    }
};

module.exports = connectDB;
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

/**
 * Configuración centralizada del backend.
 */
const config = {
  port: Number(process.env.PORT) || 4000,
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'artesanias_online_secreto_dev_2026',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  lockoutMinutes: Number(process.env.LOCKOUT_MINUTES) || 2,
  dbPath: process.env.DB_PATH || path.resolve(__dirname, '../../data/artesanias.db'),
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'no-reply@artesanias.bo',
  },
};

module.exports = config;

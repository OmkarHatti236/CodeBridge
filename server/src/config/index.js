import dotenv from 'dotenv';
dotenv.config();

export const config = {
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/codebridge',
  jwt: {
    secret: process.env.JWT_SECRET || 'dev_secret_change_in_production',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret_change_in_production',
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },
  openai: {
    apiKey: process.env.OPENAI_API_KEY || '',
    model: process.env.OPENAI_MODEL || 'gpt-4o',
  },
  judge0: {
    apiUrl: process.env.JUDGE0_API_URL || '',
    apiKey: process.env.JUDGE0_API_KEY || '',
  },
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
};

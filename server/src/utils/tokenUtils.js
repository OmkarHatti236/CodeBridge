import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import RefreshToken from '../models/RefreshToken.js';
import { v4 as uuidv4 } from 'uuid';

export const generateAccessToken = (userId, role) => {
  return jwt.sign({ id: userId, role }, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  });
};

export const generateRefreshToken = async (userId) => {
  const token = uuidv4();
  const expiresAt = new Date(
    Date.now() + 7 * 24 * 60 * 60 * 1000 // 7 days
  );

  await RefreshToken.create({ token, user: userId, expiresAt });
  return token;
};

export const verifyRefreshToken = async (token) => {
  const record = await RefreshToken.findOne({
    token,
    isRevoked: false,
    expiresAt: { $gt: new Date() },
  }).populate('user');

  return record;
};

export const revokeRefreshToken = async (token) => {
  await RefreshToken.findOneAndUpdate({ token }, { isRevoked: true });
};

export const revokeAllUserTokens = async (userId) => {
  await RefreshToken.updateMany({ user: userId }, { isRevoked: true });
};

export const setCookies = (res, accessToken, refreshToken) => {
  const isProduction = config.nodeEnv === 'production';

  res.cookie('accessToken', accessToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'strict' : 'lax',
    maxAge: 15 * 60 * 1000, // 15 min
  });

  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'strict' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: '/api/v1/auth',
  });
};

export const clearCookies = (res) => {
  res.clearCookie('accessToken');
  res.clearCookie('refreshToken', { path: '/api/v1/auth' });
};

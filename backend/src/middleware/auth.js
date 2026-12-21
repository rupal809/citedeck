import jwt from 'jsonwebtoken';
import { AUTH_COOKIE_NAME, env } from '../config/env.js';
import { User } from '../models/User.js';

export function signAuthCookie(res, user) {
  const token = jwt.sign(
    { sub: user._id.toString(), role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );

  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    // Cross-site Vercel -> Render HTTPS deployment requires SameSite=None + Secure in production
    sameSite: env.isProduction ? 'none' : 'lax',
    secure: env.isProduction,
    maxAge: 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: env.isProduction ? 'none' : 'lax',
    secure: env.isProduction,
    path: '/',
  });
}

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }

    const payload = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(payload.sub);
    if (!user) {
      clearAuthCookie(res);
      return res.status(401).json({ error: 'Account no longer exists. Please sign in again.' });
    }

    req.user = user;
    return next();
  } catch (err) {
    clearAuthCookie(res);
    return res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. This action requires: ${allowedRoles.join(' or ')}.`,
      });
    }
    return next();
  };
}

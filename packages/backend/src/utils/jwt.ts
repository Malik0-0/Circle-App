import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';
export const signJwt = (payload: object, options?: jwt.SignOptions) =>
  jwt.sign(payload, JWT_SECRET, { expiresIn: '7d', ...(options || {}) });

export const verifyJwt = (token: string) => {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (e) {
    return null;
  }
};
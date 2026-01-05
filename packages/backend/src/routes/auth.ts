import express from 'express';
import bcrypt from 'bcrypt';
import prisma from '../db/prisma';
import { signJwt } from '../utils/jwt';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { io } from '../index';
import { deterministicDisplayName } from '../utils/displayName';

const router = express.Router();

// POST /register;
const registerSchema = z.object({
  username: z.string().min(3),
  email: z.string().email(),
  password: z.string().min(6),
});

router.post('/register', async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const hashed = await bcrypt.hash(data.password, 10);

    const user = await prisma.user.create({
      data: {
        username: data.username,
        email: data.email,
        password: hashed,
      },
      select: { id: true, username: true, email: true, createdAt: true },
    });

    const token = signJwt({ id: user.id });

    const displayName = deterministicDisplayName(user.id, user.username);

    try {
      io.emit('user:created', {
        userId: user.id,
        username: user.username,
        fullName: null,
        photoProfile: null,
        displayName,
      });
    } catch (emitErr) {
      console.warn('[auth] emit user:created failed', emitErr);
    }

    res.json({ user: { ...user, displayName }, token });
  } catch (err: any) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {

      const target = (err.meta && (err.meta.target as string[])) ?? [];
      if (target.includes('username')) {
        return res.status(409).json({ error: 'Username already taken' });
      }
      if (target.includes('email')) {
        return res.status(409).json({ error: 'Email already registered' });
      }
      return res.status(409).json({ error: 'A record with those values already exists' });
    }

    if (err instanceof z.ZodError) {
      return res.status(400).json({ error: err.errors.map(e => e.message).join(', ') });
    }

    next(err);
  }
});

// POST /login;
const loginSchema = z.object({
  identifier: z.string().min(1),
  password: z.string().min(1),
});

router.post('/login', async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const identifier = data.identifier.trim();
    const password = data.password;

    let user: any = null;
    if (identifier.includes('@')) {
      user = await prisma.user.findUnique({
        where: { email: identifier.toLowerCase() },
      });
    }

    if (!user) {
      user = await prisma.user.findUnique({
        where: { username: identifier },
      });
    }

    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

    const token = signJwt({ id: user.id });

    const safe = {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName ?? null,
      photoProfile: user.photoProfile ?? null,
      displayName: (user.fullName && user.fullName.trim() !== '') ? user.fullName : deterministicDisplayName(user.id, user.username),
    };
    res.json({ user: safe, token });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ error: err.errors.map(e => e.message).join(', ') });
    }
    next(err);
  }
});

export default router;
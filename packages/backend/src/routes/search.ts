import express from 'express';
import { requireAuth, AuthRequest } from '../middlewares/auth.middleware';
import prisma from '../db/prisma';

const router = express.Router();

// GET /search;
router.get('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    const q = String(req.query.q ?? '').trim();
    const type = String(req.query.type ?? '').trim().toLowerCase();
    if (!q) {
      return res.status(400).json({ error: 'q (query) is required' });
    }

    const limit = Math.min(50, Number(req.query.limit ?? 20));

    if (type === 'users') {
      const users = await prisma.user.findMany({
        where: {
          OR: [
            { username: { contains: q, mode: 'insensitive' } },
            { fullName: { contains: q, mode: 'insensitive' } },
          ],
        },
        take: limit,
        select: {
          id: true,
          username: true,
          fullName: true,
          photoProfile: true,
          _count: { select: { followers: true } },
        },
        orderBy: [{ username: 'asc' }],
      });

      const mapped = users.map(u => ({
        id: u.id,
        username: u.username,
        fullName: u.fullName ?? null,
        photoProfile: u.photoProfile ?? null,
        followersCount: u._count?.followers ?? 0,
      }));

      return res.json({ users: mapped });
    }

    if (type === 'threads') {
      const threads = await prisma.thread.findMany({
        where: {
          content: { contains: q, mode: 'insensitive' },
        },
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          author: { select: { id: true, username: true, fullName: true, photoProfile: true } },
          _count: { select: { likes: true, replies: true } },
        },
      });

      const mapped = threads.map(t => ({
        id: t.id,
        content: t.content,
        image: t.image ?? null,
        imageThumb: t.imageThumb ?? null,
        likesCount: t._count?.likes ?? 0,
        repliesCount: t._count?.replies ?? 0,
        createdAt: t.createdAt,
        author: t.author ?? null,
      }));

      return res.json({ threads: mapped });
    }
    
    const [users, threads] = await Promise.all([
      prisma.user.findMany({
        where: {
          OR: [
            { username: { contains: q, mode: 'insensitive' } },
            { fullName: { contains: q, mode: 'insensitive' } },
          ],
        },
        take: Math.min(20, limit),
        select: {
          id: true,
          username: true,
          fullName: true,
          photoProfile: true,
          _count: { select: { followers: true } },
        },
        orderBy: [{ username: 'asc' }],
      }),
      prisma.thread.findMany({
        where: {
          content: { contains: q, mode: 'insensitive' },
        },
        take: Math.min(20, limit),
        orderBy: { createdAt: 'desc' },
        include: {
          author: { select: { id: true, username: true, fullName: true, photoProfile: true } },
          _count: { select: { likes: true, replies: true } },
        },
      }),
    ]);

    const um = users.map(u => ({
      id: u.id,
      username: u.username,
      fullName: u.fullName ?? null,
      photoProfile: u.photoProfile ?? null,
      followersCount: u._count?.followers ?? 0,
    }));

    const tm = threads.map(t => ({
      id: t.id,
      content: t.content,
      image: t.image ?? null,
      imageThumb: t.imageThumb ?? null,
      likesCount: t._count?.likes ?? 0,
      repliesCount: t._count?.replies ?? 0,
      createdAt: t.createdAt,
      author: t.author ?? null,
    }));

    return res.json({ users: um, threads: tm });
  } catch (err) {
    console.error('GET /api/search error', err);
    return res.status(500).json({ error: 'Search failed' });
  }
});

export default router;
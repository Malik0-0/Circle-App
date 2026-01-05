import express from 'express';
import { requireAuth, AuthRequest } from '../middlewares/auth.middleware';
import prisma from '../db/prisma';
import { cacheDel, cacheDelPattern } from '../utils/cache';
import { io } from '../index';

const router = express.Router();
// GET /follows;
router.get('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    const currentUserId = req.user.id;
    const qType = String(req.query.type ?? 'followers');
    const userIdParam = req.query.userId ? Number(req.query.userId) : undefined;
    const targetUserId = userIdParam && !isNaN(userIdParam) ? userIdParam : currentUserId;
    const limit = Math.min(200, Number(req.query.limit ?? 100));
    const offset = Math.max(0, Number(req.query.offset ?? 0));

    if (!['followers', 'following'].includes(qType)) {
      return res.status(400).json({ error: "type must be 'followers' or 'following'" });
    }

    let rows: { followerId: number; followingId: number }[] = [];

    if (qType === 'followers') {
      rows = await prisma.following.findMany({
        where: { followingId: targetUserId },
        orderBy: { createdAt: 'desc' as any },
        skip: offset,
        take: limit,
        select: { followerId: true, followingId: true },
      });
    } else {
      rows = await prisma.following.findMany({
        where: { followerId: targetUserId },
        orderBy: { createdAt: 'desc' as any },
        skip: offset,
        take: limit,
        select: { followerId: true, followingId: true },
      });
    }

    const userIds = Array.from(new Set(
      rows.map(r => (qType === 'followers' ? r.followerId : r.followingId))
    ));

    if (userIds.length === 0) {
      return res.json([]);
    }

    const users = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: {
        id: true,
        username: true,
        fullName: true,
        photoProfile: true,
        _count: { select: { followers: true, followings: true } },
      },
    });

    const userMap = new Map(users.map(u => [u.id, u]));
    const myFollowingRows = await prisma.following.findMany({
      where: { followerId: currentUserId, followingId: { in: userIds } },
      select: { followingId: true },
    });

    const myFollowingSet = new Set(myFollowingRows.map(r => r.followingId));
    const final = userIds.map(id => {
      const u = userMap.get(id);
      if (!u) return null;
      return {
        id: u.id,
        username: u.username,
        fullName: u.fullName,
        photoProfile: u.photoProfile ?? null,
        followersCount: u._count?.followers ?? 0,
        followingCount: u._count?.followings ?? 0,
        isFollowing: myFollowingSet.has(u.id),
      };
    }).filter(Boolean);

    res.json(final);
  } catch (err) {
    console.error('GET /follows error', err);
    res.status(500).json({ error: 'Failed to fetch follow list' });
  }
});

// POST /follows;
router.post('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    const followerId = req.user.id;
    const targetUserId = Number(req.body.targetUserId);
    if (!targetUserId || isNaN(targetUserId)) {
      return res.status(400).json({ error: 'targetUserId required' });
    }
    if (targetUserId === followerId) return res.status(400).json({ error: 'Cannot follow yourself' });

    const target = await prisma.user.findUnique({ where: { id: targetUserId }, select: { id: true, username: true } });
    if (!target) return res.status(404).json({ error: 'Target user not found' });

    try {
      await prisma.following.create({
        data: { followingId: targetUserId, followerId },
      });
    } catch (err: any) {
      if (err?.code !== 'P2002') throw err;
    }

    const followersCount = await prisma.following.count({ where: { followingId: targetUserId } });
    const followingCount = await prisma.following.count({ where: { followerId } });

    await cacheDel(`profile:${followerId}`);
    await cacheDel(`profile:username:${req.user.username ?? ''}`);
    await cacheDel(`profile:${targetUserId}`);
    await cacheDel(`profile:username:${target.username}`);
    await cacheDelPattern('suggestions:*');

    try {
      io.emit('user:follow', { action: 'followed', followerId, targetUserId, followersCount, followingCount });
      io.emit('suggestions:changed', { reason: 'follow_change', followerId, targetUserId });

    } catch (emitErr) {
      console.warn('[follows] socket emit failed', emitErr);
    }

    res.json({ success: true, following: true, followersCount, followingCount });
  } catch (err) {
    console.error('POST /follows error', err);
    res.status(500).json({ error: 'Failed to follow user' });
  }
});

// DELETE /follows/:targetUserId
router.delete('/:targetUserId', requireAuth, async (req: AuthRequest, res) => {
  try {
    const followerId = req.user.id;
    const targetUserId = Number(req.params.targetUserId);
    if (!targetUserId || isNaN(targetUserId)) return res.status(400).json({ error: 'Invalid targetUserId' });
    if (targetUserId === followerId) return res.status(400).json({ error: 'Cannot unfollow yourself' });

    const target = await prisma.user.findUnique({ where: { id: targetUserId }, select: { id: true, username: true } });
    if (!target) return res.status(404).json({ error: 'Target user not found' });

    await prisma.following.deleteMany({ where: { followingId: targetUserId, followerId } });

    const followersCount = await prisma.following.count({ where: { followingId: targetUserId } });
    const followingCount = await prisma.following.count({ where: { followerId } });

    await cacheDel(`profile:${followerId}`);
    await cacheDel(`profile:username:${req.user.username ?? ''}`);
    await cacheDel(`profile:${targetUserId}`);
    await cacheDel(`profile:username:${target.username}`);
    await cacheDelPattern('suggestions:*');

    try {
      io.emit('user:follow', { action: 'unfollowed', followerId, targetUserId, followersCount, followingCount });
      io.emit('suggestions:changed', { reason: 'follow_change', followerId, targetUserId });
    } catch (emitErr) {
      console.warn('[follows] socket emit failed', emitErr);
    }

    res.json({ success: true, following: false, followersCount, followingCount });
  } catch (err) {
    console.error('DELETE /follows/:targetUserId error', err);
    res.status(500).json({ error: 'Failed to unfollow user' });
  }
});

export default router;
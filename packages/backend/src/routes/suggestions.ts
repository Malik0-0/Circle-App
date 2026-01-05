import express from 'express';
import { requireAuth, AuthRequest } from '../middlewares/auth.middleware';
import prisma from '../db/prisma';
import { cacheGet, cacheSet } from '../utils/cache';
import { deterministicDisplayName } from '../utils/displayName';

const router = express.Router();

// GET /suggestions?limit=5
router.get('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.user.id;
    const limit = Math.min(50, Number(req.query.limit || 5));

    const cacheKey = `suggestions:${userId}:limit:${limit}`;
    const cached = await cacheGet(cacheKey);
    if (cached) return res.json(cached);

    // current user is following
    const myFollowingRows = await prisma.following.findMany({
      where: { followerId: userId },
      select: { followingId: true },
    });
    const myFollowingIds = myFollowingRows.map(r => r.followingId);

    let candidateIds: number[] = [];

    if (myFollowingIds.length > 0) {
      // 2nd-degree user
      const secondDegreeRows = await prisma.following.findMany({
        where: { followerId: { in: myFollowingIds } },
        select: { followingId: true },
        take: 1000,
      });

      const secondDegreeIds = secondDegreeRows.map(r => r.followingId);

      // filter out self and users we already follow
      const filtered = Array.from(new Set(secondDegreeIds)).filter(
        id => id !== userId && !myFollowingIds.includes(id)
      );

      candidateIds = filtered.slice(0, limit);
    }

    const suggestions: any[] = [];

    // user details given ids
    async function fetchUsersByIds(ids: number[]) {
      if (ids.length === 0) return [];
      const users = await prisma.user.findMany({
        where: { id: { in: ids } },
        select: {
          id: true,
          username: true,
          fullName: true,
          photoProfile: true,
          _count: { select: { followers: true } },
        },
      });
      const map = new Map(users.map(u => [u.id, u]));
      return ids.map(id => map.get(id)).filter(Boolean) as any[];
    }

    // second-degree candidates
    if (candidateIds.length > 0) {
      const users = await fetchUsersByIds(candidateIds.slice(0, limit));
      for (const u of users) {
        const displayName = (u.fullName && String(u.fullName).trim() !== '') ? u.fullName : deterministicDisplayName(u.id, u.username);
        suggestions.push({
          id: u.id,
          name: displayName,
          handle: u.username,
          photoProfile: u.photoProfile ?? null,
          followersCount: u._count?.followers ?? 0,
          following: myFollowingIds.includes(u.id),
          displayName,
        });
      }
    }

    // fallback to popular users (by follower count)
    if (suggestions.length < limit) {
      const excludedIds = new Set([userId, ...myFollowingIds, ...candidateIds]);
      const remaining = limit - suggestions.length;

      const popular = await prisma.user.findMany({
        where: { id: { notIn: Array.from(excludedIds) } },
        take: remaining,
        orderBy: { followers: { _count: 'desc' } as any },
        select: {
          id: true,
          username: true,
          fullName: true,
          photoProfile: true,
          _count: { select: { followers: true } },
        },
      });

      for (const u of popular) {
        const displayName = (u.fullName && String(u.fullName).trim() !== '') ? u.fullName : deterministicDisplayName(u.id, u.username);
        suggestions.push({
          id: u.id,
          name: displayName,
          handle: u.username,
          photoProfile: u.photoProfile ?? null,
          followersCount: u._count?.followers ?? 0,
          following: myFollowingIds.includes(u.id),
          displayName,
        });
      }
    }

    const final = suggestions.slice(0, limit);

    await cacheSet(cacheKey, final, 60);
    res.json(final);
  } catch (err) {
    console.error('GET /suggestions error', err);
    res.status(500).json({ error: 'Failed to fetch suggestions' });
  }
});

export default router;
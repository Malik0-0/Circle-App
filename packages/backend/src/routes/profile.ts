import express from 'express';
import { requireAuth, AuthRequest } from '../middlewares/auth.middleware';
import prisma from '../db/prisma';
import multer from 'multer';
import { createClient } from '@supabase/supabase-js';
import { v4 as uuidv4 } from 'uuid';
import { cacheGet, cacheSet, cacheDel, cacheDelPattern } from '../utils/cache';
import { io } from "../index";
import { deterministicDisplayName } from '../utils/displayName';

const router = express.Router();

// multer memory
const upload = multer({ storage: multer.memoryStorage() });

// supabase
const SUPABASE_URL = process.env.SUPABASE_URL!;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const PROFILE_BUCKET = process.env.SUPABASE_PROFILE_BUCKET!;

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});

async function uploadAvatar(buffer: Buffer, mime: string) {
  const ext = mime.includes('png') ? 'png' :
    mime.includes('jpeg') || mime.includes('jpg') ? 'jpg' :
      'webp';

  const path = `avatars/${uuidv4()}.${ext}`;

  const { error } = await supabase.storage.from(PROFILE_BUCKET)
    .upload(path, buffer, { contentType: mime });

  if (error) throw error;

  const { data } = supabase.storage.from(PROFILE_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

// GET /profile/me
router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  const userId = req.user.id;

  const cacheKey = `profile:${userId}`;
  const cached = await cacheGet(cacheKey);
  if (cached) return res.json(cached);

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      username: true,
      fullName: true,
      bio: true,
      photoProfile: true,
      banner: true
    }
  });

  if (!user) return res.status(404).json({ error: 'User not found' });

  const followersCount = await prisma.following.count({
    where: { followingId: userId }
  });

  const followingCount = await prisma.following.count({
    where: { followerId: userId }
  });

  const displayName = (user.fullName && user.fullName.trim() !== '') ? user.fullName : deterministicDisplayName(user.id, user.username);

  const result = {
    ...user,
    followersCount,
    followingCount,
    displayName
  };

  await cacheSet(cacheKey, result, 60);
  res.json(result);
});

// GET /profile/:username
router.get('/:username', requireAuth, async (req: AuthRequest, res) => {
  const username = req.params.username;
  const cacheKey = `profile:username:${username}`;
  const cached = await cacheGet(cacheKey);
  if (cached) return res.json(cached);

  const user = await prisma.user.findUnique({
    where: { username },
    select: {
      id: true,
      username: true,
      fullName: true,
      bio: true,
      photoProfile: true,
      banner: true
    }
  });

  if (!user) return res.status(404).json({ error: 'User not found' });

  const followersCount = await prisma.following.count({
    where: { followingId: user.id }
  });

  const followingCount = await prisma.following.count({
    where: { followerId: user.id }
  });

  const isFollowing = await prisma.following.count({
    where: { followerId: req.user.id, followingId: user.id }
  }).then(c => c > 0);

  const displayName = (user.fullName && user.fullName.trim() !== '') ? user.fullName : deterministicDisplayName(user.id, user.username);

  const result = {
    ...user,
    followersCount,
    followingCount,
    isFollowing,
    displayName
  };

  await cacheSet(cacheKey, result, 60);
  res.json(result);
});

// PUT /profile
router.put('/', requireAuth, upload.fields([{ name: 'avatar', maxCount: 1 }, { name: 'banner', maxCount: 1 }]), async (req: AuthRequest, res) => {
  const userId = req.user.id;
  const { username, fullName, bio } = req.body;

  let avatarUrl: string | undefined;
  let bannerUrl: string | undefined;

  try {
    if (req.files && (req.files as any).avatar?.[0]) {
      const file = (req.files as any).avatar[0];
      avatarUrl = await uploadAvatar(file.buffer, file.mimetype);
    }

    if (req.files && (req.files as any).banner?.[0]) {
      const file = (req.files as any).banner[0];
      const ext = file.mimetype.includes('png') ? 'png' : (file.mimetype.includes('jpeg') ? 'jpg' : 'webp');
      const path = `banners/${uuidv4()}.${ext}`;
      const { error } = await supabase.storage.from(PROFILE_BUCKET).upload(path, file.buffer, { contentType: file.mimetype });
      if (error) throw error;
      const { data } = supabase.storage.from(PROFILE_BUCKET).getPublicUrl(path);
      bannerUrl = data.publicUrl;
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        username,
        fullName,
        bio,
        photoProfile: avatarUrl ?? undefined,
        banner: bannerUrl ?? undefined,
      },
      select: {
        id: true,
        username: true,
        fullName: true,
        bio: true,
        photoProfile: true,
        banner: true,
      }
    });

    const followersCount = await prisma.following.count({ where: { followingId: updated.id } });
    const followingCount = await prisma.following.count({ where: { followerId: updated.id } });

    await cacheDel(`profile:${userId}`);
    await cacheDel(`profile:username:${updated.username}`);
    await cacheDelPattern('suggestions:*');

    try {
      io.emit('user:profileUpdated', {
        userId: updated.id,
        username: updated.username,
        fullName: updated.fullName,
        bio: updated.bio,
        photoProfile: updated.photoProfile,
        banner: updated.banner,
        followersCount,
        followingCount,
        displayName: (updated.fullName && updated.fullName.trim() !== '') ? updated.fullName : deterministicDisplayName(updated.id, updated.username),
      });
    } catch (emitErr) {
      console.warn('[profile] emit profileUpdated failed', emitErr);
    }

    res.json(updated);
  } catch (err: any) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'Username already taken' });
    }
    console.error(err);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

export default router;
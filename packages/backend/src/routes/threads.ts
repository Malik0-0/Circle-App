import express from 'express';
import prisma from '../db/prisma';
import { requireAuth, AuthRequest } from '../middlewares/auth.middleware';
import multer from 'multer';
import { createClient } from '@supabase/supabase-js';
import { v4 as uuidv4 } from 'uuid';
import sharp from 'sharp';
import { imageQueue } from '../queues/image.queue';
import { io } from "../index";

const router = express.Router();

// multer memory storage
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

// create supabase client (server side)
const SUPABASE_URL = process.env.SUPABASE_URL!;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment');
}
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const bucketName: string = process.env.SUPABASE_THREADS_BUCKET as string;
if (!bucketName) {
  throw new Error("Missing SUPABASE_THREADS_BUCKET environment variable");
}

async function uploadAndUrl(objectPath: string, buffer: Buffer, contentType: string) {
  const { error } = await supabase.storage
    .from(bucketName)
    .upload(objectPath, buffer, { contentType, upsert: false });

  if (error) throw error;

  const { data } = supabase.storage.from(bucketName).getPublicUrl(objectPath);
  return data.publicUrl;
}

// GET /threads;
router.get('/', requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const userId = req.user.id;
    const onlyFollowing = String(req.query.following) === 'true';
    const rawUserId = req.query.userId;
    const userIdParam = rawUserId ? Number(rawUserId) : NaN;
    const where: any = {};
    if (!Number.isNaN(userIdParam)) {
      where.createdBy = userIdParam;
    }

    let whereClause: any = {};
    if (onlyFollowing) {
      const followingRows = await prisma.following.findMany({
        where: { followerId: userId },
        select: { followingId: true },
      });
      const followingIds = followingRows.map(r => r.followingId);
      const ids = Array.from(new Set([userId, ...followingIds]));
      if (ids.length === 0) {
        return res.json({ threads: [] });
      }
      whereClause = { createdBy: { in: ids } };
    }

    const finalWhere = {
      ...(where || {}),
      ...(onlyFollowing ? whereClause : {}),
    };

    const threads = await prisma.thread.findMany({
      where: finalWhere,
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        author: {
          select: { id: true, username: true, fullName: true, photoProfile: true },
        },
        _count: {
          select: { likes: true, replies: true },
        },
        likes: {
          where: { userId },
          select: { id: true },
        },
      },
    });


    const transformed = threads.map(t => ({
      ...t,
      likesCount: t._count.likes,
      repliesCount: t._count.replies,
      isLiked: t.likes.length > 0,
    }));

    res.json({ threads: transformed });
  } catch (err) {
    next(err);
  }
});

// POST /threads;
router.post('/', requireAuth, upload.single('image'), async (req: AuthRequest, res, next) => {
  try {
    const { content } = req.body;
    const clientSocketId = (req.body && req.body.socketId) || req.headers['x-socket-id'] || undefined;

    if (!content || typeof content !== 'string') {
      return res.status(400).json({ error: 'Content required' });
    }

    const file = req.file;

    let imageUrl: string | null = null;
    let quickThumbUrl: string | null = null;
    let origObjectPath: string | null = null;
    let quickThumbPath: string | null = null;

    if (file) {
      const ext = file.originalname.includes('.')
        ? file.originalname.split('.').pop()
        : 'bin';
      const origName = `originals/${uuidv4()}.${ext}`;
      const quickThumbName = `thumbs/${uuidv4()}-sm.webp`;

      origObjectPath = origName;
      quickThumbPath = quickThumbName;

      try {
        imageUrl = await uploadAndUrl(origName, file.buffer, file.mimetype);

        const quickThumb = await sharp(file.buffer)
          .resize({ width: 300, fit: 'inside' })
          .webp({ quality: 60 })
          .toBuffer();

        quickThumbUrl = await uploadAndUrl(
          quickThumbName,
          quickThumb,
          'image/webp'
        );
      } catch (err) {
        console.error('[threads] quick upload failed:', err);
      }
    }

    const thread = await prisma.thread.create({
      data: {
        content,
        image: imageUrl ?? undefined,
        imageThumb: quickThumbUrl ?? undefined,
        createdBy: req.user.id,
      },
      include: {
        author: {
          select: { id: true, username: true, fullName: true, photoProfile: true },
        },
      },
    });

    if (origObjectPath) {
      await imageQueue.add(
        'postprocess',
        {
          threadId: thread.id,
          bucket: bucketName,
          objectPath: origObjectPath,
          currentSmallThumb: quickThumbPath,
        },
        {
          attempts: 3,
          backoff: { type: 'exponential', delay: 2000 },
          removeOnComplete: true,
          removeOnFail: false,
        }
      );
    }

    console.log('[threads] created thread & enqueued job', { threadId: thread.id });
    console.log('[threads] new thread created', { threadId: thread.id, clientSocketId });

    try {
      if (clientSocketId) {
        try {
          if (typeof io.except === 'function') {
            io.except(clientSocketId).emit('thread:new', thread);
          } else {
            const senderSocket = io.sockets.sockets.get(clientSocketId);
            if (senderSocket) {
              senderSocket.broadcast.emit('thread:new', thread);
            } else {
              io.emit('thread:new', thread);
            }
          }
        } catch (innerErr) {
          console.warn('[threads] emit-except failed, falling back to io.emit', innerErr);
          io.emit('thread:new', thread);
        }
      } else {
        io.emit('thread:new', thread);
      }
    } catch (err) {
      console.error('[threads] emit error', err);
    }

    res.json({ thread });

  } catch (err) {
    console.error('[threads] error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /threads/:id;
router.get('/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  try {
    const t = await prisma.thread.findUnique({
      where: { id },
      include: {
        author: { select: { id: true, username: true, fullName: true, photoProfile: true } },
        _count: { select: { likes: true, replies: true } },
        likes: { where: { userId: req.user.id }, select: { id: true } },
      },
    });
    if (!t) return res.status(404).json({ error: 'Not found' });

    const transformed = {
      ...t,
      likesCount: t._count.likes,
      repliesCount: t._count.replies,
      isLiked: t.likes.length > 0,
    };

    res.json({ thread: transformed });
  } catch (err) {
    console.error('GET /threads/:id error', err);
    res.status(500).json({ error: 'Failed to fetch thread' });
  }
});

// GET /:id/replies;
router.get('/:id/replies', requireAuth, async (req: AuthRequest, res) => {
  const threadId = Number(req.params.id);
  try {
    const replies = await prisma.reply.findMany({
      where: { threadId },
      orderBy: { createdAt: 'desc' },
      include: { author: { select: { id: true, username: true, photoProfile: true } } },
      take: 100,
    });
    res.json({ replies });

  } catch (err) {
    console.error('GET /threads/:id/replies error', err);
    res.status(500).json({ error: 'Failed to fetch replies' });
  }
});

// POST /:id/replies;
router.post('/:id/replies', requireAuth, async (req: AuthRequest, res) => {
  const threadId = Number(req.params.id);
  const userId = req.user.id;
  const { content, tempId } = req.body;

  if (!content || typeof content !== 'string') {
    return res.status(400).json({ error: 'Content required' });
  }

  try {
    const reply = await prisma.reply.create({
      data: {
        threadId,
        userId,
        content,
        createdBy: userId,
      },
      include: {
        author: { select: { id: true, username: true, photoProfile: true } },
      },
    });

    const responseReply = { ...reply, tempId: tempId ?? undefined };

    res.json({ reply: responseReply });

    const clientSocketId = req.headers['x-socket-id'] || req.body?.socketId || undefined;
    try {
      if (clientSocketId) {
        if (typeof io.except === 'function') {
          io.except(clientSocketId).emit('reply:new', responseReply);
        } else {
          const senderSocket = io.sockets.sockets.get(clientSocketId as string);
          if (senderSocket) {
            senderSocket.broadcast.emit('reply:new', responseReply);
          } else {
            io.emit('reply:new', responseReply);
          }
        }
      } else {
        io.emit('reply:new', responseReply);
      }
    } catch (emitErr) {
      console.error('[threads] reply emit error', emitErr);
    }

  } catch (err) {
    console.error('POST /threads/:id/replies error', err);
    res.status(500).json({ error: 'Failed to post reply' });
  }
});

// GET /:id/like;
router.post('/:id/like', requireAuth, async (req: AuthRequest, res) => {
  const threadId = Number(req.params.id);
  const userId = req.user.id;

  try {
    const like = await prisma.like.create({
      data: {
        userId,
        threadId,
        createdBy: userId,
      }
    });

    const likesCount = await prisma.like.count({ where: { threadId } });

    res.json({ ok: true, like, likesCount });
    try {
      io.emit("thread:like", { threadId, likesCount, userId, action: 'added' });
    } catch (err) {
      console.error('[threads] emit thread:like error', err);
    }
  } catch (err: any) {
    if (err?.code === 'P2002') {
      return res.status(409).json({ error: 'Already liked' });
    }
    console.error(err);
    res.status(500).json({ error: 'Failed to like' });
  }
});

// DELETE /:id/like;
router.delete('/:id/like', requireAuth, async (req: AuthRequest, res) => {
  const threadId = Number(req.params.id);
  const userId = req.user.id;

  try {
    await prisma.like.deleteMany({ where: { threadId, userId } });
    const likesCount = await prisma.like.count({ where: { threadId } });
    res.json({ ok: true, likesCount });
    try {
      io.emit("thread:like", { threadId, likesCount, userId, action: 'removed' });
    } catch (err) {
      console.error('[threads] emit thread:like error', err);
    }

  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: 'Failed to remove like' });
  }
});

export default router;
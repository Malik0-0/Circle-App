import { Worker } from 'bullmq';
import IORedis from 'ioredis';
import sharp from 'sharp';
import { createClient } from '@supabase/supabase-js';
import prisma from '../db/prisma';
import { v4 as uuidv4 } from 'uuid';
import { io as clientIo, Socket } from 'socket.io-client';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const connection = new IORedis(REDIS_URL, {
  maxRetriesPerRequest: null,
});

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false } }
);

console.log('[worker] image-processing worker started');

const SOCKET_SERVER = process.env.SOCKET_SERVER_URL || `http://localhost:${process.env.PORT || 5000}`;
const socket: Socket = clientIo(SOCKET_SERVER, {
  reconnectionAttempts: 10,
  transports: ['websocket', 'polling'],
});

socket.on('connect', () => {
  console.log('[worker] connected to socket server as client', socket.id);
});
socket.on('connect_error', (err) => {
  console.warn('[worker] connect_error', err.message);
});

new Worker(
  'image-processing',
  async (job) => {
    const { threadId, bucket, objectPath } = job.data;

    console.log(`[worker] job received for thread ${threadId}`, { objectPath });

    const { data: fileData, error: dlErr } = await supabase.storage
      .from(bucket)
      .download(objectPath);

    if (dlErr || !fileData) {
      console.error('[worker] download failed', dlErr);
      throw dlErr;
    }

    const buffer = Buffer.from(await fileData.arrayBuffer());

    const mediumBuf = await sharp(buffer)
      .resize({ width: 800, fit: 'inside' })
      .webp({ quality: 80 })
      .toBuffer();

    const largeBuf = await sharp(buffer)
      .resize({ width: 1200, fit: 'inside' })
      .webp({ quality: 85 })
      .toBuffer();

    const mediumPath = `thumbs/${uuidv4()}-md.webp`;
    const largePath = `thumbs/${uuidv4()}-lg.webp`;

    const upload = async (path: string, buf: Buffer) => {
      const { error } = await supabase.storage.from(bucket).upload(path, buf, {
        contentType: 'image/webp',
        upsert: false,
      });
      if (error) throw error;

      const { data } = supabase.storage.from(bucket).getPublicUrl(path);
      return data.publicUrl;
    };

    const mediumUrl = await upload(mediumPath, mediumBuf);
    const largeUrl = await upload(largePath, largeBuf);

    console.log('[worker] Uploaded medium & large thumbnails', { mediumUrl, largeUrl });

    await prisma.thread.update({
      where: { id: threadId },
      data: { imageThumb: mediumUrl },
    });

    socket.emit("thread:thumbUpdated", {
      threadId,
      imageThumb: mediumUrl,
    });

    console.log(`[worker] DONE thread ${threadId} — final thumb updated`);
    return { mediumUrl, largeUrl };
  },
  {
    connection,
    concurrency: 2,
  }
);

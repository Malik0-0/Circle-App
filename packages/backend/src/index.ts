import 'dotenv/config';
import { app } from './app';
import initSocket from './utils/initSocket';
import { Server } from 'socket.io';
import http from 'http';

const PORT = Number(process.env.PORT || 4000);
const server = http.createServer(app);

export const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_ORIGIN || "http://localhost:3000",
    credentials: true,
  },
});

initSocket(io);

server.listen(PORT, () => {
  console.log(`Backend listening on http://localhost:${PORT}`);
});

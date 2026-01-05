import { Server } from "socket.io";

export default function initSocket(io: Server) {
  io.on("connection", (socket) => {
    console.log("WebSocket client connected:", socket.id);

    socket.on("join:thread", (threadId: number) => {
      socket.join(`thread:${threadId}`);
    });

    socket.on("disconnect", () => {
      console.log("Client disconnected:", socket.id);
    });
  });
}

import { io } from "socket.io-client";

export const socket = io("http://localhost:4000", {
  withCredentials: true,
  transports: ['websocket', 'polling'],
});

socket.on("connect", () => {
  console.log("socket connected:", socket.id);
});
socket.on("connect_error", (err) => {
  console.warn("socket connect_error", err);
});

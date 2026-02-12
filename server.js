const path = require("path");
const http = require("http");
const express = require("express");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname)));

const connectedUsers = new Map();

io.on("connection", (socket) => {
  socket.on("joinRoom", ({ username, room }) => {
    const safeUsername = String(username || "Guest").trim().slice(0, 24) || "Guest";
    const safeRoom = String(room || "general").trim().slice(0, 24) || "general";

    socket.join(safeRoom);
    connectedUsers.set(socket.id, { username: safeUsername, room: safeRoom });

    socket.emit("systemMessage", {
      text: `You joined #${safeRoom} as ${safeUsername}.`
    });

    socket.to(safeRoom).emit("systemMessage", {
      text: `${safeUsername} joined the room.`
    });

    const roomSize = io.sockets.adapter.rooms.get(safeRoom)?.size || 0;
    io.to(safeRoom).emit("roomCount", roomSize);
  });

  socket.on("chatMessage", (text) => {
    const user = connectedUsers.get(socket.id);
    if (!user) {
      return;
    }

    const message = String(text || "").trim();
    if (!message) {
      return;
    }

    io.to(user.room).emit("chatMessage", {
      username: user.username,
      text: message.slice(0, 1000),
      timestamp: new Date().toISOString()
    });
  });

  socket.on("disconnect", () => {
    const user = connectedUsers.get(socket.id);
    if (!user) {
      return;
    }

    connectedUsers.delete(socket.id);

    socket.to(user.room).emit("systemMessage", {
      text: `${user.username} left the room.`
    });

    const roomSize = io.sockets.adapter.rooms.get(user.room)?.size || 0;
    io.to(user.room).emit("roomCount", roomSize);
  });
});

server.listen(PORT, () => {
  console.log(`Chat room running at http://localhost:${PORT}`);
});
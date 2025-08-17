import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import morgan from 'morgan';
import dotenv from 'dotenv';
dotenv.config();
const app = express();
app.use(cors());
app.use(morgan('dev'));
app.use(express.json());
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

// Simple health check
app.get('/', (req, res) => res.json({ status: 'ok', service: 'chat-realtime' }));

// In-memory rooms & users (for demo). In production use Redis.
const users = new Map(); // socketId -> { userId, username, room }

io.on('connection', (socket) => {
  console.log('Socket connected', socket.id);
  socket.on('joinRoom', ({ userId, username, room }) => {
    users.set(socket.id, { userId, username, room });
    socket.join(room);
    socket.to(room).emit('systemMessage', { message: `${username} joined the room` });
    io.in(room).emit('roomUsers', Array.from(users.values()).filter(u => u.room === room));
  });

  socket.on('message', (payload) => {
    // payload: { room, content, replyTo }
    io.in(payload.room).emit('message', { ...payload, createdAt: new Date() });
  });

  socket.on('typing', ({ room, username, isTyping }) => {
    socket.to(room).emit('typing', { username, isTyping });
  });

  socket.on('disconnect', () => {
    const u = users.get(socket.id);
    if (u) {
      users.delete(socket.id);
      socket.to(u.room).emit('systemMessage', { message: `${u.username} left the room` });
      io.in(u.room).emit('roomUsers', Array.from(users.values()).filter(x => x.room === u.room));
    }
  });
});

const PORT = process.env.PORT || 6000;
server.listen(PORT, () => console.log(`Chat server listening on ${PORT}`));

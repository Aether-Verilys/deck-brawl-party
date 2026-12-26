import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import { GameRoom } from './gameRoom.js';
import { PHYSICS } from '../shared/constants.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

const rooms = new Map();
const socketRoom = new Map();

function genRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? genRoomCode() : code;
}

function getOrCreateRoom(code, hostId) {
  const upper = (code || '').toUpperCase().trim();
  if (rooms.has(upper)) return rooms.get(upper);
  const room = new GameRoom(
    upper || genRoomCode(),
    hostId,
    (roomCode, snap) => io.to(roomCode).emit('state', snap),
    (roomCode, event, payload) => io.to(roomCode).emit('event', { type: event, payload })
  );
  rooms.set(room.code, room);
  return room;
}

// Serve production Vite build
const distDir = path.join(ROOT, 'dist');
app.use(express.static(distDir));
app.get('/api/health', (req, res) => {
  res.json({ ok: true, rooms: rooms.size });
});
app.get('*', (req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

io.on('connection', (socket) => {
  const leaveCurrentRoom = () => {
    const code = socketRoom.get(socket.id);
    if (!code) return;
    socket.leave(code);
    socketRoom.delete(socket.id);
    const room = rooms.get(code);
    if (room) {
      room.removeHuman(socket.id);
      if (room.getHumanCount() === 0) {
        rooms.delete(code);
      } else {
        io.to(code).emit('state', room.getSnapshot());
      }
    }
  };

  socket.on('create_room', (data, cb) => {
    leaveCurrentRoom();
    const code = genRoomCode();
    const room = getOrCreateRoom(code, socket.id);
    const player = room.addHuman(socket.id, data?.name, data?.color, data?.hat);
    if (!player) {
      cb?.({ ok: false, error: '房间已满' });
      return;
    }
    socket.join(code);
    socketRoom.set(socket.id, code);
    cb?.({ ok: true, code, playerId: socket.id });
    io.to(code).emit('state', room.getSnapshot());
  });

  socket.on('join_room', (data, cb) => {
    leaveCurrentRoom();
    const code = (data?.code || '').toUpperCase().trim();
    const room = rooms.get(code);
    if (!room) {
      cb?.({ ok: false, error: '找不到该房间号' });
      return;
    }
    const player = room.addHuman(socket.id, data?.name, data?.color, data?.hat);
    if (!player) {
      cb?.({ ok: false, error: '房间已满 (最多8人)' });
      return;
    }
    socket.join(code);
    socketRoom.set(socket.id, code);
    cb?.({ ok: true, code, playerId: socket.id });
    io.to(code).emit('state', room.getSnapshot());
  });

  socket.on('quick_play', (data, cb) => {
    leaveCurrentRoom();
    // Try to find an open lobby room first
    let room = null;
    for (const r of rooms.values()) {
      if (r.state === 'lobby' && r.getHumanCount() < 8) {
        room = r;
        break;
      }
    }
    if (!room) {
      room = getOrCreateRoom(genRoomCode(), socket.id);
    }
    const player = room.addHuman(socket.id, data?.name, data?.color, data?.hat);
    if (!player) {
      cb?.({ ok: false, error: '加入失败，请重试' });
      return;
    }
    socket.join(room.code);
    socketRoom.set(socket.id, room.code);
    cb?.({ ok: true, code: room.code, playerId: socket.id });
    io.to(room.code).emit('state', room.getSnapshot());
  });

  socket.on('update_settings', (settings) => {
    const code = socketRoom.get(socket.id);
    const room = rooms.get(code);
    if (!room || room.hostId !== socket.id) return;
    room.setSettings(settings || {});
    io.to(code).emit('state', room.getSnapshot());
  });

  socket.on('start_game', (data) => {
    const code = socketRoom.get(socket.id);
    const room = rooms.get(code);
    if (!room || room.hostId !== socket.id) return;
    room.startMatch(data?.mode);
    io.to(code).emit('state', room.getSnapshot());
  });

  socket.on('return_lobby', () => {
    const code = socketRoom.get(socket.id);
    const room = rooms.get(code);
    if (!room || room.hostId !== socket.id) return;
    room.returnToLobby();
    io.to(code).emit('state', room.getSnapshot());
  });

  socket.on('input', (input) => {
    const code = socketRoom.get(socket.id);
    const room = rooms.get(code);
    if (!room) return;
    room.setInput(socket.id, input || {});
  });

  socket.on('emote', (emoteId) => {
    const code = socketRoom.get(socket.id);
    const room = rooms.get(code);
    if (!room) return;
    room.triggerEmote(socket.id, emoteId);
  });

  socket.on('leave_room', () => {
    leaveCurrentRoom();
  });

  socket.on('disconnect', () => {
    leaveCurrentRoom();
  });
});

// Fixed-rate authoritative simulation loop
const dt = 1 / PHYSICS.TICK_RATE;
setInterval(() => {
  for (const room of rooms.values()) {
    room.step(dt);
    io.to(room.code).emit('state', room.getSnapshot());
  }
}, 1000 / PHYSICS.TICK_RATE);

const PORT = Number(process.env.PORT) || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`🚢 Deck Brawl Party server running at http://localhost:${PORT}`);
});

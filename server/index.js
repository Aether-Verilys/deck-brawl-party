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
    (roomCode, event, payload) => io.to(roomCode).emit('event', { type: event, payload })
  );
  rooms.set(room.code, room);
  return room;
}

function broadcastRoomState(room) {
  for (const p of room.players.values()) {
    if (p.isBot) continue;
    const sock = io.sockets.sockets.get(p.id);
    if (sock) {
      sock.emit('state', room.getSnapshotFor(p.id));
    }
  }
}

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
      if (room.getHumanCount() === 0) rooms.delete(code);
      else broadcastRoomState(room);
    }
  };

  socket.on('create_room', (data, cb) => {
    leaveCurrentRoom();
    const code = genRoomCode();
    const room = getOrCreateRoom(code, socket.id);
    const player = room.addHuman(socket.id, data?.name, data?.color, data?.hat);
    if (!player) { cb?.({ ok: false, error: '房间已满' }); return; }
    socket.join(code);
    socketRoom.set(socket.id, code);
    cb?.({ ok: true, code, playerId: socket.id });
    broadcastRoomState(room);
  });

  socket.on('join_room', (data, cb) => {
    leaveCurrentRoom();
    const code = (data?.code || '').toUpperCase().trim();
    const room = rooms.get(code);
    if (!room) { cb?.({ ok: false, error: '找不到该房间号' }); return; }
    const player = room.addHuman(socket.id, data?.name, data?.color, data?.hat);
    if (!player) { cb?.({ ok: false, error: '房间已满 (最多8人)' }); return; }
    socket.join(code);
    socketRoom.set(socket.id, code);
    cb?.({ ok: true, code, playerId: socket.id });
    broadcastRoomState(room);
  });

  socket.on('quick_play', (data, cb) => {
    leaveCurrentRoom();
    let room = null;
    for (const r of rooms.values()) {
      if (r.state === 'lobby' && r.getHumanCount() < 8) { room = r; break; }
    }
    if (!room) room = getOrCreateRoom(genRoomCode(), socket.id);
    const player = room.addHuman(socket.id, data?.name, data?.color, data?.hat);
    if (!player) { cb?.({ ok: false, error: '加入失败，请重试' }); return; }
    socket.join(room.code);
    socketRoom.set(socket.id, room.code);
    cb?.({ ok: true, code: room.code, playerId: socket.id });
    broadcastRoomState(room);
  });

  socket.on('update_settings', (settings) => {
    const room = rooms.get(socketRoom.get(socket.id));
    if (!room || room.hostId !== socket.id) return;
    room.setSettings(settings || {});
    broadcastRoomState(room);
  });

  socket.on('start_game', () => {
    const room = rooms.get(socketRoom.get(socket.id));
    if (!room || room.hostId !== socket.id) return;
    room.startMatch();
    broadcastRoomState(room);
  });

  socket.on('return_lobby', () => {
    const room = rooms.get(socketRoom.get(socket.id));
    if (!room || room.hostId !== socket.id) return;
    room.returnToLobby();
    broadcastRoomState(room);
  });

  socket.on('input', (input) => {
    const room = rooms.get(socketRoom.get(socket.id));
    if (room) room.setInput(socket.id, input || {});
  });

  socket.on('action_interact', () => {
    const room = rooms.get(socketRoom.get(socket.id));
    if (room) room.attemptInteract(socket.id);
  });

  socket.on('action_kill', () => {
    const room = rooms.get(socketRoom.get(socket.id));
    if (room) room.attemptKill(socket.id);
  });

  socket.on('action_report', () => {
    const room = rooms.get(socketRoom.get(socket.id));
    if (room) room.attemptReport(socket.id);
  });

  socket.on('action_sabotage', () => {
    const room = rooms.get(socketRoom.get(socket.id));
    if (room) room.attemptSabotage(socket.id);
  });

  socket.on('chat', (text) => {
    const room = rooms.get(socketRoom.get(socket.id));
    if (room) {
      room.addChat(socket.id, text);
      broadcastRoomState(room);
    }
  });

  socket.on('vote', (targetId) => {
    const room = rooms.get(socketRoom.get(socket.id));
    if (room) {
      room.castVote(socket.id, targetId);
      broadcastRoomState(room);
    }
  });

  socket.on('emote', (emoteId) => {
    const room = rooms.get(socketRoom.get(socket.id));
    if (room) room.triggerEmote(socket.id, emoteId);
  });

  socket.on('leave_room', leaveCurrentRoom);
  socket.on('disconnect', leaveCurrentRoom);
});

// Authoritative simulation tick (personalized snapshots per player to keep roles secret!)
const dt = 1 / PHYSICS.TICK_RATE;
setInterval(() => {
  for (const room of rooms.values()) {
    room.step(dt);
    broadcastRoomState(room);
  }
}, 1000 / PHYSICS.TICK_RATE);

const PORT = Number(process.env.PORT) || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`🪿 Cruise Suspects (鹅鸭杀邮轮版) server running at http://localhost:${PORT}`);
});

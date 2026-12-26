// Pure-browser GameRoom adapter so the game runs 100% smoothly on static hosts (like Vercel)
// whenever a persistent Socket.IO backend is unavailable or unreachable.
import { GameRoom } from '../../server/gameRoom.js';
import { PHYSICS } from '../../shared/constants.js';

export function createLocalRoomAdapter({ onState, onEvent }) {
  let room = null;
  let timer = null;
  const localId = 'local_player';

  const startLoop = () => {
    if (timer) return;
    const dt = 1 / PHYSICS.TICK_RATE;
    timer = setInterval(() => {
      if (!room) return;
      room.step(dt);
      onState(room.getSnapshotFor(localId));
    }, 1000 / PHYSICS.TICK_RATE);
  };

  const stopLoop = () => {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  };

  const genCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < 4; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  };

  const createRoom = (data, cb) => {
    const code = genCode();
    room = new GameRoom(code, localId, (_roomCode, event, payload) => {
      if (event === 'toast_one') {
        if (payload?.playerId === localId) onEvent({ type: 'toast', payload: { text: payload.text } });
      } else {
        onEvent({ type: event, payload });
      }
    });
    room.addHuman(localId, data?.name, data?.animal, data?.color, data?.hat);
    startLoop();
    cb?.({ ok: true, code, playerId: localId, local: true });
    onState(room.getSnapshotFor(localId));
  };

  return {
    isLocal: true,
    emit(event, arg1, arg2) {
      switch (event) {
        case 'quick_play':
        case 'create_room':
          createRoom(arg1, arg2);
          break;
        case 'join_room':
          // Static local mode has no remote rooms, start a fresh room gracefully
          createRoom(arg1, (res) => {
            if (res?.ok) {
              onEvent({ type: 'toast', payload: { text: '当前为单机/AI模式（暂无联机后端），已为你创建本地航次！' } });
            }
            arg2?.(res);
          });
          break;
        case 'update_settings':
          if (room) { room.setSettings(arg1 || {}); onState(room.getSnapshotFor(localId)); }
          break;
        case 'start_game':
          if (room) { room.startMatch(); onState(room.getSnapshotFor(localId)); }
          break;
        case 'return_lobby':
          if (room) { room.returnToLobby(); onState(room.getSnapshotFor(localId)); }
          break;
        case 'input':
          if (room) room.setInput(localId, arg1 || {});
          break;
        case 'action_interact':
          if (room) room.attemptInteract(localId);
          break;
        case 'action_kick':
          if (room) room.attemptKickNearby(localId);
          break;
        case 'emote':
          if (room) room.triggerEmote(localId, arg1);
          break;
        case 'leave_room':
          stopLoop();
          room = null;
          break;
      }
    }
  };
}

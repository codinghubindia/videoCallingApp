const {
  handleJoinRoom,
  handleOffer,
  handleAnswer,
  handleIceCandidate,
  handleDisconnect,
} = require('../controllers/socketController');

/**
 * Registers all Socket.io event listeners.
 * Each event maps to a handler in socketController.js.
 *
 * Signaling flow:
 *   join-room       → peer enters a room; existing peers are notified
 *   user-joined     → emitted TO the existing peer when a new peer joins
 *   offer           → SDP offer forwarded from caller to callee
 *   answer          → SDP answer forwarded back to caller
 *   ice-candidate   → ICE network candidates exchanged both ways
 *   user-left       → emitted when a peer disconnects
 *
 * @param {import('socket.io').Server} io
 */
function registerSocketHandlers(io) {
  // rooms: { [roomId]: Set<socketId> }
  const rooms = {};

  io.on('connection', (socket) => {
    console.log(`[Socket] Connected: ${socket.id}`);

    socket.on('join-room', (roomId) =>
      handleJoinRoom(io, socket, rooms, roomId)
    );

    // WebRTC signaling — server just forwards these to the target peer
    socket.on('offer', (data) => handleOffer(socket, data));
    socket.on('answer', (data) => handleAnswer(socket, data));
    socket.on('ice-candidate', (data) => handleIceCandidate(socket, data));

    socket.on('disconnect', () => handleDisconnect(io, socket, rooms));
  });
}

module.exports = { registerSocketHandlers };

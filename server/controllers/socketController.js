/**
 * socketController.js
 *
 * Handles all signaling events required to bootstrap a WebRTC peer connection.
 *
 * IMPORTANT: This server never sees or processes video/audio data.
 * It only relays small JSON messages (offers, answers, ICE candidates)
 * between peers so they can negotiate a direct P2P connection.
 */

/**
 * Handles a user joining a room.
 *
 * - Enforces a 2-person limit (1-on-1 calls).
 * - Notifies any existing peer so they can initiate the WebRTC offer.
 */
function handleJoinRoom(io, socket, rooms, roomId) {
  if (!rooms[roomId]) {
    rooms[roomId] = new Set();
  }

  // Reject if room already has 2 participants
  if (rooms[roomId].size >= 2) {
    socket.emit('room-full', { roomId });
    console.log(`[Room] ${roomId} is full — rejected ${socket.id}`);
    return;
  }

  socket.join(roomId);
  socket.roomId = roomId;

  // Notify existing peers that a new user has arrived.
  // The existing peer will then create the WebRTC offer.
  socket.to(roomId).emit('user-joined', { socketId: socket.id });

  rooms[roomId].add(socket.id);
  console.log(`[Room] ${socket.id} joined "${roomId}" (${rooms[roomId].size}/2)`);
}

/**
 * Forwards a WebRTC SDP offer to the target peer.
 *
 * An SDP offer describes the caller's media capabilities
 * (codecs, resolution, etc.) and their ICE parameters.
 */
function handleOffer(socket, { to, offer }) {
  socket.to(to).emit('offer', { from: socket.id, offer });
}

/**
 * Forwards a WebRTC SDP answer to the target peer.
 *
 * The answer is the callee's response confirming which
 * codecs and media formats will be used.
 */
function handleAnswer(socket, { to, answer }) {
  socket.to(to).emit('answer', { from: socket.id, answer });
}

/**
 * Forwards an ICE (Interactive Connectivity Establishment) candidate.
 *
 * ICE candidates carry network path information (IP, port, protocol).
 * Exchanging them allows peers to find a direct connection route
 * through NAT and firewalls, assisted by the STUN server.
 */
function handleIceCandidate(socket, { to, candidate }) {
  socket.to(to).emit('ice-candidate', { from: socket.id, candidate });
}

/**
 * Handles socket disconnection.
 * Removes the peer from the room and notifies remaining peers.
 */
function handleDisconnect(io, socket, rooms) {
  const roomId = socket.roomId;
  if (roomId && rooms[roomId]) {
    rooms[roomId].delete(socket.id);
    socket.to(roomId).emit('user-left', { socketId: socket.id });
    if (rooms[roomId].size === 0) {
      delete rooms[roomId];
    }
    console.log(`[Room] ${socket.id} left "${roomId}"`);
  }
  console.log(`[Socket] Disconnected: ${socket.id}`);
}

module.exports = {
  handleJoinRoom,
  handleOffer,
  handleAnswer,
  handleIceCandidate,
  handleDisconnect,
};

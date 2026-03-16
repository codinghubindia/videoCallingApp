import React, { useState } from 'react';

/**
 * JoinRoom — Landing screen where users create or join a video call room.
 *
 * A "room" is identified by a short alphanumeric ID shared between two peers.
 * Users can type an existing ID to join a friend's call, or generate a new
 * random ID to start one and share it.
 */
function JoinRoom({ onJoin }) {
  const [roomId, setRoomId] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = roomId.trim().toUpperCase();
    if (trimmed) onJoin(trimmed);
  };

  const handleCreate = () => {
    // Generate a random 7-character room ID
    const newRoomId = Math.random().toString(36).substring(2, 9).toUpperCase();
    onJoin(newRoomId);
  };

  return (
    <div className="join-container">
      <div className="join-card">
        <div className="logo">📹</div>
        <h1>Video Call</h1>
        <p>Create a new room or join an existing one with a Room ID</p>

        <form onSubmit={handleSubmit} className="join-form">
          <input
            type="text"
            placeholder="Enter Room ID (e.g. A1B2C3D)"
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
            className="room-input"
            maxLength={20}
            autoFocus
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={!roomId.trim()}
          >
            Join Room
          </button>
        </form>

        <div className="divider">or</div>

        <button onClick={handleCreate} className="btn btn-secondary">
          Create New Room
        </button>
      </div>
    </div>
  );
}

export default JoinRoom;

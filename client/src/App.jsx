import React, { useState } from 'react';
import JoinRoom from './components/JoinRoom';
import Room from './components/Room';

function App() {
  const [roomId, setRoomId] = useState(null);

  const handleJoin = (id) => setRoomId(id);
  const handleLeave = () => setRoomId(null);

  return (
    <div className="app">
      {roomId ? (
        <Room roomId={roomId} onLeave={handleLeave} />
      ) : (
        <JoinRoom onJoin={handleJoin} />
      )}
    </div>
  );
}

export default App;

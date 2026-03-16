import React from 'react';
import VideoPlayer from './VideoPlayer';
import Controls from './Controls';
import { useWebRTC } from '../hooks/useWebRTC';

/**
 * Room — Main call screen.
 *
 * Consumes the useWebRTC hook to get live stream state and control callbacks,
 * then delegates rendering to VideoPlayer and Controls sub-components.
 */
function Room({ roomId, onLeave }) {
  const {
    localStream,
    remoteStream,
    isMuted,
    isCameraOff,
    isConnected,
    error,
    toggleMute,
    toggleCamera,
    endCall,
  } = useWebRTC(roomId);

  const handleLeave = () => {
    endCall();
    onLeave();
  };

  return (
    <div className="room-container">
      {/* Header — shows room ID and live connection status */}
      <div className="room-header">
        <span className="room-id">Room: {roomId}</span>
        <span className={`connection-status ${isConnected ? 'connected' : 'waiting'}`}>
          {isConnected ? '● Connected' : '○ Waiting for peer…'}
        </span>
      </div>

      {/* Error / permission denial message */}
      {error && <div className="error-banner">⚠️ {error}</div>}

      {/* Video streams — local (muted) and remote */}
      <div className="videos-grid">
        <VideoPlayer
          stream={localStream}
          muted={true}
          label="You"
          isCameraOff={isCameraOff}
        />
        <VideoPlayer
          stream={remoteStream}
          muted={false}
          label="Remote"
          isCameraOff={false}
        />
      </div>

      {/* Call controls — mute, camera, end call */}
      <Controls
        isMuted={isMuted}
        isCameraOff={isCameraOff}
        onToggleMute={toggleMute}
        onToggleCamera={toggleCamera}
        onEndCall={handleLeave}
      />
    </div>
  );
}

export default Room;

import React from 'react';

/**
 * Controls — Call control bar rendered at the bottom of the Room screen.
 *
 * Provides three actions:
 *  - Mute / Unmute microphone  (toggles audio track .enabled)
 *  - Camera On / Off           (toggles video track .enabled)
 *  - End Call                  (closes peer connection and navigates back)
 *
 * Track state is derived from props passed down from useWebRTC via Room.
 */
function Controls({ isMuted, isCameraOff, onToggleMute, onToggleCamera, onEndCall }) {
  return (
    <div className="controls">
      {/* Microphone toggle */}
      <button
        className={`control-btn ${isMuted ? 'active' : ''}`}
        onClick={onToggleMute}
        title={isMuted ? 'Unmute microphone' : 'Mute microphone'}
      >
        <span>{isMuted ? '🔇' : '🎙️'}</span>
        <span className="btn-label">{isMuted ? 'Unmute' : 'Mute'}</span>
      </button>

      {/* Camera toggle */}
      <button
        className={`control-btn ${isCameraOff ? 'active' : ''}`}
        onClick={onToggleCamera}
        title={isCameraOff ? 'Turn camera on' : 'Turn camera off'}
      >
        <span>{isCameraOff ? '📵' : '📷'}</span>
        <span className="btn-label">{isCameraOff ? 'Cam On' : 'Cam Off'}</span>
      </button>

      {/* End call */}
      <button
        className="control-btn end-call"
        onClick={onEndCall}
        title="End call"
      >
        <span>📞</span>
        <span className="btn-label">End Call</span>
      </button>
    </div>
  );
}

export default Controls;

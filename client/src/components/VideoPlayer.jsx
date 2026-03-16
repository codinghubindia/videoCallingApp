import React, { useEffect, useRef } from 'react';

/**
 * VideoPlayer — Renders a single video stream inside a styled container.
 *
 * WHY A REF?
 * MediaStream objects are live, mutable objects — not serializable React values.
 * The correct way to attach one to a <video> element is to set its `srcObject`
 * property directly on the DOM node via a ref, rather than passing it as a prop.
 *
 * @param {MediaStream|null} stream     - The media stream to display
 * @param {boolean}          muted      - Mute the audio (always true for local to prevent echo)
 * @param {string}           label      - Corner label ("You" / "Remote")
 * @param {boolean}          isCameraOff - Show placeholder when camera is disabled
 */
function VideoPlayer({ stream, muted, label, isCameraOff }) {
  const videoRef = useRef(null);

  // Attach the MediaStream to the <video> DOM element whenever it changes
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  const showPlaceholder = !stream || isCameraOff;
  const placeholderIcon = isCameraOff ? '📵' : '⏳';
  const placeholderText = isCameraOff ? 'Camera Off' : 'Waiting…';

  return (
    <div className="video-wrapper">
      {/* Always render the <video> element; hide it via CSS when not needed.
          This ensures the ref is available as soon as a stream arrives. */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={muted}
        className="video-element"
        style={{ display: showPlaceholder ? 'none' : 'block' }}
      />

      {showPlaceholder && (
        <div className="video-placeholder">
          <span className="placeholder-icon">{placeholderIcon}</span>
          <span>{placeholderText}</span>
        </div>
      )}

      <span className="video-label">{label}</span>
    </div>
  );
}

export default VideoPlayer;

import { useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';

/**
 * The signaling server URL.
 * Override via VITE_SERVER_URL in your .env file for production.
 */
const SOCKET_URL =
  import.meta.env.VITE_SERVER_URL ||
  `${window.location.protocol}//${window.location.hostname}:5000`;

/**
 * WebRTC configuration — ICE servers used to discover public IP/port
 * mappings for NAT traversal (STUN = Session Traversal Utilities for NAT).
 * Google's free public STUN servers are used here.
 */
const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

/**
 * useWebRTC — Custom hook that manages the full WebRTC lifecycle.
 *
 * HIGH-LEVEL FLOW:
 *  1. Capture local camera + microphone via getUserMedia
 *  2. Connect to the Socket.io signaling server
 *  3. Join the room; if another peer is already there, they create an SDP offer
 *  4. The joining peer receives the offer, creates an SDP answer, sends it back
 *  5. Both peers exchange ICE candidates to find the best network path
 *  6. RTCPeerConnection opens a direct P2P media channel — no media through server
 *
 * @param {string} roomId  Room to join on the signaling server
 */
export function useWebRTC(roomId) {
  const [localStream, setLocalStream]   = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [isMuted, setIsMuted]           = useState(false);
  const [isCameraOff, setIsCameraOff]   = useState(false);
  const [isConnected, setIsConnected]   = useState(false);
  const [error, setError]               = useState(null);

  // Refs hold mutable values shared across closures without triggering re-renders
  const socketRef         = useRef(null);
  const peerConnectionRef = useRef(null);
  const localStreamRef    = useRef(null);
  const isMountedRef      = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;

    // ── createPeerConnection ──────────────────────────────────────────────────
    /**
     * Instantiates RTCPeerConnection and wires up the three key callbacks:
     *
     *  onicecandidate — fires each time the browser discovers a new network
     *    path (candidate). We forward it to the remote peer via the server so
     *    they can try connecting on that path.
     *
     *  ontrack — fires when the remote peer's MediaStreamTrack arrives over
     *    the data channel. We capture the stream and render it in a <video>.
     *
     *  oniceconnectionstatechange — lets us react when the P2P link drops.
     */
    const createPeerConnection = (targetSocketId) => {
      // Tear down any previous connection before creating a new one
      if (peerConnectionRef.current) {
        peerConnectionRef.current.close();
      }

      const pc = new RTCPeerConnection(ICE_SERVERS);

      // Forward newly discovered ICE candidates to the remote peer
      pc.onicecandidate = (event) => {
        if (event.candidate && socketRef.current) {
          socketRef.current.emit('ice-candidate', {
            to: targetSocketId,
            candidate: event.candidate,
          });
        }
      };

      // Attach the remote peer's incoming media stream for display
      pc.ontrack = (event) => {
        if (isMountedRef.current && event.streams[0]) {
          setRemoteStream(event.streams[0]);
          setIsConnected(true);
        }
      };

      // React to connection state changes (disconnected / failed)
      pc.oniceconnectionstatechange = () => {
        if (
          pc.iceConnectionState === 'disconnected' ||
          pc.iceConnectionState === 'failed' ||
          pc.iceConnectionState === 'closed'
        ) {
          if (isMountedRef.current) {
            setRemoteStream(null);
            setIsConnected(false);
          }
        }
      };

      // Add our local tracks so the remote peer receives our camera/mic
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current);
        });
      }

      peerConnectionRef.current = pc;
      return pc;
    };

    // ── Main async initializer ────────────────────────────────────────────────
    const init = async () => {
      try {
        // getUserMedia requires a secure context (HTTPS) on non-localhost origins.
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          const host = window.location.hostname;
          const needsHttps = host !== 'localhost' && host !== '127.0.0.1';
          const secureHint = needsHttps
            ? 'Open the app over HTTPS (or use localhost) to access camera/mic.'
            : 'Your browser does not expose media devices for this context.';

          throw new Error(
            `Camera/microphone API unavailable. ${secureHint}`
          );
        }

        // Step 1 — Capture local camera and microphone
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });

        if (!isMountedRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        localStreamRef.current = stream;
        setLocalStream(stream);

        // Step 2 — Connect to the signaling server
        const socket = io(SOCKET_URL, { transports: ['websocket'] });
        socketRef.current = socket;

        // Step 3 — Announce our presence in the room
        socket.on('connect', () => {
          socket.emit('join-room', roomId);
        });

        // Step 4a — We are the EXISTING user: a new peer joined, so WE send the offer.
        //   createOffer() generates an SDP blob describing our media capabilities.
        //   setLocalDescription() kicks off ICE candidate gathering.
        socket.on('user-joined', async ({ socketId }) => {
          const pc     = createPeerConnection(socketId);
          const offer  = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit('offer', { to: socketId, offer });
        });

        // Step 4b — We are the JOINING user: we received an offer; create an answer.
        //   setRemoteDescription() stores the caller's SDP.
        //   createAnswer() generates our own SDP in response.
        socket.on('offer', async ({ from, offer }) => {
          const pc     = createPeerConnection(from);
          await pc.setRemoteDescription(new RTCSessionDescription(offer));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit('answer', { to: from, answer });
        });

        // Step 5 — Caller receives the answer and completes the handshake.
        socket.on('answer', async ({ answer }) => {
          if (peerConnectionRef.current) {
            await peerConnectionRef.current.setRemoteDescription(
              new RTCSessionDescription(answer)
            );
          }
        });

        // Step 6 — Both peers continuously exchange ICE candidates until connected.
        socket.on('ice-candidate', async ({ candidate }) => {
          if (peerConnectionRef.current && candidate) {
            await peerConnectionRef.current.addIceCandidate(
              new RTCIceCandidate(candidate)
            );
          }
        });

        // Remote peer left the call
        socket.on('user-left', () => {
          if (isMountedRef.current) {
            setRemoteStream(null);
            setIsConnected(false);
          }
          if (peerConnectionRef.current) {
            peerConnectionRef.current.close();
            peerConnectionRef.current = null;
          }
        });

        // Room already has 2 participants
        socket.on('room-full', () => {
          if (isMountedRef.current) {
            setError('This room is full. Please try a different Room ID.');
          }
          socket.disconnect();
        });

      } catch (err) {
        console.error('[WebRTC] Initialization error:', err);
        if (isMountedRef.current) {
          if (err?.name === 'NotAllowedError') {
            setError('Permission denied. Please allow camera and microphone access.');
          } else if (err?.name === 'NotFoundError') {
            setError('No camera or microphone device was found on this system.');
          } else {
            setError(err.message || 'Could not access camera or microphone.');
          }
        }
      }
    };

    init();

    // ── Cleanup — runs on unmount or when roomId changes ─────────────────────
    return () => {
      isMountedRef.current = false;
      if (peerConnectionRef.current) {
        peerConnectionRef.current.close();
        peerConnectionRef.current = null;
      }
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [roomId]);

  // ── Media controls ──────────────────────────────────────────────────────────

  /** Toggle the microphone track on/off without removing it from the stream. */
  const toggleMute = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = !track.enabled;
      });
      setIsMuted((prev) => !prev);
    }
  }, []);

  /** Toggle the camera track on/off without removing it from the stream. */
  const toggleCamera = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach((track) => {
        track.enabled = !track.enabled;
      });
      setIsCameraOff((prev) => !prev);
    }
  }, []);

  /**
   * End the call: close the peer connection, stop all local tracks,
   * and disconnect from the signaling server.
   */
  const endCall = useCallback(() => {
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }
    setLocalStream(null);
    setRemoteStream(null);
    setIsConnected(false);
  }, []);

  return {
    localStream,
    remoteStream,
    isMuted,
    isCameraOff,
    isConnected,
    error,
    toggleMute,
    toggleCamera,
    endCall,
  };
}

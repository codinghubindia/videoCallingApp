# Real-Time Video Calling Web App

A full-stack 1-on-1 video calling application built with **React + Vite**, **Node.js + Express**, **Socket.io**, and **WebRTC**. Video and audio stream directly between browsers peer-to-peer — the server only handles the short signaling handshake needed to set up the connection.

---

## Table of Contents

- [Project Architecture](#project-architecture)
- [How WebRTC Works](#how-webrtc-works)
- [Project Structure](#project-structure)
- [Running Locally](#running-locally)
- [Deploy Backend to Render](#deploy-backend-to-render)
- [Deploy Frontend to Vercel](#deploy-frontend-to-vercel)
- [Environment Variables](#environment-variables)

---

## Project Architecture

```
┌────────────────────────────────────────────────────────────┐
│                                                            │
│   Browser A (Peer 1)           Browser B (Peer 2)         │
│   ┌─────────────────┐          ┌─────────────────┐        │
│   │  React + Vite   │          │  React + Vite   │        │
│   │  WebRTC API     │          │  WebRTC API     │        │
│   └────────┬────────┘          └────────┬────────┘        │
│            │   Socket.io (signaling)    │                  │
│            └───────────┬───────────────┘                  │
│                        │                                   │
│           ┌────────────▼─────────────┐                    │
│           │   Node.js + Express      │                    │
│           │   Socket.io Server       │                    │
│           │   (signaling only)       │                    │
│           └──────────────────────────┘                    │
│                                                            │
│  ← Signaling only: offers, answers, ICE candidates        │
│  ← Video/audio flows DIRECTLY peer-to-peer (WebRTC)       │
└────────────────────────────────────────────────────────────┘
```

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Frontend | React 18 + Vite | UI, media capture, WebRTC management |
| Signaling server | Node.js + Express + Socket.io | Relay handshake messages between peers |
| Real-time video | WebRTC `RTCPeerConnection` | Direct P2P video/audio — bypasses server |
| Deployment | Vercel (client) + Render (server) | Production hosting |

---

## How WebRTC Works

WebRTC enables browsers to stream video/audio **directly to each other**, but first they need to exchange a few messages to agree on codec capabilities and find a network route. This process is called **signaling** and is handled by our Socket.io server.

### The Signaling Handshake

```
Peer A (existing user)       Signaling Server        Peer B (joins room)
        │                          │                        │
        │                          │ ◄──── join-room ───────│
        │ ◄──── user-joined ───────│                        │
        │                          │                        │
        │──── offer (SDP) ────────►│──── offer ────────────►│
        │                          │                        │
        │                          │◄──── answer (SDP) ─────│
        │◄──── answer ─────────────│                        │
        │                          │                        │
        │◄════ ICE candidates (exchanged in both directions)═│
        │                          │                        │
        │◄═══════════ Direct P2P video + audio stream ══════►│
```

### Key Concepts

| Concept | Description |
|---------|-------------|
| **SDP (Session Description Protocol)** | Text format describing each peer's media capabilities (codecs, bitrates, etc.). Exchanged as an *offer* and *answer*. |
| **ICE (Interactive Connectivity Establishment)** | Finds the best network route through NAT/firewalls by trying multiple candidate paths. |
| **STUN Server** | Tells each peer their own public IP and port so they can share it with the other peer. We use `stun:stun.l.google.com:19302`. |
| **RTCPeerConnection** | The browser API that handles ICE gathering, SDP negotiation, codec selection, and media streaming automatically once configured. |

### What Happens Step by Step

1. **Both peers join the same room** via the signaling server.
2. **EXISTING peer** (`user-joined` event) creates an **SDP offer** → calls `setLocalDescription()` → sends offer to the server.
3. **NEW peer** receives the offer → calls `setRemoteDescription()` → creates an **SDP answer** → calls `setLocalDescription()` → sends answer back.
4. **Existing peer** receives the answer → calls `setRemoteDescription()`.
5. **Both peers** gather ICE candidates (via `onicecandidate`) and send them to each other through the server.
6. The browser automatically attempts to connect on each candidate. Once a working path is found, **direct P2P video streams**.

---

## Project Structure

```
video-call-app/
│
├── client/                          # React + Vite frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── JoinRoom.jsx         # Create/join room UI
│   │   │   ├── Room.jsx             # Active call screen
│   │   │   ├── VideoPlayer.jsx      # <video> element + stream attachment
│   │   │   └── Controls.jsx         # Mute / camera / end-call buttons
│   │   ├── hooks/
│   │   │   └── useWebRTC.js         # Core WebRTC + Socket.io logic
│   │   ├── App.jsx                  # Route between JoinRoom ↔ Room
│   │   ├── main.jsx                 # React entry point
│   │   └── index.css                # Global styles
│   ├── index.html
│   ├── vite.config.js
│   ├── vercel.json                  # SPA rewrite rule for Vercel
│   └── package.json
│
└── server/                          # Node.js signaling server
    ├── controllers/
    │   └── socketController.js      # Event handler functions
    ├── socket/
    │   └── socket.js                # Socket.io setup + event wiring
    ├── server.js                    # Express + Socket.io bootstrap
    └── package.json
```

---

## Running Locally

### Prerequisites

- [Node.js](https://nodejs.org/) v18+
- A browser with camera and microphone (Chrome / Edge / Firefox recommended)
- HTTPS or localhost (browsers only grant `getUserMedia` on secure origins)

### 1. Start the signaling server

```bash
cd video-call-app/server
npm install
cp .env.example .env        # edit if needed
npm run dev
```

> Server starts on **http://localhost:5000**

### 2. Start the React client

Open a **new terminal**:

```bash
cd video-call-app/client
npm install
cp .env.example .env        # ensure VITE_SERVER_URL=http://localhost:5000
npm run dev
```

> Client starts on **http://localhost:3000**

### 3. Test a video call

1. Open **http://localhost:3000** in **two separate browser tabs** (or devices on the same network).
2. In both tabs, enter the **same Room ID** and click **Join Room**.
3. Both browsers will ask for camera/microphone permission.
4. The call connects automatically once both peers are in the room.

---

## Deploy Backend to Render

1. Push your project to a GitHub repository.
2. Go to [render.com](https://render.com) → **New Web Service**.
3. Connect your GitHub repo and configure:

   | Setting | Value |
   |---------|-------|
   | **Root Directory** | `server` |
   | **Environment** | `Node` |
   | **Build Command** | `npm install` |
   | **Start Command** | `node server.js` |

4. Add the following **Environment Variable**:

   | Key | Value |
   |-----|-------|
   | `CLIENT_URL` | Your Vercel frontend URL (e.g. `https://your-app.vercel.app`) |

5. Click **Deploy**. Your server URL will look like `https://video-call-server.onrender.com`.

> **Note**: Free-tier Render services spin down after inactivity. The first connection after idle may take ~30 seconds.

---

## Deploy Frontend to Vercel

1. Go to [vercel.com](https://vercel.com) → **Add New Project**.
2. Import your GitHub repository and configure:

   | Setting | Value |
   |---------|-------|
   | **Root Directory** | `client` |
   | **Framework Preset** | Vite |
   | **Build Command** | `npm run build` |
   | **Output Directory** | `dist` |

3. Add the following **Environment Variable**:

   | Key | Value |
   |-----|-------|
   | `VITE_SERVER_URL` | Your Render server URL (e.g. `https://video-call-server.onrender.com`) |

4. Click **Deploy**.

The included `vercel.json` contains a catch-all rewrite rule so deep links work correctly for the SPA.

---

## Environment Variables

### `server/.env`

```
PORT=5000
CLIENT_URL=http://localhost:3000
```

### `client/.env`

```
VITE_SERVER_URL=http://localhost:5000
```

---

## License

MIT

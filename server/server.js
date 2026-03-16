const express = require('express');
const http = require('http');
const cors = require('cors');
const os = require('os');
const { Server } = require('socket.io');
const { registerSocketHandlers } = require('./socket/socket');

const app = express();

// Allow requests from the React frontend
const corsOptions = {
  origin: process.env.CLIENT_URL || '*',
  methods: ['GET', 'POST'],
};

app.use(cors(corsOptions));
app.use(express.json());

// Health check endpoint
app.get('/', (req, res) => {
  res.json({ status: 'Video Call Signaling Server is running' });
});

const server = http.createServer(app);

// Initialize Socket.io — this server only handles signaling messages,
// never audio/video data (that streams peer-to-peer via WebRTC)
const io = new Server(server, {
  cors: corsOptions,
});

// Register all socket event handlers
registerSocketHandlers(io);

const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || '0.0.0.0';

server.listen(PORT, HOST, () => {
  const interfaces = os.networkInterfaces();
  const localIps = Object.values(interfaces)
    .flat()
    .filter((item) => item && item.family === 'IPv4' && !item.internal)
    .map((item) => item.address);

  console.log(`[Server] Running on http://localhost:${PORT}`);
  localIps.forEach((ip) => {
    console.log(`[Server] LAN URL: http://${ip}:${PORT}`);
  });
});

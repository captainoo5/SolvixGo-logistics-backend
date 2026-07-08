import dotenv from 'dotenv';
import { createServer } from 'http';
import { Server } from 'socket.io';
import app from './src/app.js';
import connectDB from './src/config/db.js';
import cronJob from './src/config/cron.js';
import { NotificationService } from './src/utils/notificationService.js';

// Load environmental variables
dotenv.config();

const PORT = process.env.PORT || 5000;
const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true
  }
});

// Attach io to the express app to prevent circular dependencies in controllers
app.set('io', io);
NotificationService.setIo(io);

io.on('connection', (socket) => {
  console.log(`Client connected to Socket.io: ${socket.id}`);

  // Join room by role
  socket.on('join:admin', () => {
    console.log(`Socket ${socket.id} joined admin-room`);
    socket.join('admin-room');
  });

  socket.on('join:rider', (riderId) => {
    console.log(`Socket ${socket.id} joined rider-${riderId}`);
    socket.join(`rider-${riderId}`);
  });

  socket.on('join:customer', (customerId) => {
    console.log(`Socket ${socket.id} joined customer-${customerId}`);
    socket.join(`customer-${customerId}`);
  });

  socket.on('rider:location', async (data) => {
    const { riderId, lat, lng, timestamp } = data;
    if (!riderId || lat === undefined || lng === undefined) return;

    try {
      const Rider = (await import('./src/models/Rider.js')).default;
      await Rider.findByIdAndUpdate(riderId, {
        lastLocation: {
          lat,
          lng,
          timestamp: timestamp ? new Date(timestamp) : new Date()
        }
      });

      io.to('admin-room').emit('rider:location_update', {
        riderId,
        lat,
        lng,
        timestamp: timestamp || new Date()
      });
    } catch (err) {
      console.error('[Socket] Error updating rider location:', err.message);
    }
  });

  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
  });
});

const startServer = async () => {
  // Connect to Database
  await connectDB();
  
  // Start cron job
  cronJob.start();
  console.log('[Cron] Keep-alive cron job started successfully.');
  
  // Listen
  httpServer.listen(PORT, () => {
    console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT} with Socket.io enabled`);
  });
};

startServer();

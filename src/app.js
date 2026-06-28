import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import path from 'path';

// Import Route Modules
import authRoutes from './routes/auth.js';
import serviceRoutes from './routes/services.js';
import partnerRoutes from './routes/partners.js';
import testimonialRoutes from './routes/testimonials.js';
import postRoutes from './routes/posts.js';
import contactRoutes from './routes/contact.js';
import riderAuthRoutes from './routes/riderAuth.js';
import riderRoutes from './routes/riders.js';
import orderRoutes from './routes/orders.js';
import billingRoutes from './routes/billing.js';
import trackRoutes from './routes/track.js';
import expenseRoutes from './routes/expenses.js';
import memberRoutes from './routes/members.js';
import customerAuthRoutes from './routes/customerAuth.js';
import partnerApiRoutes from './routes/partnerApi.js';
import developerPortalRoutes from './routes/developerPortal.js';
import developerApiRoutes from './routes/developerApi.js';
import adminDeveloperRoutes from './routes/adminDevelopers.js';
import notificationRoutes from './routes/notifications.js';

import { errorHandler } from './middleware/errorHandler.js';

const app = express();

// Enable Cross-Origin Resource Sharing for the React Client
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true
}));

// Apply security headers via Helmet (configured to allow local image resource loading)
app.use(helmet({
  crossOriginResourcePolicy: false
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Dev logger
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// Serve static upload directory if the local disk fallback uploader is used
app.use('/uploads', express.static(path.join(process.cwd(), 'public', 'uploads')));

// Admin authentication login rate limiting (5 attempts per 15 minutes)
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { 
    success: false, 
    message: 'Too many login attempts from this IP. Please try again after 15 minutes.' 
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Route Mountings
app.use('/api/v1/auth', loginLimiter, authRoutes);
app.use('/api/v1/services', serviceRoutes);
app.use('/api/v1/partners', partnerRoutes);
app.use('/api/v1/testimonials', testimonialRoutes);
app.use('/api/v1/posts', postRoutes);
app.use('/api/v1/contact', contactRoutes);
app.use('/api/v1/rider/auth', riderAuthRoutes);
app.use('/api/v1/riders', riderRoutes);
app.use('/api/v1/orders', orderRoutes);
app.use('/api/v1/billing', billingRoutes);
app.use('/api/v1/track', trackRoutes);
app.use('/api/v1/expenses', expenseRoutes);
app.use('/api/v1/members', memberRoutes);
app.use('/api/v1/customer/auth', customerAuthRoutes);
app.use('/api/v1/partner', partnerApiRoutes);
app.use('/api/v1/developer-portal', developerPortalRoutes);
app.use('/api/v1/developer', developerApiRoutes);
app.use('/api/v1/admin/developers', adminDeveloperRoutes);
app.use('/api/notifications', notificationRoutes);

// General Health Check
app.get('/api/v1/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date(), 
    message: 'Solvix Go Backend REST API is running' 
  });
});

// Catch-all route handler for unmatched routes
app.all('*', (req, res) => {
  res.status(404).json({ success: false, message: `Cannot ${req.method} ${req.originalUrl}` });
});

// Global Error Handler
app.use(errorHandler);

export default app;

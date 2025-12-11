require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const database = require('../src/config/database');
const logger = require('../src/utils/logger');
const { apiLimiter } = require('../src/middleware/rateLimiter');

// Import routes
const authRoutes = require('../src/routes/auth');
const showRoutes = require('../src/routes/shows');
const bookingRoutes = require('../src/routes/bookings');
const adminRoutes = require('../src/routes/admin');

const app = express();

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true
}));

// Rate limiting
app.use(apiLimiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging middleware
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path} - ${req.ip}`);
  next();
});

// Connect to database on each request (serverless pattern)
app.use(async (req, res, next) => {
  try {
    if (!database.isConnected()) {
      await database.connect();
    }
    next();
  } catch (error) {
    logger.error('Database connection failed:', error);
    res.status(500).json({
      success: false,
      error: 'Database connection failed'
    });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Ticket Booking System API is running',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/shows', showRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/admin', adminRoutes);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found'
  });
});

// Global error handler
app.use((error, req, res, next) => {
  logger.error('Unhandled error:', error);
  
  res.status(500).json({
    success: false,
    error: process.env.NODE_ENV === 'production' 
      ? 'Internal server error' 
      : error.message
  });
});

module.exports = app;
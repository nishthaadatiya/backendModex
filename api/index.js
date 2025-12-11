const express = require('express');
const cors = require('cors');

const app = express();

// Basic middleware
app.use(cors({
  origin: '*',
  credentials: true
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Ticket Booking System API is running',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// Test endpoint
app.get('/test', (req, res) => {
  res.json({
    success: true,
    message: 'Test endpoint working',
    timestamp: new Date().toISOString(),
    method: req.method,
    url: req.url
  });
});

// API info endpoint
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Ticket Booking System API',
    version: '1.0.0',
    endpoints: {
      health: '/health',
      test: '/test',
      auth: '/api/auth/* (coming soon)',
      shows: '/api/shows/* (coming soon)',
      bookings: '/api/bookings/* (coming soon)',
      admin: '/api/admin/* (coming soon)'
    },
    timestamp: new Date().toISOString()
  });
});

// Placeholder API routes
app.use('/api/auth', (req, res) => {
  res.json({
    success: true,
    message: 'Auth API placeholder',
    endpoint: req.originalUrl,
    method: req.method,
    note: 'Authentication endpoints will be implemented here'
  });
});

app.use('/api/shows', (req, res) => {
  res.json({
    success: true,
    message: 'Shows API placeholder',
    endpoint: req.originalUrl,
    method: req.method,
    note: 'Show management endpoints will be implemented here'
  });
});

app.use('/api/bookings', (req, res) => {
  res.json({
    success: true,
    message: 'Bookings API placeholder',
    endpoint: req.originalUrl,
    method: req.method,
    note: 'Booking management endpoints will be implemented here'
  });
});

app.use('/api/admin', (req, res) => {
  res.json({
    success: true,
    message: 'Admin API placeholder',
    endpoint: req.originalUrl,
    method: req.method,
    note: 'Admin endpoints will be implemented here'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found',
    url: req.originalUrl,
    method: req.method
  });
});

// Error handler
app.use((error, req, res, next) => {
  console.error('Error:', error);
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'production' ? 'Something went wrong' : error.message
  });
});

module.exports = app;
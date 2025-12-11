const express = require('express');
const BookingService = require('../services/BookingService');
const Booking = require('../models/Booking');
const { authenticateToken } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validation');
const { bookingLimiter } = require('../middleware/rateLimiter');
const logger = require('../utils/logger');

const router = express.Router();

// Apply authentication to all booking routes
router.use(authenticateToken);

// Create new booking
router.post('/', bookingLimiter, validate(schemas.createBooking), async (req, res) => {
  try {
    const { show_id, seats_requested } = req.body;
    const userId = req.user.id;
    
    const result = await BookingService.createBooking(userId, show_id, seats_requested);
    
    if (result.success) {
      res.status(201).json({
        success: true,
        message: 'Booking created successfully',
        data: result.booking
      });
    } else {
      res.status(400).json({
        success: false,
        error: result.error
      });
    }
    
  } catch (error) {
    logger.error('Booking creation error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create booking'
    });
  }
});

// Confirm booking
router.post('/confirm', validate(schemas.confirmBooking), async (req, res) => {
  try {
    const { booking_reference } = req.body;
    const userId = req.user.id;
    
    const result = await BookingService.confirmBooking(booking_reference, userId);
    
    if (result.success) {
      res.json({
        success: true,
        message: 'Booking confirmed successfully',
        data: result.booking
      });
    } else {
      res.status(400).json({
        success: false,
        error: result.error
      });
    }
    
  } catch (error) {
    logger.error('Booking confirmation error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to confirm booking'
    });
  }
});

// Cancel booking
router.post('/cancel', validate(schemas.confirmBooking), async (req, res) => {
  try {
    const { booking_reference } = req.body;
    const userId = req.user.id;
    
    const result = await BookingService.cancelBooking(booking_reference, userId);
    
    if (result.success) {
      res.json({
        success: true,
        message: result.message
      });
    } else {
      res.status(400).json({
        success: false,
        error: result.error
      });
    }
    
  } catch (error) {
    logger.error('Booking cancellation error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to cancel booking'
    });
  }
});

// Get booking details by reference
router.get('/:booking_reference', async (req, res) => {
  try {
    const { booking_reference } = req.params;
    const userId = req.user.id;
    
    // Validate booking reference format
    if (!/^BK-[A-Z0-9]{8}$/.test(booking_reference)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid booking reference format'
      });
    }
    
    const result = await BookingService.getBookingDetails(booking_reference, userId);
    
    if (result.success) {
      res.json({
        success: true,
        data: result.booking
      });
    } else {
      const statusCode = result.error === 'Booking not found' ? 404 : 400;
      res.status(statusCode).json({
        success: false,
        error: result.error
      });
    }
    
  } catch (error) {
    logger.error('Error fetching booking details:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch booking details'
    });
  }
});

// Get user's booking history
router.get('/', async (req, res) => {
  try {
    const userId = req.user.id;
    const { limit = 20, offset = 0 } = req.query;
    
    // Validate pagination parameters
    const limitNum = parseInt(limit);
    const offsetNum = parseInt(offset);
    
    if (isNaN(limitNum) || limitNum < 1 || limitNum > 100) {
      return res.status(400).json({
        success: false,
        error: 'Invalid limit parameter (1-100)'
      });
    }
    
    if (isNaN(offsetNum) || offsetNum < 0) {
      return res.status(400).json({
        success: false,
        error: 'Invalid offset parameter'
      });
    }
    
    const bookings = await Booking.findByUserId(userId, limitNum, offsetNum);
    
    res.json({
      success: true,
      data: {
        bookings: bookings.map(booking => ({
          id: booking.id,
          booking_reference: booking.booking_reference,
          show_name: booking.show_name,
          start_time: booking.start_time,
          seats_booked: booking.seats_booked,
          total_amount: booking.total_amount,
          status: booking.status,
          booking_time: booking.booking_time,
          expiry_time: booking.expiry_time,
          confirmed_at: booking.confirmed_at
        })),
        pagination: {
          limit: limitNum,
          offset: offsetNum,
          has_more: bookings.length === limitNum
        }
      }
    });
    
  } catch (error) {
    logger.error('Error fetching booking history:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch booking history'
    });
  }
});

module.exports = router;
const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Show = require('../models/Show');
const logger = require('../utils/logger');

class BookingService {
  static async createBooking(userId, showId, seatsRequested) {
    const session = await mongoose.startSession();
    
    try {
      let result;
      
      await session.withTransaction(async () => {
        // 1. Lock and validate the show
        const show = await Show.findById(showId);
        if (!show) {
          throw new Error('Show not found');
        }
        
        if (show.status !== 'active') {
          throw new Error('Show is not available for booking');
        }
        
        if (new Date() > new Date(show.start_time)) {
          throw new Error('Cannot book seats for past shows');
        }
        
        // 2. Attempt to reserve seats with atomic operation
        try {
          await Show.updateAvailableSeats(showId, seatsRequested, session);
        } catch (error) {
          if (error.message === 'Insufficient seats available') {
            throw new Error(`Only ${show.available_seats} seats available, but ${seatsRequested} requested`);
          }
          throw error;
        }
        
        // 3. Calculate total amount
        const totalAmount = show.price * seatsRequested;
        
        // 4. Create booking record
        const bookingData = {
          user_id: userId,
          show_id: showId,
          seats_booked: seatsRequested,
          total_amount: totalAmount
        };
        
        const booking = await Booking.create(bookingData, session);
        
        result = {
          success: true,
          booking: {
            id: booking.id,
            booking_reference: booking.booking_reference,
            show_name: show.name,
            seats_booked: booking.seats_booked,
            total_amount: booking.total_amount,
            status: booking.status,
            expiry_time: booking.expiry_time,
            booking_time: booking.booking_time
          }
        };
      });
      
      logger.info(`Booking created successfully: ${result.booking.booking_reference} for ${seatsRequested} seats`);
      return result;
      
    } catch (error) {
      logger.error(`Booking failed for user ${userId}, show ${showId}:`, error.message);
      
      return {
        success: false,
        error: error.message,
        booking: null
      };
    } finally {
      await session.endSession();
    }
  }
  
  static async confirmBooking(bookingReference, userId) {
    const session = await mongoose.startSession();
    
    try {
      let result;
      
      await session.withTransaction(async () => {
        // Find booking
        const booking = await Booking.findByReference(bookingReference);
        
        if (!booking) {
          throw new Error('Booking not found');
        }
        
        if (booking.user_id.toString() !== userId.toString()) {
          throw new Error('Unauthorized: This booking belongs to another user');
        }
        
        if (booking.status !== 'PENDING') {
          throw new Error(`Cannot confirm booking with status: ${booking.status}`);
        }
        
        if (new Date() > new Date(booking.expiry_time)) {
          throw new Error('Booking has expired');
        }
        
        // Confirm the booking
        const confirmedBooking = await Booking.confirmBooking(booking.id, session);
        
        result = {
          success: true,
          booking: {
            id: confirmedBooking.id,
            booking_reference: confirmedBooking.booking_reference,
            status: confirmedBooking.status,
            confirmed_at: confirmedBooking.confirmed_at
          }
        };
      });
      
      logger.info(`Booking confirmed: ${bookingReference}`);
      return result;
      
    } catch (error) {
      logger.error(`Booking confirmation failed for ${bookingReference}:`, error.message);
      
      return {
        success: false,
        error: error.message
      };
    } finally {
      await session.endSession();
    }
  }
  
  static async cancelBooking(bookingReference, userId) {
    const session = await mongoose.startSession();
    
    try {
      let result;
      
      await session.withTransaction(async () => {
        // Find booking
        const booking = await Booking.findByReference(bookingReference);
        
        if (!booking) {
          throw new Error('Booking not found');
        }
        
        if (booking.user_id.toString() !== userId.toString()) {
          throw new Error('Unauthorized: This booking belongs to another user');
        }
        
        if (booking.status === 'CANCELLED' || booking.status === 'FAILED') {
          throw new Error(`Booking is already ${booking.status.toLowerCase()}`);
        }
        
        // Update booking status
        await Booking.updateStatus(booking.id, 'CANCELLED', session);
        
        // Release seats back to show (only if booking was PENDING or CONFIRMED)
        if (booking.status === 'PENDING' || booking.status === 'CONFIRMED') {
          await Show.releaseSeats(booking.show_id, booking.seats_booked, session);
        }
        
        result = {
          success: true,
          message: 'Booking cancelled successfully'
        };
      });
      
      logger.info(`Booking cancelled: ${bookingReference}`);
      return result;
      
    } catch (error) {
      logger.error(`Booking cancellation failed for ${bookingReference}:`, error.message);
      
      return {
        success: false,
        error: error.message
      };
    } finally {
      await session.endSession();
    }
  }
  
  static async getBookingDetails(bookingReference, userId) {
    try {
      const booking = await Booking.findByReference(bookingReference);
      
      if (!booking) {
        return {
          success: false,
          error: 'Booking not found'
        };
      }
      
      if (booking.user_id !== userId) {
        return {
          success: false,
          error: 'Unauthorized: This booking belongs to another user'
        };
      }
      
      return {
        success: true,
        booking: {
          id: booking.id,
          booking_reference: booking.booking_reference,
          show_name: booking.show_name,
          start_time: booking.start_time,
          seats_booked: booking.seats_booked,
          total_amount: booking.total_amount,
          status: booking.status,
          booking_time: booking.booking_time,
          expiry_time: booking.expiry_time,
          confirmed_at: booking.confirmed_at,
          user_name: booking.full_name,
          user_email: booking.email
        }
      };
      
    } catch (error) {
      logger.error(`Error fetching booking details for ${bookingReference}:`, error.message);
      
      return {
        success: false,
        error: 'Failed to fetch booking details'
      };
    }
  }
}

module.exports = BookingService;
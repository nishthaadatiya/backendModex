const mongoose = require('mongoose');
const logger = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');

const bookingSchema = new mongoose.Schema({
  booking_reference: {
    type: String,
    unique: true,
    required: true
  },
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  show_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Show',
    required: true,
    index: true
  },
  seats_booked: {
    type: Number,
    required: true,
    min: 1
  },
  total_amount: {
    type: Number,
    required: true,
    min: 0
  },
  status: {
    type: String,
    enum: ['PENDING', 'CONFIRMED', 'FAILED', 'CANCELLED'],
    default: 'PENDING',
    index: true
  },
  booking_time: {
    type: Date,
    default: Date.now
  },
  expiry_time: {
    type: Date,
    required: true,
    index: true
  },
  confirmed_at: {
    type: Date
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

// Indexes for performance
bookingSchema.index({ user_id: 1, status: 1 });
bookingSchema.index({ show_id: 1, status: 1 });
bookingSchema.index({ expiry_time: 1, status: 1 });

class Booking {
  static async create(bookingData, session = null) {
    try {
      const {
        user_id,
        show_id,
        seats_booked,
        total_amount
      } = bookingData;

      const booking_reference = `BK-${uuidv4().substring(0, 8).toUpperCase()}`;
      const expiry_minutes = parseInt(process.env.BOOKING_EXPIRY_MINUTES) || 2;
      const expiry_time = new Date(Date.now() + expiry_minutes * 60 * 1000);

      const BookingModel = mongoose.model('Booking', bookingSchema);
      const booking = new BookingModel({
        booking_reference,
        user_id,
        show_id,
        seats_booked,
        total_amount,
        expiry_time
      });

      const options = session ? { session } : {};
      const savedBooking = await booking.save(options);
      
      logger.info(`Booking created: ${savedBooking.booking_reference}`);
      
      return {
        id: savedBooking._id,
        booking_reference: savedBooking.booking_reference,
        user_id: savedBooking.user_id,
        show_id: savedBooking.show_id,
        seats_booked: savedBooking.seats_booked,
        total_amount: savedBooking.total_amount,
        status: savedBooking.status,
        booking_time: savedBooking.booking_time,
        expiry_time: savedBooking.expiry_time
      };
    } catch (error) {
      throw error;
    }
  }

  static async findById(id) {
    try {
      const BookingModel = mongoose.model('Booking', bookingSchema);
      const booking = await BookingModel.findById(id)
        .populate('show_id', 'name start_time')
        .populate('user_id', 'full_name email')
        .lean();
      
      if (!booking) return null;
      
      return {
        id: booking._id,
        booking_reference: booking.booking_reference,
        seats_booked: booking.seats_booked,
        total_amount: booking.total_amount,
        status: booking.status,
        booking_time: booking.booking_time,
        expiry_time: booking.expiry_time,
        confirmed_at: booking.confirmed_at,
        show_name: booking.show_id?.name,
        start_time: booking.show_id?.start_time,
        full_name: booking.user_id?.full_name,
        email: booking.user_id?.email
      };
    } catch (error) {
      throw error;
    }
  }

  static async findByReference(booking_reference) {
    try {
      const BookingModel = mongoose.model('Booking', bookingSchema);
      const booking = await BookingModel.findOne({ booking_reference })
        .populate('show_id', 'name start_time')
        .populate('user_id', 'full_name email')
        .lean();
      
      if (!booking) return null;
      
      return {
        id: booking._id,
        booking_reference: booking.booking_reference,
        user_id: booking.user_id._id,
        show_id: booking.show_id._id,
        seats_booked: booking.seats_booked,
        total_amount: booking.total_amount,
        status: booking.status,
        booking_time: booking.booking_time,
        expiry_time: booking.expiry_time,
        confirmed_at: booking.confirmed_at,
        show_name: booking.show_id?.name,
        start_time: booking.show_id?.start_time,
        full_name: booking.user_id?.full_name,
        email: booking.user_id?.email
      };
    } catch (error) {
      throw error;
    }
  }

  static async findByUserId(user_id, limit = 50, offset = 0) {
    try {
      const BookingModel = mongoose.model('Booking', bookingSchema);
      const bookings = await BookingModel.find({ user_id })
        .populate('show_id', 'name start_time')
        .sort({ booking_time: -1 })
        .limit(limit)
        .skip(offset)
        .lean();

      return bookings.map(booking => ({
        id: booking._id,
        booking_reference: booking.booking_reference,
        seats_booked: booking.seats_booked,
        total_amount: booking.total_amount,
        status: booking.status,
        booking_time: booking.booking_time,
        expiry_time: booking.expiry_time,
        confirmed_at: booking.confirmed_at,
        show_name: booking.show_id?.name,
        start_time: booking.show_id?.start_time
      }));
    } catch (error) {
      throw error;
    }
  }

  static async updateStatus(id, status, session = null) {
    try {
      const BookingModel = mongoose.model('Booking', bookingSchema);
      
      const updateData = {
        status,
        updated_at: new Date()
      };

      if (status === 'CONFIRMED') {
        updateData.confirmed_at = new Date();
      }

      const options = session ? { session, new: true } : { new: true };
      
      const updatedBooking = await BookingModel.findByIdAndUpdate(
        id,
        updateData,
        options
      ).lean();

      if (!updatedBooking) {
        throw new Error('Booking not found');
      }
      
      logger.info(`Booking ${id} status updated to ${status}`);
      
      return {
        id: updatedBooking._id,
        booking_reference: updatedBooking.booking_reference,
        status: updatedBooking.status,
        confirmed_at: updatedBooking.confirmed_at,
        updated_at: updatedBooking.updated_at
      };
    } catch (error) {
      throw error;
    }
  }

  static async confirmBooking(bookingId, session = null) {
    try {
      const BookingModel = mongoose.model('Booking', bookingSchema);
      
      const options = session ? { session } : {};
      
      // Lock the booking record
      const booking = await BookingModel.findById(bookingId, null, options);
      
      if (!booking) {
        throw new Error('Booking not found');
      }

      if (booking.status !== 'PENDING') {
        throw new Error(`Cannot confirm booking with status: ${booking.status}`);
      }

      if (new Date() > new Date(booking.expiry_time)) {
        throw new Error('Booking has expired');
      }

      // Update booking status to CONFIRMED
      const updatedBooking = await this.updateStatus(bookingId, 'CONFIRMED', session);

      logger.info(`Booking ${bookingId} confirmed successfully`);
      return updatedBooking;
    } catch (error) {
      throw error;
    }
  }

  static async processExpiredBookings() {
    try {
      const BookingModel = mongoose.model('Booking', bookingSchema);
      const Show = require('./Show');
      
      // Find expired bookings
      const expiredBookings = await BookingModel.find({
        status: 'PENDING',
        expiry_time: { $lt: new Date() }
      }).lean();

      logger.info(`Found ${expiredBookings.length} expired bookings to process`);

      for (const booking of expiredBookings) {
        const session = await mongoose.startSession();
        
        try {
          await session.withTransaction(async () => {
            // Update booking status to FAILED
            await this.updateStatus(booking._id, 'FAILED', session);
            
            // Release seats back to the show
            await Show.releaseSeats(booking.show_id, booking.seats_booked, session);
          });
          
          logger.info(`Processed expired booking: ${booking.booking_reference}`);
        } catch (error) {
          logger.error(`Error processing expired booking ${booking.booking_reference}:`, error);
        } finally {
          await session.endSession();
        }
      }

      return expiredBookings.length;
    } catch (error) {
      logger.error('Error processing expired bookings:', error);
      throw error;
    }
  }
}

// Register the model
mongoose.model('Booking', bookingSchema);

module.exports = Booking;
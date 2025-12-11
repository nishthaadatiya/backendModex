const mongoose = require('mongoose');
const logger = require('../utils/logger');

const showSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  show_type: {
    type: String,
    enum: ['movie', 'bus', 'doctor', 'event'],
    required: true,
    index: true
  },
  start_time: {
    type: Date,
    required: true,
    index: true
  },
  end_time: {
    type: Date
  },
  total_seats: {
    type: Number,
    required: true,
    min: 1
  },
  available_seats: {
    type: Number,
    required: true,
    min: 0
  },
  price: {
    type: Number,
    required: true,
    min: 0
  },
  status: {
    type: String,
    enum: ['active', 'cancelled', 'completed'],
    default: 'active',
    index: true
  },
  created_by: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  created_by_name: {
    type: String
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

// Indexes for performance
showSchema.index({ start_time: 1, status: 1 });
showSchema.index({ show_type: 1, status: 1 });
showSchema.index({ created_by: 1 });

class Show {
  static async create(showData) {
    try {
      const ShowModel = mongoose.model('Show', showSchema);
      
      const show = new ShowModel({
        ...showData,
        available_seats: showData.total_seats
      });

      const savedShow = await show.save();
      
      logger.info(`Show created: ${savedShow.name} (ID: ${savedShow._id})`);
      
      return {
        id: savedShow._id,
        name: savedShow.name,
        description: savedShow.description,
        show_type: savedShow.show_type,
        start_time: savedShow.start_time,
        end_time: savedShow.end_time,
        total_seats: savedShow.total_seats,
        available_seats: savedShow.available_seats,
        price: savedShow.price,
        status: savedShow.status,
        created_by: savedShow.created_by,
        created_by_name: savedShow.created_by_name,
        created_at: savedShow.created_at
      };
    } catch (error) {
      throw error;
    }
  }

  static async findAll(filters = {}) {
    try {
      const ShowModel = mongoose.model('Show', showSchema);
      
      let query = {};
      
      if (filters.show_type) {
        query.show_type = filters.show_type;
      }
      
      if (filters.status) {
        query.status = filters.status;
      } else {
        query.status = 'active'; // Default to active shows
      }
      
      if (filters.start_date || filters.end_date) {
        query.start_time = {};
        if (filters.start_date) {
          query.start_time.$gte = new Date(filters.start_date);
        }
        if (filters.end_date) {
          query.start_time.$lte = new Date(filters.end_date);
        }
      }

      const shows = await ShowModel.find(query)
        .populate('created_by', 'full_name')
        .sort({ start_time: 1 })
        .lean();

      return shows.map(show => ({
        id: show._id,
        name: show.name,
        description: show.description,
        show_type: show.show_type,
        start_time: show.start_time,
        end_time: show.end_time,
        total_seats: show.total_seats,
        available_seats: show.available_seats,
        price: show.price,
        status: show.status,
        created_by_name: show.created_by?.full_name || show.created_by_name,
        created_at: show.created_at
      }));
    } catch (error) {
      throw error;
    }
  }

  static async findById(id) {
    try {
      const ShowModel = mongoose.model('Show', showSchema);
      const show = await ShowModel.findById(id)
        .populate('created_by', 'full_name')
        .lean();
      
      if (!show) return null;
      
      return {
        id: show._id,
        name: show.name,
        description: show.description,
        show_type: show.show_type,
        start_time: show.start_time,
        end_time: show.end_time,
        total_seats: show.total_seats,
        available_seats: show.available_seats,
        price: show.price,
        status: show.status,
        created_by: show.created_by._id,
        created_by_name: show.created_by?.full_name || show.created_by_name,
        created_at: show.created_at
      };
    } catch (error) {
      throw error;
    }
  }

  static async updateAvailableSeats(showId, seatsToReserve, session = null) {
    try {
      const ShowModel = mongoose.model('Show', showSchema);
      
      const options = session ? { session } : {};
      
      // Use findOneAndUpdate with atomic operation
      const updatedShow = await ShowModel.findOneAndUpdate(
        {
          _id: showId,
          available_seats: { $gte: seatsToReserve }
        },
        {
          $inc: { available_seats: -seatsToReserve }
        },
        {
          new: true,
          ...options
        }
      );

      if (!updatedShow) {
        throw new Error('Insufficient seats available');
      }

      logger.info(`Updated available seats for show ${showId}: ${updatedShow.available_seats + seatsToReserve} -> ${updatedShow.available_seats}`);
      
      return updatedShow;
    } catch (error) {
      throw error;
    }
  }

  static async releaseSeats(showId, seatsToRelease, session = null) {
    try {
      const ShowModel = mongoose.model('Show', showSchema);
      
      const options = session ? { session } : {};
      
      const updatedShow = await ShowModel.findByIdAndUpdate(
        showId,
        {
          $inc: { available_seats: seatsToRelease }
        },
        {
          new: true,
          ...options
        }
      );

      if (!updatedShow) {
        throw new Error('Show not found');
      }

      logger.info(`Released ${seatsToRelease} seats for show ${showId}`);
      
      return updatedShow;
    } catch (error) {
      throw error;
    }
  }

  static async updateStatus(showId, status) {
    try {
      const ShowModel = mongoose.model('Show', showSchema);
      
      const updatedShow = await ShowModel.findByIdAndUpdate(
        showId,
        { status, updated_at: new Date() },
        { new: true, lean: true }
      );

      if (!updatedShow) {
        throw new Error('Show not found');
      }

      logger.info(`Show ${showId} status updated to ${status}`);
      
      return {
        id: updatedShow._id,
        status: updatedShow.status,
        updated_at: updatedShow.updated_at
      };
    } catch (error) {
      throw error;
    }
  }
}

// Register the model
mongoose.model('Show', showSchema);

module.exports = Show;
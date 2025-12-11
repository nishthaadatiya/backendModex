const express = require('express');
const mongoose = require('mongoose');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const logger = require('../utils/logger');

const router = express.Router();

// Apply authentication and admin check to all routes
router.use(authenticateToken);
router.use(requireAdmin);

// Get dashboard analytics
router.get('/analytics', async (req, res) => {
  try {
    const User = mongoose.model('User');
    const Show = mongoose.model('Show');
    const Booking = mongoose.model('Booking');
    
    // Get overall statistics
    const [
      totalShows,
      activeShows,
      totalBookings,
      confirmedBookings,
      pendingBookings,
      cancelledBookings,
      totalUsers,
      revenueData,
      seatsBookedData
    ] = await Promise.all([
      Show.countDocuments(),
      Show.countDocuments({ status: 'active' }),
      Booking.countDocuments(),
      Booking.countDocuments({ status: 'CONFIRMED' }),
      Booking.countDocuments({ status: 'PENDING' }),
      Booking.countDocuments({ status: 'CANCELLED' }),
      User.countDocuments(),
      Booking.aggregate([
        { $match: { status: 'CONFIRMED' } },
        { $group: { _id: null, total: { $sum: '$total_amount' } } }
      ]),
      Booking.aggregate([
        { $match: { status: { $in: ['CONFIRMED', 'PENDING'] } } },
        { $group: { _id: null, total: { $sum: '$seats_booked' } } }
      ])
    ]);
    
    const totalRevenue = revenueData[0]?.total || 0;
    const totalSeatsBooked = seatsBookedData[0]?.total || 0;
    
    // Get revenue by show type
    const revenueByType = await Booking.aggregate([
      {
        $lookup: {
          from: 'shows',
          localField: 'show_id',
          foreignField: '_id',
          as: 'show'
        }
      },
      { $unwind: '$show' },
      {
        $group: {
          _id: '$show.show_type',
          bookings_count: { $sum: 1 },
          revenue: {
            $sum: {
              $cond: [
                { $eq: ['$status', 'CONFIRMED'] },
                '$total_amount',
                0
              ]
            }
          },
          seats_booked: {
            $sum: {
              $cond: [
                { $in: ['$status', ['CONFIRMED', 'PENDING']] },
                '$seats_booked',
                0
              ]
            }
          }
        }
      },
      { $sort: { revenue: -1 } }
    ]);
    
    // Get recent bookings
    const recentBookings = await Booking.find()
      .populate('show_id', 'name show_type start_time')
      .populate('user_id', 'full_name email')
      .sort({ booking_time: -1 })
      .limit(10)
      .lean();
    
    // Get top performing shows
    const topShows = await Show.aggregate([
      {
        $lookup: {
          from: 'bookings',
          localField: '_id',
          foreignField: 'show_id',
          as: 'bookings'
        }
      },
      {
        $addFields: {
          total_bookings: { $size: '$bookings' },
          revenue: {
            $sum: {
              $map: {
                input: {
                  $filter: {
                    input: '$bookings',
                    cond: { $eq: ['$$this.status', 'CONFIRMED'] }
                  }
                },
                as: 'booking',
                in: '$$booking.total_amount'
              }
            }
          },
          seats_booked: {
            $sum: {
              $map: {
                input: {
                  $filter: {
                    input: '$bookings',
                    cond: { $in: ['$$this.status', ['CONFIRMED', 'PENDING']] }
                  }
                },
                as: 'booking',
                in: '$$booking.seats_booked'
              }
            }
          }
        }
      },
      {
        $addFields: {
          occupancy_rate: {
            $multiply: [
              {
                $divide: [
                  { $subtract: ['$total_seats', '$available_seats'] },
                  '$total_seats'
                ]
              },
              100
            ]
          }
        }
      },
      { $sort: { revenue: -1 } },
      { $limit: 5 }
    ]);
    
    res.json({
      success: true,
      data: {
        overview: {
          total_shows: totalShows,
          active_shows: activeShows,
          total_bookings: totalBookings,
          confirmed_bookings: confirmedBookings,
          pending_bookings: pendingBookings,
          cancelled_bookings: cancelledBookings,
          total_users: totalUsers,
          total_revenue: totalRevenue,
          total_seats_booked: totalSeatsBooked
        },
        revenue_by_type: revenueByType.map(item => ({
          show_type: item._id,
          bookings_count: item.bookings_count,
          revenue: item.revenue,
          seats_booked: item.seats_booked
        })),
        recent_bookings: recentBookings.map(booking => ({
          id: booking._id,
          booking_reference: booking.booking_reference,
          seats_booked: booking.seats_booked,
          total_amount: booking.total_amount,
          status: booking.status,
          booking_time: booking.booking_time,
          expiry_time: booking.expiry_time,
          confirmed_at: booking.confirmed_at,
          show_name: booking.show_id?.name,
          show_type: booking.show_id?.show_type,
          start_time: booking.show_id?.start_time,
          user_name: booking.user_id?.full_name,
          user_email: booking.user_id?.email
        })),
        top_shows: topShows.map(show => ({
          id: show._id,
          name: show.name,
          show_type: show.show_type,
          total_seats: show.total_seats,
          available_seats: show.available_seats,
          price: show.price,
          start_time: show.start_time,
          total_bookings: show.total_bookings,
          revenue: show.revenue,
          seats_booked: show.seats_booked,
          occupancy_rate: show.occupancy_rate.toFixed(1)
        }))
      }
    });
    
  } catch (error) {
    logger.error('Error fetching admin analytics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch analytics data'
    });
  }
});

// Get all bookings with user details (paginated)
router.get('/bookings', async (req, res) => {
  try {
    const { limit = 20, offset = 0, status, show_type } = req.query;
    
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
    
    const Booking = mongoose.model('Booking');
    
    let matchQuery = {};
    if (status) {
      matchQuery.status = status;
    }
    
    let pipeline = [
      {
        $lookup: {
          from: 'shows',
          localField: 'show_id',
          foreignField: '_id',
          as: 'show'
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: 'user_id',
          foreignField: '_id',
          as: 'user'
        }
      },
      { $unwind: '$show' },
      { $unwind: '$user' }
    ];
    
    if (Object.keys(matchQuery).length > 0) {
      pipeline.push({ $match: matchQuery });
    }
    
    if (show_type) {
      pipeline.push({ $match: { 'show.show_type': show_type } });
    }
    
    pipeline.push(
      { $sort: { booking_time: -1 } },
      { $skip: offsetNum },
      { $limit: limitNum }
    );
    
    const bookings = await Booking.aggregate(pipeline);
    
    // Get total count
    let countPipeline = [
      {
        $lookup: {
          from: 'shows',
          localField: 'show_id',
          foreignField: '_id',
          as: 'show'
        }
      },
      { $unwind: '$show' }
    ];
    
    if (Object.keys(matchQuery).length > 0) {
      countPipeline.push({ $match: matchQuery });
    }
    
    if (show_type) {
      countPipeline.push({ $match: { 'show.show_type': show_type } });
    }
    
    countPipeline.push({ $count: 'total' });
    
    const countResult = await Booking.aggregate(countPipeline);
    const totalCount = countResult[0]?.total || 0;
    
    res.json({
      success: true,
      data: {
        bookings: bookings.map(booking => ({
          id: booking._id,
          booking_reference: booking.booking_reference,
          seats_booked: booking.seats_booked,
          total_amount: booking.total_amount,
          status: booking.status,
          booking_time: booking.booking_time,
          expiry_time: booking.expiry_time,
          confirmed_at: booking.confirmed_at,
          show_name: booking.show.name,
          show_type: booking.show.show_type,
          start_time: booking.show.start_time,
          show_price: booking.show.price,
          user_name: booking.user.full_name,
          user_email: booking.user.email,
          user_phone: booking.user.phone
        })),
        pagination: {
          limit: limitNum,
          offset: offsetNum,
          total: totalCount,
          has_more: offsetNum + limitNum < totalCount
        }
      }
    });
    
  } catch (error) {
    logger.error('Error fetching admin bookings:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch bookings data'
    });
  }
});

// Get users list with booking statistics
router.get('/users', async (req, res) => {
  try {
    const { limit = 20, offset = 0 } = req.query;
    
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
    
    const User = mongoose.model('User');
    
    const users = await User.aggregate([
      {
        $lookup: {
          from: 'bookings',
          localField: '_id',
          foreignField: 'user_id',
          as: 'bookings'
        }
      },
      {
        $addFields: {
          total_bookings: { $size: '$bookings' },
          confirmed_bookings: {
            $size: {
              $filter: {
                input: '$bookings',
                cond: { $eq: ['$$this.status', 'CONFIRMED'] }
              }
            }
          },
          pending_bookings: {
            $size: {
              $filter: {
                input: '$bookings',
                cond: { $eq: ['$$this.status', 'PENDING'] }
              }
            }
          },
          cancelled_bookings: {
            $size: {
              $filter: {
                input: '$bookings',
                cond: { $eq: ['$$this.status', 'CANCELLED'] }
              }
            }
          },
          total_spent: {
            $sum: {
              $map: {
                input: {
                  $filter: {
                    input: '$bookings',
                    cond: { $eq: ['$$this.status', 'CONFIRMED'] }
                  }
                },
                as: 'booking',
                in: '$$booking.total_amount'
              }
            }
          }
        }
      },
      { $sort: { total_spent: -1, created_at: -1 } },
      { $skip: offsetNum },
      { $limit: limitNum }
    ]);
    
    // Get total count
    const totalCount = await User.countDocuments();
    
    res.json({
      success: true,
      data: {
        users: users.map(user => ({
          id: user._id,
          email: user.email,
          full_name: user.full_name,
          phone: user.phone,
          role: user.role,
          created_at: user.created_at,
          total_bookings: user.total_bookings,
          confirmed_bookings: user.confirmed_bookings,
          pending_bookings: user.pending_bookings,
          cancelled_bookings: user.cancelled_bookings,
          total_spent: user.total_spent
        })),
        pagination: {
          limit: limitNum,
          offset: offsetNum,
          total: totalCount,
          has_more: offsetNum + limitNum < totalCount
        }
      }
    });
    
  } catch (error) {
    logger.error('Error fetching users data:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch users data'
    });
  }
});

module.exports = router;
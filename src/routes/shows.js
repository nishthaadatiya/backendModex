const express = require('express');
const Show = require('../models/Show');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validation');
const logger = require('../utils/logger');

const router = express.Router();

// Get all shows (public endpoint with optional filters)
router.get('/', async (req, res) => {
  try {
    const { show_type, start_date, end_date } = req.query;
    
    const filters = {};
    if (show_type) filters.show_type = show_type;
    if (start_date) filters.start_date = start_date;
    if (end_date) filters.end_date = end_date;
    
    const shows = await Show.findAll(filters);
    
    res.json({
      success: true,
      data: {
        shows: shows.map(show => ({
          id: show.id,
          name: show.name,
          description: show.description,
          show_type: show.show_type,
          start_time: show.start_time,
          end_time: show.end_time,
          total_seats: show.total_seats,
          available_seats: show.available_seats,
          price: show.price,
          status: show.status,
          created_by_name: show.created_by_name
        }))
      }
    });
    
  } catch (error) {
    logger.error('Error fetching shows:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch shows'
    });
  }
});

// Get show by ID (public endpoint)
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Validate ObjectId format
    if (!id || !id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid show ID format'
      });
    }
    
    const show = await Show.findById(id);
    
    if (!show) {
      return res.status(404).json({
        success: false,
        error: 'Show not found'
      });
    }
    
    res.json({
      success: true,
      data: {
        show: {
          id: show.id,
          name: show.name,
          description: show.description,
          show_type: show.show_type,
          start_time: show.start_time,
          end_time: show.end_time,
          total_seats: show.total_seats,
          available_seats: show.available_seats,
          price: show.price,
          status: show.status,
          created_by_name: show.created_by_name,
          created_at: show.created_at
        }
      }
    });
    
  } catch (error) {
    logger.error('Error fetching show:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch show'
    });
  }
});

// Create new show (admin only)
router.post('/', authenticateToken, requireAdmin, validate(schemas.createShow), async (req, res) => {
  try {
    const {
      name,
      description,
      show_type,
      start_time,
      end_time,
      total_seats,
      price
    } = req.body;
    
    const showData = {
      name,
      description,
      show_type,
      start_time,
      end_time,
      total_seats,
      price,
      created_by: req.user.id
    };
    
    const show = await Show.create(showData);
    
    res.status(201).json({
      success: true,
      message: 'Show created successfully',
      data: {
        show: {
          id: show.id,
          name: show.name,
          description: show.description,
          show_type: show.show_type,
          start_time: show.start_time,
          end_time: show.end_time,
          total_seats: show.total_seats,
          available_seats: show.available_seats,
          price: show.price,
          status: show.status
        }
      }
    });
    
  } catch (error) {
    logger.error('Error creating show:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create show'
    });
  }
});

// Update show (admin only)
router.put('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Validate ObjectId format
    if (!id || !id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid show ID format'
      });
    }
    
    // Check if show exists
    const existingShow = await Show.findById(id);
    if (!existingShow) {
      return res.status(404).json({
        success: false,
        error: 'Show not found'
      });
    }
    
    // For now, we'll implement basic status updates
    // In a full implementation, you'd want more sophisticated update logic
    const { status } = req.body;
    
    if (status && !['active', 'cancelled', 'completed'].includes(status)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid status value'
      });
    }
    
    // This is a simplified update - in production you'd want more fields
    res.json({
      success: true,
      message: 'Show update functionality would be implemented here',
      data: {
        show: existingShow
      }
    });
    
  } catch (error) {
    logger.error('Error updating show:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update show'
    });
  }
});

// Delete show (admin only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Validate ObjectId format
    if (!id || !id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid show ID format'
      });
    }
    
    const show = await Show.delete(id);
    
    if (!show) {
      return res.status(404).json({
        success: false,
        error: 'Show not found'
      });
    }
    
    res.json({
      success: true,
      message: 'Show cancelled successfully',
      data: {
        show: {
          id: show.id,
          name: show.name,
          status: show.status
        }
      }
    });
    
  } catch (error) {
    logger.error('Error deleting show:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to cancel show'
    });
  }
});

module.exports = router;
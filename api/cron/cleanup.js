require('dotenv').config();

const database = require('../../src/config/database');
const BookingCleanupJob = require('../../src/jobs/bookingCleanup');
const logger = require('../../src/utils/logger');

module.exports = async (req, res) => {
  try {
    // Verify this is a cron request (optional security check)
    const authHeader = req.headers.authorization;
    if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Connect to database
    await database.connect();
    
    // Run cleanup job
    await BookingCleanupJob.runCleanup();
    
    logger.info('Cron job completed successfully');
    
    res.status(200).json({
      success: true,
      message: 'Cleanup job completed',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    logger.error('Cron job failed:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};
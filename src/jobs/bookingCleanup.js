const cron = require('node-cron');
const Booking = require('../models/Booking');
const logger = require('../utils/logger');

class BookingCleanupJob {
  static start() {
    // In serverless environments, don't start cron jobs
    if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
      logger.info('Serverless environment detected - cron jobs handled externally');
      return;
    }
    
    // Run every minute to check for expired bookings (local development only)
    const cleanupInterval = process.env.CLEANUP_INTERVAL_MINUTES || 1;
    const cronExpression = `*/${cleanupInterval} * * * *`;
    
    logger.info(`Starting booking cleanup job with interval: ${cleanupInterval} minute(s)`);
    
    cron.schedule(cronExpression, async () => {
      try {
        logger.info('Running booking cleanup job...');
        
        const result = await Booking.processExpiredBookings();
        
        if (result.processed > 0) {
          logger.info(`Booking cleanup completed: ${result.processed} expired bookings processed`);
        } else {
          logger.debug('Booking cleanup completed: No expired bookings found');
        }
        
      } catch (error) {
        logger.error('Booking cleanup job failed:', error);
      }
    });
    
    logger.info('Booking cleanup job scheduled successfully');
  }
  
  static async runCleanup() {
    try {
      logger.info('Running booking cleanup...');
      
      const result = await Booking.processExpiredBookings();
      
      logger.info(`Cleanup completed: ${result.processed} expired bookings processed`);
      return result;
      
    } catch (error) {
      logger.error('Booking cleanup failed:', error);
      throw error;
    }
  }
  
  static async runOnce() {
    return this.runCleanup();
  }
}

module.exports = BookingCleanupJob;
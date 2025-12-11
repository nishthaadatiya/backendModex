const cron = require('node-cron');
const Booking = require('../models/Booking');
const logger = require('../utils/logger');

class BookingCleanupJob {
  static start() {
    // Run every minute to check for expired bookings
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
  
  static async runOnce() {
    try {
      logger.info('Running one-time booking cleanup...');
      
      const result = await Booking.processExpiredBookings();
      
      logger.info(`One-time cleanup completed: ${result.processed} expired bookings processed`);
      return result;
      
    } catch (error) {
      logger.error('One-time booking cleanup failed:', error);
      throw error;
    }
  }
}

module.exports = BookingCleanupJob;
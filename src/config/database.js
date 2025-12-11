const mongoose = require('mongoose');
const logger = require('../utils/logger');

class Database {
  constructor() {
    this.connection = null;
  }

  async connect() {
    try {
      // In serverless environments, reuse existing connections
      if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
      }

      if (mongoose.connection.readyState === 2) {
        // Connection is connecting, wait for it
        return new Promise((resolve, reject) => {
          mongoose.connection.once('connected', () => resolve(mongoose.connection));
          mongoose.connection.once('error', reject);
        });
      }

      const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/ticket_booking';
      
      const options = {
        maxPoolSize: 5, // Reduced for serverless
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
        bufferCommands: false,
        bufferMaxEntries: 0, // Disable mongoose buffering
        useNewUrlParser: true,
        useUnifiedTopology: true
      };

      this.connection = await mongoose.connect(mongoUri, options);
      
      logger.info('Connected to MongoDB database');
      
      // Handle connection events
      mongoose.connection.on('error', (error) => {
        logger.error('MongoDB connection error:', error);
      });

      mongoose.connection.on('disconnected', () => {
        logger.warn('MongoDB disconnected');
      });

      return this.connection;
    } catch (error) {
      logger.error('Failed to connect to MongoDB:', error);
      throw error;
    }
  }

  async disconnect() {
    try {
      if (this.connection) {
        await mongoose.disconnect();
        this.connection = null;
        logger.info('Disconnected from MongoDB');
      }
    } catch (error) {
      logger.error('Error disconnecting from MongoDB:', error);
      throw error;
    }
  }

  getConnection() {
    return this.connection;
  }

  isConnected() {
    return mongoose.connection.readyState === 1;
  }
}

// Create singleton instance
const database = new Database();

module.exports = database;
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });

const database = require('../config/database');
const User = require('../models/User');
const Show = require('../models/Show');
const logger = require('../utils/logger');

async function seedDatabase() {
  try {
    // Connect to database
    await database.connect();
    
    logger.info('Starting database seeding...');
    
    // Create admin user
    const adminUser = await User.create({
      email: 'admin@ticketbooking.com',
      password: 'admin123',
      full_name: 'System Administrator',
      phone: '+1234567890',
      role: 'admin'
    });
    
    logger.info(`Admin user created: ${adminUser.email}`);
    
    // Create regular user
    const regularUser = await User.create({
      email: 'user@example.com',
      password: 'user123',
      full_name: 'John Doe',
      phone: '+1987654321',
      role: 'user'
    });
    
    logger.info(`Regular user created: ${regularUser.email}`);
    
    // Create sample shows
    const shows = [
      {
        name: 'Avengers: Endgame',
        description: 'Epic superhero movie finale',
        show_type: 'movie',
        start_time: new Date(Date.now() + 24 * 60 * 60 * 1000), // Tomorrow
        end_time: new Date(Date.now() + 24 * 60 * 60 * 1000 + 3 * 60 * 60 * 1000), // +3 hours
        total_seats: 100,
        price: 15.99,
        created_by: adminUser.id,
        created_by_name: adminUser.full_name
      },
      {
        name: 'Mumbai to Delhi Express',
        description: 'Comfortable bus journey with AC',
        show_type: 'bus',
        start_time: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000), // Day after tomorrow
        end_time: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000 + 8 * 60 * 60 * 1000), // +8 hours
        total_seats: 40,
        price: 25.50,
        created_by: adminUser.id,
        created_by_name: adminUser.full_name
      },
      {
        name: 'Dr. Smith - Cardiology',
        description: 'Consultation with experienced cardiologist',
        show_type: 'doctor',
        start_time: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 days from now
        end_time: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000 + 30 * 60 * 1000), // +30 minutes
        total_seats: 1,
        price: 100.00,
        created_by: adminUser.id,
        created_by_name: adminUser.full_name
      },
      {
        name: 'Tech Conference 2024',
        description: 'Annual technology conference with industry leaders',
        show_type: 'event',
        start_time: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 1 week from now
        end_time: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000 + 8 * 60 * 60 * 1000), // +8 hours
        total_seats: 500,
        price: 199.99,
        created_by: adminUser.id,
        created_by_name: adminUser.full_name
      }
    ];
    
    for (const showData of shows) {
      const show = await Show.create(showData);
      logger.info(`Show created: ${show.name} (ID: ${show.id})`);
    }
    
    logger.info('Database seeding completed successfully');
    
  } catch (error) {
    logger.error('Database seeding failed:', error);
    throw error;
  }
}

// Run seeding if this file is executed directly
if (require.main === module) {
  seedDatabase()
    .then(async () => {
      logger.info('Seeding completed');
      await database.disconnect();
      process.exit(0);
    })
    .catch(async (error) => {
      logger.error('Seeding error:', error);
      await database.disconnect();
      process.exit(1);
    });
}

module.exports = { seedDatabase };
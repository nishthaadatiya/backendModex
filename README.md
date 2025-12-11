# Ticket Booking System Backend

A scalable, high-concurrency ticket booking system built with Node.js, Express.js, and PostgreSQL. Designed to handle platforms like RedBus, BookMyShow, or doctor appointment booking systems.

## 🚀 Features

- **High Concurrency Handling**: Row-level locking and database transactions prevent race conditions
- **Automatic Booking Expiry**: Bookings expire after 2 minutes if not confirmed
- **Multi-type Support**: Movies, bus trips, doctor appointments, and events
- **Robust Authentication**: JWT-based auth with role-based access control
- **Rate Limiting**: Prevents abuse with configurable rate limits
- **Comprehensive Logging**: Winston-based logging for monitoring and debugging
- **Redis Caching**: Optional Redis integration for session management
- **API Documentation**: RESTful API with comprehensive error handling

## 🏗️ Architecture

### Core Components

1. **Database Layer**: PostgreSQL with optimized schema and indexes
2. **Service Layer**: Business logic with transaction management
3. **API Layer**: Express.js routes with validation and authentication
4. **Background Jobs**: Automated cleanup of expired bookings
5. **Caching Layer**: Redis for session management and performance

### Concurrency Control

- **Row-level Locking**: `SELECT ... FOR UPDATE` prevents race conditions
- **Database Transactions**: ACID compliance for booking operations
- **Atomic Operations**: Seat availability updates are atomic
- **Optimistic Locking**: Version-based conflict resolution

## 📋 Prerequisites

- Node.js (v16 or higher)
- PostgreSQL (v12 or higher)
- Redis (v6 or higher) - Optional but recommended
- npm or yarn

## 🛠️ Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd backend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment Setup**
   ```bash
   cp .env.example .env
   # Edit .env with your database and Redis credentials
   ```

4. **Database Setup**
   ```bash
   # Create PostgreSQL database
   createdb ticket_booking
   
   # Run migrations
   npm run migrate
   
   # Seed sample data (optional)
   npm run seed
   ```

5. **Start the server**
   ```bash
   # Development
   npm run dev
   
   # Production
   npm start
   ```

## 🔧 Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | 3000 |
| `DB_HOST` | PostgreSQL host | localhost |
| `DB_PORT` | PostgreSQL port | 5432 |
| `DB_NAME` | Database name | ticket_booking |
| `DB_USER` | Database user | postgres |
| `DB_PASSWORD` | Database password | password |
| `REDIS_HOST` | Redis host | localhost |
| `REDIS_PORT` | Redis port | 6379 |
| `JWT_SECRET` | JWT signing secret | (required) |
| `BOOKING_EXPIRY_MINUTES` | Booking expiry time | 2 |
| `CLEANUP_INTERVAL_MINUTES` | Cleanup job interval | 1 |

## 📚 API Documentation

### Authentication

#### Register User
```http
POST /api/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123",
  "full_name": "John Doe",
  "phone": "+1234567890",
  "role": "user"
}
```

#### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123"
}
```

### Shows Management

#### Get All Shows
```http
GET /api/shows?show_type=movie&start_date=2024-01-01
```

#### Create Show (Admin Only)
```http
POST /api/shows
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Avengers: Endgame",
  "description": "Epic superhero movie",
  "show_type": "movie",
  "start_time": "2024-12-15T19:00:00Z",
  "end_time": "2024-12-15T22:00:00Z",
  "total_seats": 100,
  "price": 15.99
}
```

### Booking Operations

#### Create Booking
```http
POST /api/bookings
Authorization: Bearer <token>
Content-Type: application/json

{
  "show_id": 1,
  "seats_requested": 2
}
```

#### Confirm Booking
```http
POST /api/bookings/confirm
Authorization: Bearer <token>
Content-Type: application/json

{
  "booking_reference": "BK-ABC12345"
}
```

#### Get Booking Details
```http
GET /api/bookings/BK-ABC12345
Authorization: Bearer <token>
```

#### Cancel Booking
```http
POST /api/bookings/cancel
Authorization: Bearer <token>
Content-Type: application/json

{
  "booking_reference": "BK-ABC12345"
}
```

## 🔒 Security Features

- **JWT Authentication**: Secure token-based authentication
- **Rate Limiting**: Configurable rate limits per endpoint
- **Input Validation**: Joi-based request validation
- **SQL Injection Prevention**: Parameterized queries
- **CORS Protection**: Configurable CORS policies
- **Helmet Security**: Security headers middleware

## 📊 Database Schema

### Key Tables

- **users**: User accounts and authentication
- **shows**: Events/trips/appointments with seat management
- **bookings**: Booking records with status tracking
- **seat_reservations**: Temporary seat locks during booking

### Indexes

Optimized indexes for:
- Show queries by type, date, and status
- Booking queries by user and status
- Expiry time lookups for cleanup jobs

## 🚀 Scaling Considerations

### Database Scaling
- **Read Replicas**: Separate read/write operations
- **Sharding**: Partition by show type or date
- **Connection Pooling**: Optimized connection management

### Application Scaling
- **Horizontal Scaling**: Stateless application design
- **Load Balancing**: Multiple server instances
- **Caching Strategy**: Redis for session and frequently accessed data

### Performance Optimization
- **Database Indexes**: Optimized for common queries
- **Connection Pooling**: Efficient database connections
- **Background Jobs**: Async processing for cleanup tasks

## 🧪 Testing

```bash
# Run tests
npm test

# Run with coverage
npm run test:coverage
```

## 📝 Logging

Logs are written to:
- `logs/error.log`: Error-level logs
- `logs/combined.log`: All logs
- Console: Development environment

## 🔄 Background Jobs

### Booking Cleanup Job
- Runs every minute (configurable)
- Processes expired PENDING bookings
- Releases seats back to shows
- Updates booking status to FAILED

## 🚨 Error Handling

- Comprehensive error responses
- Structured error logging
- Graceful degradation
- Transaction rollback on failures

## 📈 Monitoring

Key metrics to monitor:
- Booking success/failure rates
- Database connection pool usage
- API response times
- Background job execution

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## 📄 License

This project is licensed under the MIT License.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Check the logs for error details
- Review the API documentation

---

**Built with ❤️ for high-concurrency ticket booking systems**
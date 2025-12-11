# Ticket Booking System - System Design Document

## 1. Executive Summary

This document outlines the system design for a scalable ticket booking platform capable of handling high-concurrency scenarios similar to RedBus, BookMyShow, or appointment booking systems. The system is designed to prevent race conditions, handle overbooking scenarios, and scale to production-grade requirements.

## 2. System Architecture

### 2.1 High-Level Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Load Balancer │    │   API Gateway   │    │   CDN/Cache     │
│   (Nginx/ALB)   │    │   (Kong/AWS)    │    │   (CloudFlare)  │
└─────────┬───────┘    └─────────┬───────┘    └─────────┬───────┘
          │                      │                      │
          └──────────────────────┼──────────────────────┘
                                 │
         ┌───────────────────────┼───────────────────────┐
         │                       │                       │
┌────────▼────────┐    ┌────────▼────────┐    ┌────────▼────────┐
│  App Server 1   │    │  App Server 2   │    │  App Server N   │
│  (Node.js)      │    │  (Node.js)      │    │  (Node.js)      │
└────────┬────────┘    └────────┬────────┘    └────────┬────────┘
         │                      │                      │
         └──────────────────────┼──────────────────────┘
                                │
    ┌───────────────────────────┼───────────────────────────┐
    │                           │                           │
┌───▼────┐              ┌──────▼──────┐              ┌─────▼─────┐
│ Redis  │              │ PostgreSQL  │              │ Message   │
│ Cache  │              │ Primary     │              │ Queue     │
│        │              │             │              │ (RabbitMQ)│
└────────┘              └─────┬───────┘              └───────────┘
                              │
                    ┌─────────▼─────────┐
                    │ PostgreSQL        │
                    │ Read Replicas     │
                    └───────────────────┘
```

### 2.2 Core Components

#### 2.2.1 Application Layer
- **Node.js/Express.js**: RESTful API server
- **JWT Authentication**: Stateless authentication
- **Rate Limiting**: Request throttling and abuse prevention
- **Input Validation**: Joi-based request validation
- **Logging**: Winston for structured logging

#### 2.2.2 Database Layer
- **PostgreSQL Primary**: Write operations and critical reads
- **Read Replicas**: Distributed read operations
- **Connection Pooling**: Optimized database connections
- **Row-level Locking**: Concurrency control

#### 2.2.3 Caching Layer
- **Redis**: Session storage, frequently accessed data
- **Application Cache**: In-memory caching for static data
- **CDN**: Static asset delivery

#### 2.2.4 Message Queue
- **Background Jobs**: Booking expiry processing
- **Event Processing**: Asynchronous operations
- **Notification System**: Email/SMS notifications

## 3. Database Design

### 3.1 Schema Design

#### Core Tables

```sql
-- Users table with role-based access
users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    phone VARCHAR(20),
    role VARCHAR(20) DEFAULT 'user',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Shows/Events with seat management
shows (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    show_type VARCHAR(50) NOT NULL,
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP,
    total_seats INTEGER NOT NULL,
    available_seats INTEGER NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    status VARCHAR(20) DEFAULT 'active',
    created_by INTEGER REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Bookings with expiry management
bookings (
    id SERIAL PRIMARY KEY,
    booking_reference VARCHAR(50) UNIQUE NOT NULL,
    user_id INTEGER NOT NULL REFERENCES users(id),
    show_id INTEGER NOT NULL REFERENCES shows(id),
    seats_booked INTEGER NOT NULL,
    total_amount DECIMAL(10,2) NOT NULL,
    status VARCHAR(20) DEFAULT 'PENDING',
    booking_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expiry_time TIMESTAMP NOT NULL,
    confirmed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### 3.2 Indexing Strategy

```sql
-- Performance indexes
CREATE INDEX idx_shows_start_time ON shows(start_time);
CREATE INDEX idx_shows_status_type ON shows(status, show_type);
CREATE INDEX idx_bookings_user_status ON bookings(user_id, status);
CREATE INDEX idx_bookings_expiry ON bookings(expiry_time) WHERE status = 'PENDING';
CREATE INDEX idx_bookings_show_status ON bookings(show_id, status);
```

### 3.3 Database Scaling Strategy

#### 3.3.1 Vertical Scaling
- **CPU**: Multi-core processors for concurrent connections
- **Memory**: Large RAM for connection pooling and caching
- **Storage**: SSD storage with high IOPS

#### 3.3.2 Horizontal Scaling
- **Read Replicas**: Separate read traffic from writes
- **Sharding**: Partition by show type or geographical region
- **Connection Pooling**: PgBouncer for connection management

#### 3.3.3 Partitioning Strategy
```sql
-- Partition bookings by date for better performance
CREATE TABLE bookings_2024_q1 PARTITION OF bookings
FOR VALUES FROM ('2024-01-01') TO ('2024-04-01');

CREATE TABLE bookings_2024_q2 PARTITION OF bookings
FOR VALUES FROM ('2024-04-01') TO ('2024-07-01');
```

## 4. Concurrency Control Mechanisms

### 4.1 Database-Level Concurrency

#### 4.1.1 Row-Level Locking
```sql
-- Atomic seat reservation with locking
BEGIN;
SELECT available_seats FROM shows WHERE id = $1 FOR UPDATE;
UPDATE shows SET available_seats = available_seats - $2 WHERE id = $1;
INSERT INTO bookings (...) VALUES (...);
COMMIT;
```

#### 4.1.2 Transaction Isolation
- **Read Committed**: Default isolation level
- **Serializable**: For critical booking operations
- **Optimistic Locking**: Version-based conflict resolution

### 4.2 Application-Level Concurrency

#### 4.2.1 Distributed Locking
```javascript
// Redis-based distributed locking
const lockKey = `booking_lock:show_${showId}`;
const lock = await redis.set(lockKey, 'locked', 'PX', 5000, 'NX');

if (lock) {
    try {
        // Perform booking operation
        await processBooking(showId, userId, seats);
    } finally {
        await redis.del(lockKey);
    }
} else {
    throw new Error('Show is currently being booked by another user');
}
```

#### 4.2.2 Queue-Based Processing
```javascript
// Message queue for booking processing
const bookingQueue = new Queue('booking-processing');

bookingQueue.process(async (job) => {
    const { userId, showId, seats } = job.data;
    return await processBookingWithLocking(userId, showId, seats);
});
```

### 4.3 Race Condition Prevention

#### 4.3.1 Atomic Operations
- Database constraints prevent invalid states
- Transactional booking process
- Rollback on any failure

#### 4.3.2 Idempotency
- Unique booking references prevent duplicates
- Retry mechanisms with exponential backoff
- Consistent state recovery

## 5. Caching Strategy

### 5.1 Multi-Level Caching

#### 5.1.1 Application Cache
```javascript
// In-memory caching for frequently accessed data
const NodeCache = require('node-cache');
const showCache = new NodeCache({ stdTTL: 300 }); // 5 minutes

async function getShow(showId) {
    let show = showCache.get(`show_${showId}`);
    if (!show) {
        show = await Show.findById(showId);
        showCache.set(`show_${showId}`, show);
    }
    return show;
}
```

#### 5.1.2 Redis Caching
```javascript
// Redis for distributed caching
async function getAvailableShows(filters) {
    const cacheKey = `shows:${JSON.stringify(filters)}`;
    let shows = await redis.get(cacheKey);
    
    if (!shows) {
        shows = await Show.findAll(filters);
        await redis.setex(cacheKey, 300, JSON.stringify(shows));
    } else {
        shows = JSON.parse(shows);
    }
    
    return shows;
}
```

### 5.2 Cache Invalidation Strategy

#### 5.2.1 Time-Based Expiration
- Show data: 5-10 minutes TTL
- User sessions: 24 hours TTL
- Booking data: No caching (real-time)

#### 5.2.2 Event-Based Invalidation
```javascript
// Invalidate cache on show updates
async function updateShow(showId, updateData) {
    await Show.update(showId, updateData);
    
    // Invalidate related caches
    await redis.del(`show_${showId}`);
    await redis.del('shows:*'); // Clear all show list caches
}
```

## 6. Message Queue Architecture

### 6.1 Queue Design

#### 6.1.1 Booking Processing Queue
```javascript
// High-priority queue for booking operations
const bookingQueue = new Queue('booking-processing', {
    redis: redisConfig,
    defaultJobOptions: {
        removeOnComplete: 100,
        removeOnFail: 50,
        attempts: 3,
        backoff: 'exponential'
    }
});
```

#### 6.1.2 Notification Queue
```javascript
// Low-priority queue for notifications
const notificationQueue = new Queue('notifications', {
    redis: redisConfig,
    defaultJobOptions: {
        delay: 1000, // 1 second delay
        attempts: 5
    }
});
```

### 6.2 Background Job Processing

#### 6.2.1 Booking Expiry Job
```javascript
// Automated booking expiry processing
cron.schedule('* * * * *', async () => {
    const expiredBookings = await Booking.findExpired();
    
    for (const booking of expiredBookings) {
        await bookingQueue.add('expire-booking', {
            bookingId: booking.id,
            showId: booking.show_id,
            seats: booking.seats_booked
        });
    }
});
```

#### 6.2.2 Notification Processing
```javascript
// Email/SMS notification processing
notificationQueue.process('send-confirmation', async (job) => {
    const { bookingId, userEmail, bookingDetails } = job.data;
    
    await emailService.sendBookingConfirmation(
        userEmail,
        bookingDetails
    );
});
```

## 7. Scalability Considerations

### 7.1 Horizontal Scaling

#### 7.1.1 Stateless Application Design
- No server-side sessions
- JWT-based authentication
- Shared Redis for session data

#### 7.1.2 Load Balancing Strategy
```nginx
# Nginx load balancer configuration
upstream app_servers {
    least_conn;
    server app1:3000 weight=3;
    server app2:3000 weight=3;
    server app3:3000 weight=2;
}

server {
    listen 80;
    location / {
        proxy_pass http://app_servers;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

### 7.2 Database Scaling

#### 7.2.1 Read/Write Splitting
```javascript
// Database connection routing
const writeDB = new Pool(writeConfig);
const readDB = new Pool(readConfig);

class DatabaseRouter {
    static async query(sql, params, options = {}) {
        const db = options.write ? writeDB : readDB;
        return await db.query(sql, params);
    }
}
```

#### 7.2.2 Sharding Strategy
```javascript
// Shard by show type or geographical region
function getShardKey(showType, region) {
    return `${showType}_${region}`;
}

function getDatabase(shardKey) {
    const shardIndex = hash(shardKey) % numberOfShards;
    return databaseShards[shardIndex];
}
```

### 7.3 Performance Optimization

#### 7.3.1 Connection Pooling
```javascript
// Optimized connection pool configuration
const pool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    max: 20, // Maximum connections
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
});
```

#### 7.3.2 Query Optimization
```sql
-- Optimized booking query with proper indexing
EXPLAIN ANALYZE
SELECT b.*, s.name, s.start_time
FROM bookings b
JOIN shows s ON b.show_id = s.id
WHERE b.user_id = $1
  AND b.status IN ('PENDING', 'CONFIRMED')
ORDER BY b.created_at DESC
LIMIT 20;
```

## 8. Security Considerations

### 8.1 Authentication & Authorization
- JWT tokens with short expiration
- Role-based access control (RBAC)
- API key authentication for admin operations

### 8.2 Data Protection
- Password hashing with bcrypt
- SQL injection prevention
- Input validation and sanitization
- Rate limiting and DDoS protection

### 8.3 Audit Trail
```sql
-- Audit table for tracking changes
CREATE TABLE audit_log (
    id SERIAL PRIMARY KEY,
    table_name VARCHAR(50) NOT NULL,
    record_id INTEGER NOT NULL,
    action VARCHAR(20) NOT NULL,
    old_values JSONB,
    new_values JSONB,
    user_id INTEGER REFERENCES users(id),
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

## 9. Monitoring & Observability

### 9.1 Application Metrics
- Request rate and response time
- Error rates by endpoint
- Database connection pool usage
- Queue processing metrics

### 9.2 Business Metrics
- Booking success/failure rates
- Revenue per show/event
- User engagement metrics
- Seat utilization rates

### 9.3 Alerting Strategy
```javascript
// Custom metrics collection
const prometheus = require('prom-client');

const bookingCounter = new prometheus.Counter({
    name: 'bookings_total',
    help: 'Total number of booking attempts',
    labelNames: ['status', 'show_type']
});

const bookingDuration = new prometheus.Histogram({
    name: 'booking_duration_seconds',
    help: 'Booking processing duration',
    buckets: [0.1, 0.5, 1, 2, 5]
});
```

## 10. Disaster Recovery

### 10.1 Backup Strategy
- Automated daily database backups
- Point-in-time recovery capability
- Cross-region backup replication

### 10.2 High Availability
- Multi-AZ database deployment
- Auto-scaling application servers
- Health checks and automatic failover

## 11. Future Enhancements

### 11.1 Advanced Features
- Real-time seat selection interface
- Dynamic pricing based on demand
- Recommendation engine
- Mobile app support

### 11.2 Technology Upgrades
- Microservices architecture
- Event sourcing for audit trails
- GraphQL API layer
- Machine learning for fraud detection

## 12. Conclusion

This system design provides a robust foundation for a high-concurrency ticket booking platform. The architecture emphasizes:

- **Scalability**: Horizontal scaling capabilities
- **Reliability**: ACID transactions and proper error handling
- **Performance**: Multi-level caching and optimized queries
- **Security**: Comprehensive authentication and authorization
- **Maintainability**: Clean code architecture and monitoring

The design can handle production-scale traffic while maintaining data consistency and providing excellent user experience.

---

**Document Version**: 1.0  
**Last Updated**: December 2024  
**Author**: System Architecture Team
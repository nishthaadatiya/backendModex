# Vercel Deployment Guide

## Overview
This backend has been configured for Vercel serverless deployment with the following optimizations:

## Key Changes Made

### 1. Serverless Entry Point
- Created `api/index.js` as the main serverless function entry point
- Handles all API routes through a single function

### 2. Database Connection
- Modified database connection to work with serverless functions
- Reuses existing connections when possible
- Reduced connection pool size for serverless environment

### 3. Logging
- Updated logger to use console output in production (Vercel environment)
- File logging only used in local development

### 4. Background Jobs
- Created `api/cron/cleanup.js` for Vercel cron jobs
- Background jobs disabled in serverless environment
- Cleanup runs via Vercel cron every 5 minutes

### 5. Vercel Configuration
- Updated `vercel.json` with proper routing and cron jobs
- Set appropriate function timeouts

## Environment Variables Required

Set these in your Vercel dashboard:

```
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
FRONTEND_URL=https://your-frontend-domain.com
NODE_ENV=production
CRON_SECRET=optional_secret_for_cron_security
```

## Deployment Steps

1. **Connect to Vercel:**
   ```bash
   npm i -g vercel
   vercel login
   vercel
   ```

2. **Set Environment Variables:**
   - Go to your Vercel dashboard
   - Navigate to your project settings
   - Add all required environment variables

3. **Deploy:**
   ```bash
   vercel --prod
   ```

## API Endpoints

All endpoints are available under `/api/`:
- `/api/auth/*` - Authentication routes
- `/api/shows/*` - Show management
- `/api/bookings/*` - Booking operations  
- `/api/admin/*` - Admin functions
- `/health` - Health check

## Cron Jobs

The cleanup job runs automatically every 5 minutes via Vercel cron.
You can also trigger it manually by calling `/api/cron/cleanup`.

## Local Development

For local development, use the original server:
```bash
npm run dev
```

This will start the Express server with file logging and local cron jobs enabled.

## Monitoring

- Check Vercel function logs in the dashboard
- Monitor database connections
- Set up alerts for function errors

## Notes

- Vercel functions have a 30-second timeout (configurable up to 60s on Pro plans)
- Database connections are reused across function invocations when possible
- File system is read-only in serverless functions
- Background jobs must use Vercel cron or external schedulers
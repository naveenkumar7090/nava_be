# Zoho Bookings API Integration Guide

## Overview
This guide covers the complete Zoho Bookings API integration in your Vasa application. The integration provides comprehensive booking management functionality including creating, reading, updating, and deleting bookings.

## Authentication Flow

### 1. Initial Setup
Before using any booking endpoints, you need to authenticate with Zoho:

```bash
# Step 1: Visit the auth endpoint to start OAuth flow
GET http://localhost:5000/auth
```

This will redirect you to Zoho's authorization page where you'll grant permissions.

### 2. OAuth Callback
After authorization, Zoho redirects back to:
```
GET http://localhost:5000/oauth/callback?code=AUTHORIZATION_CODE
```

The server automatically exchanges the code for access tokens and stores them.

### 3. Token Validation
All booking endpoints use the `ensureZohoAuth` middleware which:
- Validates the access token
- Automatically refreshes expired tokens
- Provides proper error messages for authentication issues

## API Endpoints

### 📋 Fetch All Bookings
```http
GET /api/bookings
Authorization: Zoho-oauthtoken YOUR_TOKEN
```

**Query Parameters:**
- `page` (optional): Page number (default: 1)
- `per_page` (optional): Items per page (default: 50)
- Additional filters as supported by Zoho API

**Response:**
```json
{
  "status": "success",
  "message": "Bookings fetched successfully",
  "success": true,
  "data": {
    "bookings": [...],
    "total": 100
  },
  "pagination": {
    "page": 1,
    "per_page": 50,
    "total": 100
  }
}
```

### 🔍 Fetch Specific Booking
```http
GET /api/bookings/:id
Authorization: Zoho-oauthtoken YOUR_TOKEN
```

**Response:**
```json
{
  "status": "success",
  "message": "Booking fetched successfully",
  "success": true,
  "data": {
    "booking_id": "123",
    "customer_name": "John Doe",
    "service_name": "Consultation",
    "booking_date": "2024-01-15",
    "booking_time": "10:00 AM",
    "status": "confirmed"
  }
}
```

### ➕ Create New Booking
```http
POST /api/bookings
Authorization: Zoho-oauthtoken YOUR_TOKEN
Content-Type: application/json
```

**Request Body:**
```json
{
  "service_id": "service_123",
  "customer_name": "John Doe",
  "customer_email": "john@example.com",
  "customer_phone": "+1234567890",
  "booking_date": "2024-01-15",
  "booking_time": "10:00 AM",
  "notes": "First consultation"
}
```

**Response:**
```json
{
  "status": "success",
  "success": true,
  "data": {
    "booking_id": "new_booking_123",
    "confirmation_number": "CONF123"
  },
  "message": "Booking created successfully"
}
```

### ✏️ Update Existing Booking
```http
PUT /api/bookings/:id
Authorization: Zoho-oauthtoken YOUR_TOKEN
Content-Type: application/json
```

**Request Body:**
```json
{
  "booking_date": "2024-01-16",
  "booking_time": "2:00 PM",
  "notes": "Rescheduled appointment"
}
```

### 🗑️ Cancel Booking
```http
DELETE /api/bookings/:id
Authorization: Zoho-oauthtoken YOUR_TOKEN
```

**Response:**
```json
{
  "status": "success",
  "success": true,
  "message": "Booking cancelled successfully"
}
```

### 🕐 Fetch Available Time Slots
```http
GET /api/bookings/slots/available
Authorization: Zoho-oauthtoken YOUR_TOKEN
```

**Query Parameters:**
- `service_id`: Service ID to check availability for
- `date`: Date to check (YYYY-MM-DD format)
- `duration`: Duration in minutes (optional)

### 🛠️ Fetch Services
```http
GET /api/bookings/services
Authorization: Zoho-oauthtoken YOUR_TOKEN
```

**Response:**
```json
{
  "status": "success",
  "message": "Services fetched successfully",
  "success": true,
  "data": {
    "services": [
      {
        "service_id": "service_123",
        "service_name": "Vastu Consultation",
        "duration": 60,
        "price": 100
      }
    ]
  }
}
```

### 🏢 Fetch Workspaces
```http
GET /api/bookings/workspaces
Authorization: Zoho-oauthtoken YOUR_TOKEN
```

## Error Handling

The API provides comprehensive error handling with specific error codes and messages:

### Authentication Errors
```json
{
  "status": "error",
  "message": "Unauthorized - Invalid or expired access token",
  "zohoError": {
    "code": "INVALID_TOKEN",
    "message": "Token has expired"
  }
}
```

### Validation Errors
```json
{
  "status": "error",
  "message": "Invalid booking data",
  "errors": [
    "Customer name is required",
    "Booking date is required"
  ]
}
```

### Network Errors
```json
{
  "status": "error",
  "message": "Network Error - Unable to connect to Zoho API"
}
```

## Testing the Integration

### 1. Check Authentication Status
```bash
curl http://localhost:5000/api/auth-status
```

### 2. Get Current Token (for testing)
```bash
curl http://localhost:5000/api/get-zoho-token
```

### 3. Test Bookings Endpoint
```bash
# Using cookie authentication (after OAuth flow)
curl http://localhost:5000/api/bookings

# Using manual token
curl "http://localhost:5000/api/bookings" \
  -H "Authorization: Zoho-oauthtoken YOUR_TOKEN_HERE"
```

### 4. Test Creating a Booking
```bash
curl -X POST "http://localhost:5000/api/bookings" \
  -H "Authorization: Zoho-oauthtoken YOUR_TOKEN_HERE" \
  -H "Content-Type: application/json" \
  -d '{
    "service_id": "service_123",
    "customer_name": "Test Customer",
    "customer_email": "test@example.com",
    "booking_date": "2024-01-15",
    "booking_time": "10:00 AM"
  }'
```

## Configuration

### Environment Variables
Make sure these are set in your `.env` file:
```env
# Zoho OAuth Configuration
ZOHO_CLIENT_ID=1000.LPB9WKRLI7YXLWFBJTYBP31V8UL9BF
ZOHO_CLIENT_SECRET=your_client_secret
ZOHO_REDIRECT_URI=http://localhost:5000/oauth/callback

# API Configuration
ZOHO_API_BASE_URL=https://www.zohoapis.in/bookings/v1/json
ZOHO_AUTH_URL=https://accounts.zoho.in/oauth/v2/auth
ZOHO_TOKEN_URL=https://accounts.zoho.in/oauth/v2/token
```

### Required Scopes
```
zohobookings.data.READ,zohobookings.data.CREATE
```

## Troubleshooting

### Common Issues

1. **"No Zoho access token found"**
   - Solution: Complete OAuth flow by visiting `/auth`

2. **"Invalid or expired access token"**
   - Solution: The middleware automatically refreshes tokens, but if refresh fails, re-authenticate

3. **"Forbidden - Insufficient permissions"**
   - Solution: Ensure your Zoho app has the correct scopes enabled

4. **API Domain Issues**
   - We use `zohoapis.in` for Indian Zoho accounts
   - For global accounts, you might need `zohoapis.com`

### Debug Endpoints

- `/api/auth-status` - Check authentication status
- `/api/get-zoho-token` - Get current token for manual testing
- `/api/bookings/workspaces` - Test token validity

## Integration Notes

1. **Token Storage**: Tokens are stored in HTTP-only cookies and memory (for development)
2. **Token Refresh**: Automatic token refresh is implemented
3. **Error Handling**: Comprehensive error handling with proper HTTP status codes
4. **Validation**: Input validation for booking data
5. **Logging**: Detailed logging for debugging

## Next Steps

1. **Database Integration**: Store booking data locally for faster access
2. **Webhooks**: Implement Zoho webhooks for real-time updates
3. **Caching**: Add Redis caching for frequently accessed data
4. **Rate Limiting**: Implement API rate limiting
5. **Monitoring**: Add API monitoring and alerting

## Support

If you encounter issues:
1. Check the server logs for detailed error messages
2. Verify your Zoho app configuration
3. Test with the debug endpoints
4. Refer to the Zoho Bookings API documentation

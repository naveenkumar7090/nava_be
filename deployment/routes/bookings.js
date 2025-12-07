const express = require('express');
const { Sequelize } = require('sequelize');
const { getDbConnection } = require('../utils/dbConnection');

const router = express.Router();

// Note: GET /api/bookings is handled by Zoho API route in server.js
// This router only handles /api/bookings/details and /api/bookings/:id

// Test route to verify router is registered
router.get('/test', (req, res) => {
  res.json({
    status: 'success',
    message: 'Bookings router is working',
    timestamp: new Date().toISOString()
  });
});

// Get bookings by IDs (POST method)
router.post('/details', async (req, res) => {
  let sequelize = null;
  
  try {
    console.log('📥 POST /api/bookings/details - Request received');
    console.log('📦 Request body:', JSON.stringify(req.body, null, 2));
    
    // Check environment variables (for logging only)
    const hasConnectionString = !!(process.env.DATABASE_URL || process.env.DB_CONNECTION_STRING);
    const hasDbHost = !!process.env.DB_HOST;
    console.log('🔍 Database config check:', {
      hasConnectionString,
      hasDbHost,
      hasDbName: !!process.env.DB_NAME,
      hasDbUser: !!process.env.DB_USER,
      hasDbPassword: !!process.env.DB_PASSWORD ? 'Set (hidden)' : 'Missing'
    });
    
    sequelize = getDbConnection();
    console.log('🔌 Attempting database connection...');
    await sequelize.authenticate();
    console.log('✅ Database connection established');
    
    // Get booking IDs from request body
    // Support multiple formats:
    // 1. { "booking_id": "#NA-00126" } - single booking_id
    // 2. { "booking_ids": ["#NA-00126", "#NA-00127"] } - array of booking_ids
    // 3. { "bookingIds": ["#NA-00126"] } - alternative key name
    const { booking_id, booking_ids, bookingIds } = req.body;
    
    // Normalize to array format
    let bookingIdArray = [];
    
    if (booking_id) {
      // Single booking_id provided
      bookingIdArray = Array.isArray(booking_id) ? booking_id : [booking_id];
    } else if (booking_ids) {
      // Array of booking_ids provided
      bookingIdArray = Array.isArray(booking_ids) ? booking_ids : [booking_ids];
    } else if (bookingIds) {
      // Alternative key name
      bookingIdArray = Array.isArray(bookingIds) ? bookingIds : [bookingIds];
    }
    
    // Validate input
    if (bookingIdArray.length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Please provide booking_id or booking_ids in the request body',
        examples: {
          single: { booking_id: '#NA-00126' },
          multiple: { booking_ids: ['#NA-00126', '#NA-00127'] }
        }
      });
    }
    
    // Filter and clean booking_ids (remove empty/null values)
    const validBookingIds = bookingIdArray
      .map(id => {
        if (id === null || id === undefined) return null;
        return String(id).trim();
      })
      .filter(id => id !== null && id !== '');
    
    if (validBookingIds.length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'No valid booking_ids provided'
      });
    }
    
    // Build WHERE clause to search by booking_id field (string)
    const placeholders = validBookingIds.map((_, index) => `:bookingId${index}`).join(', ');
    const replacements = {};
    validBookingIds.forEach((id, index) => {
      replacements[`bookingId${index}`] = id;
    });
    
    // Query bookings with JOINs to get user, profile, and location details
    // Sorted by created_at DESC (newest first)
    const bookings = await sequelize.query(
      `SELECT 
        b.*,
        u.email as user_email,
        u.mobile as user_mobile,
        u.provider as user_provider,
        up.id as profile_id,
        up.name as profile_name,
        up.date_of_birth as profile_date_of_birth,
        up.time_of_birth as profile_time_of_birth,
        up.place_of_birth as profile_place_of_birth,
        up.gender as profile_gender,
        up.lat as profile_latitude,
        up.lon as profile_longitude,
        up.timezone_offset as profile_timezone_offset,
        up.is_default as profile_is_default,
        ul.id as user_location_id,
        ul.location_id as location_reference_id,
        ul.location_name as user_location_name,
        ul.building_type as user_location_building_type,
        ul.layout as user_location_layout,
        ul.scanning_method as user_location_scanning_method,
        ul.vastu_score as user_location_vastu_score,
        ul.floor_count as user_location_floor_count,
        ul.status as user_location_status,
        ul.data as user_location_data,
        l.id as location_id,
        l.name as location_name,
        l.short_name as location_short_name,
        l.image as location_image,
        l.data as location_data
      FROM booking b
      LEFT JOIN user u ON b.user_id = u.id
      LEFT JOIN user_profiles up ON b.user_profile_id = up.id
      LEFT JOIN user_location ul ON b.user_location_id = ul.id
      LEFT JOIN location l ON ul.location_id = l.id
      WHERE b.booking_id IN (${placeholders}) 
      ORDER BY b.created_at DESC`,
      {
        replacements,
        type: Sequelize.QueryTypes.SELECT
      }
    );
    
    // Ensure bookings is an array
    const bookingsArray = Array.isArray(bookings) ? bookings : [];
    console.log(`📊 Found ${bookingsArray.length} bookings in database`);
    
    // Parse JSON fields and structure the response
    const formattedBookings = bookingsArray.map(booking => {
      // Parse customer_details if it exists
      if (booking.customer_details) {
        try {
          booking.customer_details = typeof booking.customer_details === 'string' 
            ? JSON.parse(booking.customer_details) 
            : booking.customer_details;
        } catch (e) {
          // Keep as is if parsing fails
        }
      }
      
      // Structure the response with nested user, profile, and location objects
      const formatted = {
        // Booking fields
        id: booking.id,
        booking_id: booking.booking_id,
        user_id: booking.user_id,
        user_profile_id: booking.user_profile_id,
        user_location_id: booking.user_location_id,
        consultation_type: booking.consultation_type,
        service_name: booking.service_name,
        service_id: booking.service_id,
        staff_id: booking.staff_id,
        email: booking.email,
        preferred_language: booking.preferred_language,
        topic_of_discussion: booking.topic_of_discussion,
        rating: booking.rating,
        customer_details: booking.customer_details,
        is_shadowed: booking.is_shadowed,
        created_at: booking.created_at,
        updated_at: booking.updated_at,
        
        // User information (from user table)
        user: booking.user_id ? {
          id: booking.user_id,
          email: booking.user_email,
          mobile: booking.user_mobile,
          provider: booking.user_provider
        } : null,
        
        // Profile information (from user_profiles table)
        profile: booking.user_profile_id ? {
          id: booking.profile_id,
          user_id: booking.user_id,
          name: booking.profile_name,
          date_of_birth: booking.profile_date_of_birth,
          time_of_birth: booking.profile_time_of_birth,
          place_of_birth: booking.profile_place_of_birth,
          gender: booking.profile_gender,
          latitude: booking.profile_latitude,
          longitude: booking.profile_longitude,
          timezone_offset: booking.profile_timezone_offset,
          is_default: booking.profile_is_default
        } : null,
        
        // User Location information (from user_location table)
        user_location: booking.user_location_id ? {
          id: booking.user_location_id,
          user_id: booking.user_id,
          location_id: booking.location_reference_id,
          location_name: booking.user_location_name,
          building_type: booking.user_location_building_type,
          layout: booking.user_location_layout,
          scanning_method: booking.user_location_scanning_method,
          vastu_score: booking.user_location_vastu_score,
          floor_count: booking.user_location_floor_count,
          status: booking.user_location_status,
          data: booking.user_location_data ? (typeof booking.user_location_data === 'string' 
            ? JSON.parse(booking.user_location_data) 
            : booking.user_location_data) : null
        } : null,
        
        // Location information (from location table - referenced by user_location)
        location: booking.location_id ? {
          id: booking.location_id,
          name: booking.location_name,
          short_name: booking.location_short_name,
          image: booking.location_image,
          data: booking.location_data ? (typeof booking.location_data === 'string' 
            ? JSON.parse(booking.location_data) 
            : booking.location_data) : null
        } : null
      };
      
      // Clean up - remove all the raw joined fields that we've restructured
      const fieldsToRemove = [
        'user_email', 'user_mobile', 'user_provider',
        'profile_id', 'profile_name', 'profile_date_of_birth', 'profile_time_of_birth',
        'profile_place_of_birth', 'profile_gender', 'profile_latitude', 'profile_longitude',
        'profile_timezone_offset', 'profile_is_default',
        'user_location_id', 'location_reference_id', 'user_location_name',
        'user_location_building_type', 'user_location_layout', 'user_location_scanning_method',
        'user_location_vastu_score', 'user_location_floor_count', 'user_location_status',
        'user_location_data', 'location_id', 'location_name', 'location_short_name',
        'location_image', 'location_data'
      ];
      
      fieldsToRemove.forEach(field => {
        if (formatted.hasOwnProperty(field)) {
          delete formatted[field];
        }
      });
      
      return formatted;
    });
    
    // Find which booking_ids were not found
    const foundBookingIds = formattedBookings.map(b => b.booking_id).filter(id => id != null);
    const notFoundIds = validBookingIds.filter(id => !foundBookingIds.includes(id));
    
    res.status(200).json({
      status: 'success',
      message: `Fetched ${formattedBookings.length} booking(s)`,
      data: {
        bookings: formattedBookings,
        total: formattedBookings.length,
        requested: validBookingIds.length,
        found: formattedBookings.length,
        not_found: notFoundIds.length > 0 ? notFoundIds : undefined
      }
    });
    
  } catch (error) {
    console.error('❌ Get bookings by IDs error:', error);
    console.error('Error stack:', error.stack);
    console.error('Error details:', {
      message: error.message,
      name: error.name,
      code: error.code,
      original: error.original ? {
        code: error.original.code,
        sqlMessage: error.original.sqlMessage
      } : null
    });
    
    // Always return error details for debugging
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch bookings',
      error: error.message,
      errorType: error.name || 'Unknown',
      ...(error.original && {
        databaseError: {
          code: error.original.code,
          message: error.original.sqlMessage
        }
      })
    });
  } finally {
    if (sequelize) {
      try {
        await sequelize.close();
      } catch (closeError) {
        console.warn('⚠️ Error closing database connection:', closeError.message);
      }
    }
  }
});

// Get booking by ID
router.get('/:id', async (req, res) => {
  let sequelize = null;
  
  try {
    sequelize = getDbConnection();
    await sequelize.authenticate();
    
    const bookingId = req.params.id;
    
    // Try to find by booking_id first, then by id
    const bookings = await sequelize.query(
      `SELECT * FROM booking WHERE id = :id OR booking_id = :booking_id LIMIT 1`,
      {
        replacements: { id: bookingId, booking_id: bookingId },
        type: Sequelize.QueryTypes.SELECT
      }
    );
    
    // Ensure bookings is an array
    const bookingsArray = Array.isArray(bookings) ? bookings : [];
    
    if (bookingsArray.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Booking not found'
      });
    }
    
    const booking = bookingsArray[0];
    
    // Parse JSON fields
    if (booking.customer_details) {
      try {
        booking.customer_details = typeof booking.customer_details === 'string' 
          ? JSON.parse(booking.customer_details) 
          : booking.customer_details;
      } catch (e) {
        // Keep as is if parsing fails
      }
    }
    
    res.status(200).json({
      status: 'success',
      message: 'Booking fetched successfully',
      data: { booking }
    });
    
  } catch (error) {
    console.error('Get booking error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch booking',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  } finally {
    if (sequelize) {
      await sequelize.close();
    }
  }
});

module.exports = router;


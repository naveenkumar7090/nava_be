const express = require('express');
const { body, validationResult } = require('express-validator');
const { isDbConnected } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// Dummy users data for when database is not available
const DUMMY_USERS = [
  {
    id: 1,
    email: 'admin@smartvastu.com',
    firstName: 'Admin',
    lastName: 'User',
    role: 'admin',
    avatar: null,
    isActive: true,
    createdAt: new Date(),
    lastLogin: new Date()
  },
  {
    id: 2,
    email: 'consultant@smartvastu.com',
    firstName: 'Demo',
    lastName: 'Consultant',
    role: 'consultant',
    avatar: null,
    isActive: true,
    createdAt: new Date(),
    lastLogin: new Date()
  }
];

// Get all users (Admin only)
router.get('/', authenticate, authorize('admin'), async (req, res) => {
  try {
    // If database is not connected, return dummy data
    if (!isDbConnected()) {
      const { page = 1, limit = 10, role, isActive } = req.query;
      let filteredUsers = [...DUMMY_USERS];
      
      // Apply filters
      if (role) {
        filteredUsers = filteredUsers.filter(user => user.role === role);
      }
      if (isActive !== undefined) {
        filteredUsers = filteredUsers.filter(user => user.isActive === (isActive === 'true'));
      }
      
      const total = filteredUsers.length;
      const startIndex = (page - 1) * limit;
      const endIndex = startIndex + parseInt(limit);
      const paginatedUsers = filteredUsers.slice(startIndex, endIndex);
      
      return res.status(200).json({
        status: 'success',
        data: {
          users: paginatedUsers,
          pagination: {
            total,
            page: parseInt(page),
            limit: parseInt(limit),
            totalPages: Math.ceil(total / limit)
          }
        },
        demo: true,
        message: 'Demo mode - Database not connected'
      });
    }

    // Database is available - use normal functionality
    const User = require('../models/User');
    const { page = 1, limit = 10, role, isActive } = req.query;
    const offset = (page - 1) * limit;

    const whereClause = {};
    if (role) whereClause.role = role;
    if (isActive !== undefined) whereClause.isActive = isActive === 'true';

    const { count, rows: users } = await User.findAndCountAll({
      where: whereClause,
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['createdAt', 'DESC']]
    });

    res.status(200).json({
      status: 'success',
      data: {
        users,
        pagination: {
          total: count,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(count / limit)
        }
      }
    });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Internal server error'
    });
  }
});

// Get user by ID with all information (no authentication required)
// Use /api/users/info/:id to access without authentication
router.get('/info/:id', async (req, res) => {
  let sequelize = null;
  
  try {
    const { Sequelize } = require('sequelize');
    const { getDbConnection } = require('../utils/dbConnection');
    
    // Use direct MySQL connection
    sequelize = getDbConnection();
    await sequelize.authenticate();
    
    const userId = req.params.id;
    
    // Check if user is authenticated (optional)
    let authenticatedUser = null;
    try {
      const token = req.header('Authorization')?.replace('Bearer ', '');
      if (token) {
        const jwt = require('jsonwebtoken');
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
        authenticatedUser = { id: decoded.id, role: decoded.role || 'user' };
      }
    } catch (e) {
      // Token invalid or not provided - continue without authentication
    }
    
    // Get user basic info
    const users = await sequelize.query(
      `SELECT * FROM user WHERE id = :userId LIMIT 1`,
      {
        replacements: { userId },
        type: Sequelize.QueryTypes.SELECT
      }
    );
    
    if (!users || users.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'User not found'
      });
    }
    
    const user = users[0];
    
    // Only enforce access control if authentication is provided
    // If no token, allow access (for testing/development)
    if (authenticatedUser) {
      // Only admin can view other users, or user can view their own profile
      if (authenticatedUser.role !== 'admin' && authenticatedUser.id !== parseInt(userId)) {
        return res.status(403).json({
          status: 'error',
          message: 'Access denied'
        });
      }
    }
    
    // Get user profiles
    const profiles = await sequelize.query(
      `SELECT * FROM user_profiles WHERE user_id = :userId`,
      {
        replacements: { userId },
        type: Sequelize.QueryTypes.SELECT
      }
    );
    
    // Get user meta
    const meta = await sequelize.query(
      `SELECT * FROM user_meta WHERE user_id = :userId`,
      {
        replacements: { userId },
        type: Sequelize.QueryTypes.SELECT
      }
    );
    
    // Get user charts
    const charts = await sequelize.query(
      `SELECT * FROM user_chart WHERE user_id = :userId`,
      {
        replacements: { userId },
        type: Sequelize.QueryTypes.SELECT
      }
    );
    
    // Get user locations
    const locations = await sequelize.query(
      `SELECT * FROM user_location WHERE user_id = :userId`,
      {
        replacements: { userId },
        type: Sequelize.QueryTypes.SELECT
      }
    );
    
    // Get user bookings
    const bookings = await sequelize.query(
      `SELECT * FROM booking WHERE user_id = :userId ORDER BY created_at DESC`,
      {
        replacements: { userId },
        type: Sequelize.QueryTypes.SELECT
      }
    );
    
    // Get user contacts
    const contacts = await sequelize.query(
      `SELECT * FROM user_contact WHERE user_id = :userId`,
      {
        replacements: { userId },
        type: Sequelize.QueryTypes.SELECT
      }
    );
    
    // Get user zodiac info
    const zodiac = await sequelize.query(
      `SELECT * FROM user_zodiac WHERE user_id = :userId`,
      {
        replacements: { userId },
        type: Sequelize.QueryTypes.SELECT
      }
    );
    
    // Parse JSON fields in bookings
    const formattedBookings = Array.isArray(bookings) ? bookings.map(booking => {
      if (booking.customer_details) {
        try {
          booking.customer_details = typeof booking.customer_details === 'string' 
            ? JSON.parse(booking.customer_details) 
            : booking.customer_details;
        } catch (e) {
          // Keep as is if parsing fails
        }
      }
      return booking;
    }) : [];
    
    res.status(200).json({
      status: 'success',
      message: 'User information fetched successfully',
      data: {
        user: user,
        profiles: Array.isArray(profiles) ? profiles : [],
        meta: Array.isArray(meta) ? meta : [],
        charts: Array.isArray(charts) ? charts : [],
        locations: Array.isArray(locations) ? locations : [],
        bookings: formattedBookings,
        contacts: Array.isArray(contacts) ? contacts : [],
        zodiac: Array.isArray(zodiac) ? zodiac : [],
        summary: {
          total_profiles: Array.isArray(profiles) ? profiles.length : 0,
          total_charts: Array.isArray(charts) ? charts.length : 0,
          total_locations: Array.isArray(locations) ? locations.length : 0,
          total_bookings: formattedBookings.length,
          total_contacts: Array.isArray(contacts) ? contacts.length : 0
        }
      }
    });
    
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Internal server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  } finally {
    if (sequelize) {
      await sequelize.close();
    }
  }
});

// Get user by ID with all information (no authentication required)
// Alternative route: /api/users/:id
router.get('/:id', async (req, res) => {
  let sequelize = null;
  
  try {
    const { Sequelize } = require('sequelize');
    const { getDbConnection } = require('../utils/dbConnection');
    
    // Use direct MySQL connection
    sequelize = getDbConnection();
    await sequelize.authenticate();
    
    const userId = req.params.id;
    
    // Get user basic info
    const users = await sequelize.query(
      `SELECT * FROM user WHERE id = :userId LIMIT 1`,
      {
        replacements: { userId },
        type: Sequelize.QueryTypes.SELECT
      }
    );
    
    if (!users || users.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'User not found'
      });
    }
    
    const user = users[0];
    
    // Get user profiles
    const profiles = await sequelize.query(
      `SELECT * FROM user_profiles WHERE user_id = :userId`,
      {
        replacements: { userId },
        type: Sequelize.QueryTypes.SELECT
      }
    );
    
    // Get user meta
    const meta = await sequelize.query(
      `SELECT * FROM user_meta WHERE user_id = :userId`,
      {
        replacements: { userId },
        type: Sequelize.QueryTypes.SELECT
      }
    );
    
    // Get user charts
    const charts = await sequelize.query(
      `SELECT * FROM user_chart WHERE user_id = :userId`,
      {
        replacements: { userId },
        type: Sequelize.QueryTypes.SELECT
      }
    );
    
    // Get user locations
    const locations = await sequelize.query(
      `SELECT * FROM user_location WHERE user_id = :userId`,
      {
        replacements: { userId },
        type: Sequelize.QueryTypes.SELECT
      }
    );
    
    // Get user bookings
    const bookings = await sequelize.query(
      `SELECT * FROM booking WHERE user_id = :userId ORDER BY created_at DESC`,
      {
        replacements: { userId },
        type: Sequelize.QueryTypes.SELECT
      }
    );
    
    // Get user contacts
    const contacts = await sequelize.query(
      `SELECT * FROM user_contact WHERE user_id = :userId`,
      {
        replacements: { userId },
        type: Sequelize.QueryTypes.SELECT
      }
    );
    
    // Get user zodiac info
    const zodiac = await sequelize.query(
      `SELECT * FROM user_zodiac WHERE user_id = :userId`,
      {
        replacements: { userId },
        type: Sequelize.QueryTypes.SELECT
      }
    );
    
    // Parse JSON fields in bookings
    const formattedBookings = Array.isArray(bookings) ? bookings.map(booking => {
      if (booking.customer_details) {
        try {
          booking.customer_details = typeof booking.customer_details === 'string' 
            ? JSON.parse(booking.customer_details) 
            : booking.customer_details;
        } catch (e) {
          // Keep as is if parsing fails
        }
      }
      return booking;
    }) : [];
    
    res.status(200).json({
      status: 'success',
      message: 'User information fetched successfully',
      data: {
        user: user,
        profiles: Array.isArray(profiles) ? profiles : [],
        meta: Array.isArray(meta) ? meta : [],
        charts: Array.isArray(charts) ? charts : [],
        locations: Array.isArray(locations) ? locations : [],
        bookings: formattedBookings,
        contacts: Array.isArray(contacts) ? contacts : [],
        zodiac: Array.isArray(zodiac) ? zodiac : [],
        summary: {
          total_profiles: Array.isArray(profiles) ? profiles.length : 0,
          total_charts: Array.isArray(charts) ? charts.length : 0,
          total_locations: Array.isArray(locations) ? locations.length : 0,
          total_bookings: formattedBookings.length,
          total_contacts: Array.isArray(contacts) ? contacts.length : 0
        }
      }
    });
    
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Internal server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  } finally {
    if (sequelize) {
      await sequelize.close();
    }
  }
});

module.exports = router;

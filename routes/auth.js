const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { isDbConnected } = require('../config/database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// Generate JWT token
const generateToken = (userId) => {
  return jwt.sign(
    { id: userId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || '7d' }
  );
};

// Login route
router.post('/login', [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email'),
  body('password')
    .isLength({ min: 1 })
    .withMessage('Password is required')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { email, password } = req.body;

    // Check for hardcoded demo credentials first
    if (email === 'admin@smartvastuastro.com' && password === 'admin123') {
      const token = generateToken(1);
      
      return res.status(200).json({
        status: 'success',
        message: 'Login successful',
        data: {
          token,
          user: {
            id: 1,
            email: 'admin@smartvastuastro.com',
            firstName: 'Admin',
            lastName: 'User',
            role: 'admin',
            avatar: null,
            lastLogin: new Date()
          }
        }
      });
    }

    // If database is not connected, reject other login attempts
    if (!isDbConnected()) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid email or password'
      });
    }

    // Database is available - use normal authentication
    const User = require('../models/User');
    
    // Find user by email
    const user = await User.findOne({ where: { email } });
    if (!user) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid email or password'
      });
    }

    // Check if user is active
    if (!user.isActive) {
      return res.status(401).json({
        status: 'error',
        message: 'Account is deactivated. Please contact administrator.'
      });
    }

    // Check password
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid email or password'
      });
    }

    // Update last login
    await user.update({ lastLogin: new Date() });

    // Generate token
    const token = generateToken(user.id);

    res.status(200).json({
      status: 'success',
      message: 'Login successful',
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          avatar: user.avatar,
          lastLogin: user.lastLogin
        }
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Internal server error'
    });
  }
});

// Get current user profile
router.get('/me', authenticate, async (req, res) => {
  try {
    // If user ID is 1 (hardcoded demo user), return demo user data
    if (req.user && req.user.id === 1) {
      return res.status(200).json({
        status: 'success',
        data: {
          user: {
            id: 1,
            email: 'admin@smartvastuastro.com',
            firstName: 'Admin',
            lastName: 'User',
            role: 'admin',
            avatar: null,
            lastLogin: new Date()
          }
        }
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        user: req.user
      }
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Internal server error'
    });
  }
});

// Logout route (client-side token removal)
router.post('/logout', authenticate, (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Logout successful'
  });
});

// Refresh token
router.post('/refresh', authenticate, (req, res) => {
  try {
    const newToken = generateToken(req.user.id);
    
    res.status(200).json({
      status: 'success',
      data: {
        token: newToken
      }
    });
  } catch (error) {
    console.error('Token refresh error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Internal server error'
    });
  }
});

module.exports = router;

const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { isDbConnected } = require('../config/database');

const authenticate = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        status: 'error',
        message: 'Access denied. No token provided.'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // If database is not connected and user ID is 1 (demo user), allow access
    if (!isDbConnected() && decoded.id === 1) {
      req.user = {
        id: 1,
        email: 'admin@smartvastuastro.com',
        firstName: 'Admin',
        lastName: 'User',
        role: 'admin',
        isActive: true
      };
      return next();
    }
    
    // If database is connected, use normal authentication
    if (isDbConnected()) {
      const user = await User.findByPk(decoded.id);
      
      if (!user || !user.isActive) {
        return res.status(401).json({
          status: 'error',
          message: 'Invalid token or user not active.'
        });
      }

      req.user = user;
      return next();
    }
    
    // Database not connected and not demo user
    return res.status(401).json({
      status: 'error',
      message: 'Invalid token.'
    });
    
  } catch (error) {
    res.status(401).json({
      status: 'error',
      message: 'Invalid token.'
    });
  }
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        status: 'error',
        message: 'Access denied. Not authenticated.'
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        status: 'error',
        message: 'Access denied. Insufficient permissions.'
      });
    }

    next();
  };
};

module.exports = {
  authenticate,
  authorize
};

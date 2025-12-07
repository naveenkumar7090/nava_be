const { Sequelize } = require('sequelize');
require('dotenv').config();

// Database connection state
let sequelize = null;
let isDbConnected = false;

// Initialize database connection with error handling
const initializeDatabase = async () => {
  try {
    // Get database password, ensuring it's a string or null
    const dbPassword = process.env.DB_PASSWORD || '123';
    const password = dbPassword === undefined || dbPassword === '' ? null : String(dbPassword);

    sequelize = new Sequelize(
      process.env.DB_NAME || 'smart_vastu_astro_admin',
      process.env.DB_USER || 'postgres',
      password,
      {
        host: process.env.DB_HOST || 'localhost',
        port: process.env.DB_PORT || 5432,
        dialect: 'postgres',
        logging: process.env.NODE_ENV === 'development' ? console.log : false,
        pool: {
          max: 5,
          min: 0,
          acquire: 30000,
          idle: 10000
        },
        define: {
          timestamps: true,
          underscored: true,
          freezeTableName: true
        }
      }
    );

    // Test the connection
    await sequelize.authenticate();
    console.log('✅ Database connection established successfully.');
    isDbConnected = true;
    
    // Sync database models if connected
    await sequelize.sync({ alter: true });
    console.log('✅ Database models synchronized.');
    
    return true;
  } catch (error) {
    console.warn('⚠️ Database connection failed:', error.message);
    console.warn('⚠️ Application will continue without database functionality');
    isDbConnected = false;
    sequelize = null;
    return false;
  }
};

// Mock sequelize for when database is not available
const createMockSequelize = () => {
  return {
    authenticate: () => Promise.reject(new Error('Database not available')),
    sync: () => Promise.resolve(),
    close: () => Promise.resolve()
  };
};

module.exports = { 
  sequelize: sequelize || createMockSequelize(),
  initializeDatabase,
  isDbConnected: () => isDbConnected,
  getSequelize: () => sequelize || createMockSequelize()
};

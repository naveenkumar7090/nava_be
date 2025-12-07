const { Sequelize } = require('sequelize');
require('dotenv').config();

// Database connection state
let sequelize = null;
let isDbConnected = false;

// Parse MySQL connection string if provided
const parseConnectionString = (connectionString) => {
  if (!connectionString) return null;
  
  try {
    // Format: mysql://user:password@host:port/database
    const url = new URL(connectionString);
    return {
      username: url.username,
      password: url.password,
      host: url.hostname,
      port: parseInt(url.port) || 3306,
      database: url.pathname.slice(1), // Remove leading '/'
      dialect: 'mysql'
    };
  } catch (error) {
    console.warn('⚠️ Failed to parse connection string:', error.message);
    return null;
  }
};

// Initialize database connection with error handling
const initializeDatabase = async () => {
  try {
    // Check if connection string is provided
    const connectionString = process.env.DATABASE_URL || process.env.DB_CONNECTION_STRING;
    const parsedConfig = parseConnectionString(connectionString);
    
    let sequelizeConfig;
    
    if (parsedConfig) {
      // Use parsed connection string
      sequelizeConfig = {
        ...parsedConfig,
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
      };
      sequelize = new Sequelize(parsedConfig.database, parsedConfig.username, parsedConfig.password, sequelizeConfig);
    } else {
      // Use individual environment variables
      const dbPassword = process.env.DB_PASSWORD || '';
      const password = dbPassword === undefined || dbPassword === '' ? null : String(dbPassword);
      const dialect = process.env.DB_DIALECT || 'mysql'; // Default to MySQL

      sequelize = new Sequelize(
        process.env.DB_NAME || 'navatechdb',
        process.env.DB_USER || 'admin',
        password,
        {
          host: process.env.DB_HOST || 'localhost',
          port: process.env.DB_PORT || 3306,
          dialect: dialect,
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
    }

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

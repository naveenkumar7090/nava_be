const { Sequelize } = require('sequelize');
require('dotenv').config();

// Parse MySQL connection string if provided
const parseConnectionString = (connectionString) => {
  if (!connectionString) return null;
  
  try {
    const url = new URL(connectionString);
    return {
      username: url.username,
      password: url.password,
      host: url.hostname,
      port: parseInt(url.port) || 3306,
      database: url.pathname.slice(1),
      dialect: 'mysql'
    };
  } catch (error) {
    console.warn('⚠️ Failed to parse connection string:', error.message);
    return null;
  }
};

// Get database connection
const getDbConnection = () => {
  // Default connection string for RDS (used as fallback if env vars not set)
  const defaultConnectionString = 'mysql://admin:NavaTechDB1234@navatechdb.cfqck4kwozpu.ap-south-1.rds.amazonaws.com:3306/navatechdb';
  
  const connectionString = process.env.DATABASE_URL || process.env.DB_CONNECTION_STRING || defaultConnectionString;
  const parsedConfig = parseConnectionString(connectionString);

  if (parsedConfig) {
    const isUsingDefault = !process.env.DATABASE_URL && !process.env.DB_CONNECTION_STRING;
    if (isUsingDefault) {
      console.log('⚠️ Using default database connection string (env vars not set)');
    } else {
      console.log('🔌 Using connection string from environment variables');
    }
    return new Sequelize(parsedConfig.database, parsedConfig.username, parsedConfig.password, {
      host: parsedConfig.host,
      port: parsedConfig.port,
      dialect: 'mysql',
      logging: false // Disable logging for cleaner output
    });
  }

  // Use individual env variables if no connection string
  const dbHost = process.env.DB_HOST || 'navatechdb.cfqck4kwozpu.ap-south-1.rds.amazonaws.com';
  const dbName = process.env.DB_NAME || 'navatechdb';
  const dbUser = process.env.DB_USER || 'admin';
  const dbPassword = process.env.DB_PASSWORD || 'NavaTechDB1234';
  const dbPort = process.env.DB_PORT || 3306;

  const isUsingDefaults = !process.env.DB_HOST || !process.env.DB_NAME || !process.env.DB_USER || !process.env.DB_PASSWORD;
  
  if (isUsingDefaults) {
    console.warn('⚠️ Using default database configuration (environment variables not set)');
    console.warn('⚠️ Please set DATABASE_URL or DB_CONNECTION_STRING, or set DB_HOST, DB_NAME, DB_USER, DB_PASSWORD');
  } else {
    console.log('🔌 Using individual environment variables for database connection');
  }
  
  console.log('Database config:', {
    host: dbHost,
    database: dbName,
    user: dbUser,
    port: dbPort,
    password: '***hidden***',
    usingDefaults: isUsingDefaults
  });

  return new Sequelize(dbName, dbUser, dbPassword, {
    host: dbHost,
    port: parseInt(dbPort),
    dialect: 'mysql',
    logging: false // Disable logging for cleaner output
  });
};

module.exports = {
  getDbConnection
};


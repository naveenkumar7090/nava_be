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
    return null;
  }
};

// Get database connection
const getDbConnection = () => {
  const connectionString = process.env.DATABASE_URL || process.env.DB_CONNECTION_STRING || 
    'mysql://admin:NavaTechDB1234@navatechdb.cfqck4kwozpu.ap-south-1.rds.amazonaws.com:3306/navatechdb';
  
  const parsedConfig = parseConnectionString(connectionString);
  
  if (parsedConfig) {
    return new Sequelize(parsedConfig.database, parsedConfig.username, parsedConfig.password, {
      host: parsedConfig.host,
      port: parsedConfig.port,
      dialect: 'mysql',
      logging: false
    });
  }
  
  // Fallback to individual env variables
  return new Sequelize(
    process.env.DB_NAME || 'navatechdb',
    process.env.DB_USER || 'admin',
    process.env.DB_PASSWORD || 'NavaTechDB1234',
    {
      host: process.env.DB_HOST || 'navatechdb.cfqck4kwozpu.ap-south-1.rds.amazonaws.com',
      port: process.env.DB_PORT || 3306,
      dialect: 'mysql',
      logging: false
    }
  );
};

module.exports = { getDbConnection };


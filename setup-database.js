const { Client } = require('pg');

// Database configuration for setup
const setupConfig = {
  host: 'localhost',
  port: 5432,
  user: 'postgres',
  password: '', // Set your PostgreSQL password here
  // Note: Don't include database name here for initial setup
};

const dbName = 'smart_vastu_astro_admin';

async function setupDatabase() {
  console.log('🚀 Setting up database for Smart Vastu & Astro Admin...');
  
  const client = new Client(setupConfig);
  
  try {
    // Connect to PostgreSQL
    await client.connect();
    console.log('✅ Connected to PostgreSQL server');
    
    // Check if database exists
    const dbCheckResult = await client.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [dbName]
    );
    
    if (dbCheckResult.rows.length === 0) {
      // Create database if it doesn't exist
      await client.query(`CREATE DATABASE "${dbName}"`);
      console.log(`✅ Database "${dbName}" created successfully`);
    } else {
      console.log(`✅ Database "${dbName}" already exists`);
    }
    
  } catch (error) {
    console.error('❌ Database setup failed:', error.message);
    
    if (error.message.includes('password authentication failed')) {
      console.log('\n🔧 Please update your PostgreSQL password in:');
      console.log('   1. backend/.env file (DB_PASSWORD)');
      console.log('   2. backend/setup-database.js file (setupConfig.password)');
    }
    
    if (error.message.includes('does not exist')) {
      console.log('\n🔧 Please ensure PostgreSQL is installed and running:');
      console.log('   1. Install PostgreSQL from https://www.postgresql.org/download/');
      console.log('   2. Start PostgreSQL service');
      console.log('   3. Note down your postgres user password');
    }
    
    process.exit(1);
  } finally {
    await client.end();
  }
}

if (require.main === module) {
  setupDatabase();
}

module.exports = setupDatabase;

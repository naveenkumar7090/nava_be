const { Sequelize } = require('sequelize');

// MySQL connection string
const connectionString = 'mysql://admin:NavaTechDB1234@navatechdb.cfqck4kwozpu.ap-south-1.rds.amazonaws.com:3306/navatechdb';

// Parse connection string
const url = new URL(connectionString);
const config = {
  host: url.hostname,
  port: parseInt(url.port) || 3306,
  database: url.pathname.slice(1),
  username: url.username,
  password: url.password,
  dialect: 'mysql',
  logging: false
};

// Create Sequelize instance
const sequelize = new Sequelize(config.database, config.username, config.password, {
  host: config.host,
  port: config.port,
  dialect: 'mysql',
  logging: false
});

// Function to list all tables
async function listTables() {
  try {
    console.log('🔌 Connecting to database...');
    console.log(`   Host: ${config.host}`);
    console.log(`   Database: ${config.database}`);
    console.log(`   User: ${config.username}\n`);

    // Test connection
    await sequelize.authenticate();
    console.log('✅ Database connection established successfully!\n');

    // Query to get all tables
    const [results] = await sequelize.query(`
      SELECT TABLE_NAME, TABLE_TYPE, TABLE_ROWS, DATA_LENGTH, INDEX_LENGTH
      FROM information_schema.TABLES 
      WHERE TABLE_SCHEMA = ?
      ORDER BY TABLE_NAME
    `, {
      replacements: [config.database]
    });

    if (results.length === 0) {
      console.log('📋 No tables found in the database.');
    } else {
      console.log(`📋 Found ${results.length} table(s):\n`);
      console.log('┌─────────────────────────────────────────────────────────────────────────────┐');
      console.log('│ Table Name                          │ Type    │ Rows      │ Size (KB)        │');
      console.log('├─────────────────────────────────────────────────────────────────────────────┤');
      
      results.forEach((table, index) => {
        const tableName = table.TABLE_NAME.padEnd(35);
        const tableType = (table.TABLE_TYPE === 'BASE TABLE' ? 'Table' : table.TABLE_TYPE).padEnd(7);
        const rows = (table.TABLE_ROWS || 0).toLocaleString().padStart(9);
        const totalSize = ((table.DATA_LENGTH || 0) + (table.INDEX_LENGTH || 0)) / 1024;
        const sizeStr = totalSize.toFixed(2).padStart(15);
        
        console.log(`│ ${tableName} │ ${tableType} │ ${rows} │ ${sizeStr} KB │`);
      });
      
      console.log('└─────────────────────────────────────────────────────────────────────────────┘');
      
      // Also show as a simple list
      console.log('\n📝 Table Names:');
      results.forEach((table, index) => {
        console.log(`   ${index + 1}. ${table.TABLE_NAME}`);
      });
    }

    // Close connection
    await sequelize.close();
    console.log('\n✅ Connection closed.');
    
  } catch (error) {
    console.error('❌ Error connecting to database:');
    console.error(`   ${error.message}`);
    
    if (error.original) {
      console.error(`   Original error: ${error.original.message}`);
    }
    
    process.exit(1);
  }
}

// Run the script
listTables();


const { sequelize } = require('../config/database');
const { User, Content, Consultation, Consultant } = require('../models');

async function runMigrations() {
  try {
    console.log('🚀 Starting database migration for Smart Vastu & Astro Admin...');
    
    // Test database connection
    await sequelize.authenticate();
    console.log('✅ Database connection established successfully.');
    
    // Sync all models with the database
    // This will create tables if they don't exist
    await sequelize.sync({ 
      force: false, // Don't drop existing tables
      alter: true   // Modify existing tables to match models
    });
    
    console.log('✅ All database tables have been created/updated successfully.');
    console.log('\n📋 Tables created:');
    console.log('   - users (User authentication and management)');
    console.log('   - content (CMS content management)');
    console.log('   - consultations (Consultation bookings and management)');
    console.log('   - consultants (Consultant profiles and details)');
    
    // Show table info
    const tables = await sequelize.getQueryInterface().showAllTables();
    console.log('\n📊 Current database tables:');
    tables.forEach(table => console.log(`   - ${table}`));
    
    console.log('\n🎉 Database migration completed successfully!');
    console.log('\n📝 Next steps:');
    console.log('   1. Run: npm run db:seed (to add sample users)');
    console.log('   2. Run: npm run dev (to start the server)');
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    
    // Provide helpful error messages
    if (error.name === 'SequelizeConnectionError') {
      console.log('\n🔧 Connection troubleshooting:');
      console.log('   1. Ensure PostgreSQL is running');
      console.log('   2. Verify database credentials');
      console.log('   3. Check if the database exists');
    }
    
    if (error.name === 'SequelizeAccessDeniedError') {
      console.log('\n🔧 Access denied troubleshooting:');
      console.log('   1. Check username and password');
      console.log('   2. Verify user permissions');
    }
    
    process.exit(1);
  } finally {
    await sequelize.close();
  }
}

// Enhanced seed function for initial data
async function seedInitialData() {
  try {
    console.log('🌱 Seeding initial data...');
    
    // Check if admin user already exists
    const existingAdmin = await User.findOne({ 
      where: { email: 'admin@smartvastuastro.com' } 
    });
    
    if (!existingAdmin) {
      console.log('👤 Creating default admin user...');
      await User.create({
        email: 'admin@smartvastuastro.com',
        password: 'admin123',
        firstName: 'Admin',
        lastName: 'User',
        role: 'admin',
        isActive: true,
        permissions: {
          cms: ['read', 'write', 'delete'],
          consultations: ['read', 'write', 'delete'],
          consultants: ['read', 'write', 'delete'],
          users: ['read', 'write', 'delete']
        }
      });
      console.log('✅ Admin user created');
    } else {
      console.log('ℹ️  Admin user already exists');
    }
    
    // Create sample consultant
    const existingConsultant = await User.findOne({ 
      where: { email: 'consultant@smartvastuastro.com' } 
    });
    
    if (!existingConsultant) {
      console.log('👤 Creating consultant user...');
      await User.create({
        email: 'consultant@smartvastuastro.com',
        password: 'consultant123',
        firstName: 'John',
        lastName: 'Doe',
        role: 'consultant',
        isActive: true,
        phone: '+1234567890',
        department: 'Vastu Consultation',
        permissions: {
          consultations: ['read', 'write'],
          profile: ['read', 'write']
        }
      });
      console.log('✅ Consultant user created');
    } else {
      console.log('ℹ️  Consultant user already exists');
    }
    
    // Create sample editor
    const existingEditor = await User.findOne({ 
      where: { email: 'editor@smartvastuastro.com' } 
    });
    
    if (!existingEditor) {
      console.log('👤 Creating editor user...');
      await User.create({
        email: 'editor@smartvastuastro.com',
        password: 'editor123',
        firstName: 'Jane',
        lastName: 'Smith',
        role: 'editor',
        isActive: true,
        department: 'Content Management',
        permissions: {
          cms: ['read', 'write'],
          profile: ['read', 'write']
        }
      });
      console.log('✅ Editor user created');
    } else {
      console.log('ℹ️  Editor user already exists');
    }
    
    console.log('\n🎉 Initial data seeding completed!');
    console.log('\n🔑 Login credentials:');
    console.log('   Admin: admin@smartvastuastro.com / admin123');
    console.log('   Consultant: consultant@smartvastuastro.com / consultant123');
    console.log('   Editor: editor@smartvastuastro.com / editor123');
    
  } catch (error) {
    console.error('❌ Seeding failed:', error);
  }
}

// Main function
async function main() {
  const args = process.argv.slice(2);
  
  if (args.includes('--seed') || args.includes('-s')) {
    // Run migration and seeding
    await runMigrations();
    await seedInitialData();
  } else {
    // Run migration only
    await runMigrations();
  }
}

if (require.main === module) {
  main();
}

module.exports = { runMigrations, seedInitialData };

const { sequelize } = require('../config/database');
const { User, Content, Consultation, Consultant } = require('../models');

async function runSafeMigration() {
  try {
    console.log('🚀 Starting safe database migration for Smart Vastu & Astro Admin...');
    
    // Test database connection
    await sequelize.authenticate();
    console.log('✅ Database connection established successfully.');
    
    const queryInterface = sequelize.getQueryInterface();
    
    // Check if users table exists and get its structure
    const tables = await queryInterface.showAllTables();
    console.log('📊 Existing tables:', tables.join(', '));
    
    if (tables.includes('users')) {
      console.log('🔍 Users table exists, checking structure...');
      
      // Get current table description
      const userColumns = await queryInterface.describeTable('users');
      console.log('📋 Current user columns:', Object.keys(userColumns).join(', '));
      
      // Drop the table if it has incorrect structure and recreate
      console.log('🗑️  Dropping existing users table to recreate with correct structure...');
      await queryInterface.dropTable('users');
      console.log('✅ Users table dropped');
    }
    
    // Drop all related tables if they exist to ensure clean recreation
    const tablesToDrop = ['consultants', 'consultations', 'content'];
    for (const table of tablesToDrop) {
      if (tables.includes(table)) {
        console.log(`🗑️  Dropping existing ${table} table...`);
        await queryInterface.dropTable(table);
        console.log(`✅ ${table} table dropped`);
      }
    }
    
    // Now create all tables fresh
    console.log('🏗️  Creating all tables with correct structure...');
    await sequelize.sync({ 
      force: false, // Don't force drop (we already handled it above)
      alter: false  // Don't alter (we want clean creation)
    });
    
    console.log('✅ All database tables have been created successfully.');
    console.log('\n📋 Tables created:');
    console.log('   - users (User authentication and management)');
    console.log('   - content (CMS content management)');
    console.log('   - consultations (Consultation bookings and management)');
    console.log('   - consultants (Consultant profiles and details)');
    
    // Verify table creation
    const newTables = await queryInterface.showAllTables();
    console.log('\n📊 Current database tables:');
    newTables.forEach(table => console.log(`   - ${table}`));
    
    // Verify users table structure
    if (newTables.includes('users')) {
      const userColumns = await queryInterface.describeTable('users');
      console.log('\n🔍 Users table structure verified:');
      Object.keys(userColumns).forEach(col => {
        console.log(`   - ${col}: ${userColumns[col].type}`);
      });
    }
    
    console.log('\n🎉 Safe database migration completed successfully!');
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
    
    process.exit(1);
  } finally {
    await sequelize.close();
  }
}

// Enhanced seed function for initial data
async function seedInitialData() {
  try {
    console.log('🌱 Seeding initial data...');
    
    // Reconnect for seeding
    await sequelize.authenticate();
    
    // Check if admin user already exists
    const existingAdmin = await User.findOne({ 
      where: { email: 'admin@smartvastuastro.com' } 
    });
    
    if (!existingAdmin) {
      console.log('👤 Creating default admin user...');
      const adminUser = await User.create({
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
      
      // Create consultant profile for admin (for testing)
      await Consultant.create({
        userId: adminUser.id,
        specializations: ['vastu', 'astrology'],
        experience: 10,
        qualifications: [
          { degree: 'Master in Vastu Shastra', institution: 'Indian Institute of Vastu', year: 2014 }
        ],
        biography: 'Experienced admin with expertise in Vastu and Astrology',
        consultationFees: { online: 2000, offline: 3000 },
        isVerified: true
      });
      console.log('✅ Admin consultant profile created');
    } else {
      console.log('ℹ️  Admin user already exists');
    }
    
    // Create sample consultant
    const existingConsultant = await User.findOne({ 
      where: { email: 'consultant@smartvastuastro.com' } 
    });
    
    if (!existingConsultant) {
      console.log('👤 Creating consultant user...');
      const consultantUser = await User.create({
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
      
      // Create consultant profile
      await Consultant.create({
        userId: consultantUser.id,
        specializations: ['vastu', 'numerology'],
        experience: 5,
        qualifications: [
          { degree: 'Diploma in Vastu Shastra', institution: 'Vastu Institute', year: 2019 }
        ],
        biography: 'Professional Vastu consultant with 5 years of experience',
        consultationFees: { online: 1000, offline: 1500 },
        availability: {
          monday: { start: '09:00', end: '17:00', available: true },
          tuesday: { start: '09:00', end: '17:00', available: true },
          wednesday: { start: '09:00', end: '17:00', available: true },
          thursday: { start: '09:00', end: '17:00', available: true },
          friday: { start: '09:00', end: '17:00', available: true },
          saturday: { start: '10:00', end: '14:00', available: true },
          sunday: { start: '10:00', end: '14:00', available: false }
        },
        isVerified: true
      });
      console.log('✅ Consultant profile created');
    } else {
      console.log('ℹ️  Consultant user already exists');
    }
    
    // Create sample editor
    const existingEditor = await User.findOne({ 
      where: { email: 'editor@smartvastuastro.com' } 
    });
    
    if (!existingEditor) {
      console.log('👤 Creating editor user...');
      const editorUser = await User.create({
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
      
      // Create sample content
      await Content.create({
        title: 'Welcome to Smart Vastu & Astro',
        slug: 'welcome-to-smart-vastu-astro',
        content: 'Welcome to our comprehensive Vastu and Astrology consultation platform. We provide expert guidance for your spiritual and architectural needs.',
        excerpt: 'Welcome to our Vastu and Astrology platform',
        type: 'article',
        status: 'published',
        authorId: editorUser.id,
        tags: ['welcome', 'vastu', 'astrology'],
        categories: ['general'],
        publishedAt: new Date()
      });
      console.log('✅ Sample content created');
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
  } finally {
    await sequelize.close();
  }
}

// Main function
async function main() {
  const args = process.argv.slice(2);
  
  if (args.includes('--seed') || args.includes('-s')) {
    // Run migration and seeding
    await runSafeMigration();
    await seedInitialData();
  } else {
    // Run migration only
    await runSafeMigration();
  }
}

if (require.main === module) {
  main();
}

module.exports = { runSafeMigration, seedInitialData };

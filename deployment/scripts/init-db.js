require('dotenv').config();
const { Sequelize } = require('sequelize');

// Create connection without specifying database first
const adminSequelize = new Sequelize({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  dialect: 'postgres',
  username: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '123',
  logging: false
});

async function initializeDatabase() {
  try {
    console.log('🚀 Initializing Smart Vastu & Astro database...');
    
    // Test connection
    await adminSequelize.authenticate();
    console.log('✅ PostgreSQL connection established');
    
    // Create database if it doesn't exist
    const dbName = 'smart_vastu_astro_admin';
    
    try {
      // Check if database exists
      const [results] = await adminSequelize.query(
        "SELECT 1 FROM pg_database WHERE datname = :dbName",
        { replacements: { dbName } }
      );
      
      if (results.length === 0) {
        console.log(`📦 Creating database: ${dbName}`);
        await adminSequelize.query(`CREATE DATABASE "${dbName}"`);
        console.log('✅ Database created successfully');
      } else {
        console.log(`📦 Database ${dbName} already exists`);
      }
    } catch (error) {
      console.log('ℹ️  Database creation skipped (might already exist)');
    }
    
    await adminSequelize.close();
    
    // Now connect to our application database
    const { sequelize } = require('../config/database');
    
    console.log('🔌 Connecting to application database...');
    await sequelize.authenticate();
    console.log('✅ Application database connection established');
    
    // Initialize models and sync
    console.log('🏗️  Creating database schema...');
    
    // Import all models to ensure they're registered
    require('../models/User');
    require('../models/Content'); 
    require('../models/Consultation');
    require('../models/Consultant');
    
    // Sync database with force: true to recreate everything
    await sequelize.sync({ force: true, logging: console.log });
    console.log('✅ Database schema created successfully');
    
    // Seed initial data
    console.log('\n🌱 Seeding initial data...');
    
    const User = require('../models/User');
    const Content = require('../models/Content');
    const Consultation = require('../models/Consultation');
    const Consultant = require('../models/Consultant');
    
    // Create admin user
    console.log('👤 Creating admin user...');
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
    
    // Create consultant user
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
    console.log('👤 Creating consultant profile...');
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
    
    // Create editor user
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
    console.log('📝 Creating sample content...');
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
    
    // Create sample consultation
    console.log('📅 Creating sample consultation...');
    await Consultation.create({
      clientName: 'Test Client',
      clientEmail: 'client@example.com',
      clientPhone: '+1234567890',
      consultantId: consultantUser.id,
      type: 'vastu',
      serviceType: 'online',
      scheduledDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
      duration: 60,
      status: 'scheduled',
      consultationFee: 1000.00,
      notes: 'Initial consultation for home Vastu',
      clientAddress: {
        street: '123 Main St',
        city: 'Mumbai',
        state: 'Maharashtra',
        country: 'India',
        pincode: '400001'
      }
    });
    console.log('✅ Sample consultation created');
    
    await sequelize.close();
    
    console.log('\n🎉 Database initialization completed successfully!');
    console.log('\n📊 Created tables:');
    console.log('   ✓ users');
    console.log('   ✓ content');
    console.log('   ✓ consultations');
    console.log('   ✓ consultants');
    
    console.log('\n👥 Created users:');
    console.log('   ✓ Admin user');
    console.log('   ✓ Consultant user with profile');
    console.log('   ✓ Editor user');
    
    console.log('\n📝 Sample data:');
    console.log('   ✓ Welcome article');
    console.log('   ✓ Sample consultation');
    
    console.log('\n🔑 Login credentials:');
    console.log('   📧 Admin: admin@smartvastuastro.com / admin123');
    console.log('   📧 Consultant: consultant@smartvastuastro.com / consultant123');
    console.log('   📧 Editor: editor@smartvastuastro.com / editor123');
    
    console.log('\n📝 Next steps:');
    console.log('   1. Run: npm run dev (to start the server)');
    console.log('   2. Open: http://localhost:3000 (frontend)');
    console.log('   3. API available at: http://localhost:5000');
    
  } catch (error) {
    console.error('❌ Database initialization failed:', error);
    
    if (error.name === 'SequelizeConnectionError') {
      console.log('\n🔧 Connection troubleshooting:');
      console.log('   1. Ensure PostgreSQL is running');
      console.log('   2. Check database credentials in .env file');
      console.log('   3. Verify PostgreSQL user and password');
    }
    
    if (error.name === 'SequelizeValidationError') {
      console.log('\n🔧 Validation errors:');
      error.errors.forEach(err => {
        console.log(`   - ${err.path}: ${err.message}`);
      });
    }
    
    process.exit(1);
  }
}

if (require.main === module) {
  initializeDatabase();
}

module.exports = initializeDatabase;

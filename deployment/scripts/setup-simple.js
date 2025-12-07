const { sequelize } = require('../config/database');

async function setupDatabase() {
  try {
    console.log('🚀 Starting simple database setup...');
    
    // Test connection
    await sequelize.authenticate();
    console.log('✅ Database connection established successfully.');
    console.log('   Host:', process.env.DB_HOST || 'localhost');
    console.log('   Database:', process.env.DB_NAME || 'postgres');
    console.log('   User:', process.env.DB_USER || 'postgres');
    
    // Simple sync with force: true to recreate all tables
    console.log('🏗️  Creating/recreating database tables...');
    await sequelize.sync({ force: true });
    
    console.log('✅ All database tables created successfully!');
    
    // Import models after sync to ensure tables exist
    const User = require('../models/User');
    const Content = require('../models/Content');
    const Consultation = require('../models/Consultation');
    const Consultant = require('../models/Consultant');
    
    console.log('\n📋 Tables created:');
    console.log('   ✓ users (User authentication and management)');
    console.log('   ✓ content (CMS content management)');
    console.log('   ✓ consultations (Consultation bookings and management)');
    console.log('   ✓ consultants (Consultant profiles and details)');
    
    // Seed initial data
    console.log('\n🌱 Seeding initial data...');
    
    // Create admin user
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
    
    // Create editor user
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
    
    // Create sample consultation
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
    
    console.log('\n🎉 Database setup completed successfully!');
    console.log('\n🔑 Login credentials:');
    console.log('   📧 Admin: admin@smartvastuastro.com / admin123');
    console.log('   📧 Consultant: consultant@smartvastuastro.com / consultant123');
    console.log('   📧 Editor: editor@smartvastuastro.com / editor123');
    
    console.log('\n📝 Next steps:');
    console.log('   1. Run: npm run dev (to start the server)');
    console.log('   2. Open: http://localhost:3000 (frontend)');
    console.log('   3. API available at: http://localhost:5000');
    
  } catch (error) {
    console.error('❌ Setup failed:', error);
    
    if (error.name === 'SequelizeConnectionError') {
      console.log('\n🔧 Connection troubleshooting:');
      console.log('   1. Ensure PostgreSQL is running');
      console.log('   2. Create .env file with correct credentials');
      console.log('   3. Check database name: "postgres"');
      console.log('   4. Check credentials: user="postgres", password="123"');
    }
    
    if (error.name === 'SequelizeValidationError') {
      console.log('\n🔧 Validation error details:');
      error.errors.forEach(err => {
        console.log(`   - ${err.path}: ${err.message}`);
      });
    }
    
    process.exit(1);
  } finally {
    await sequelize.close();
  }
}

if (require.main === module) {
  setupDatabase();
}

module.exports = setupDatabase;

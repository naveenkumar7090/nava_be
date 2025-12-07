const { sequelize } = require('../config/database');
const User = require('../models/User');

const seedUsers = async () => {
  try {
    await sequelize.authenticate();
    console.log('Database connection established for seeding.');

    // Sync database
    await sequelize.sync({ force: false });

    // Check if admin user exists
    const existingAdmin = await User.findOne({ where: { email: 'admin@smartvastuastro.com' } });
    
    if (!existingAdmin) {
      // Create default admin user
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
      console.log('Admin user created successfully');
    }

    // Create sample consultant user
    const existingConsultant = await User.findOne({ where: { email: 'consultant@smartvastuastro.com' } });
    
    if (!existingConsultant) {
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
      console.log('Consultant user created successfully');
    }

    // Create sample editor user
    const existingEditor = await User.findOne({ where: { email: 'editor@smartvastuastro.com' } });
    
    if (!existingEditor) {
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
      console.log('Editor user created successfully');
    }

    console.log('Database seeding completed successfully');
    process.exit(0);
  } catch (error) {
    console.error('Error seeding database:', error);
    process.exit(1);
  }
};

seedUsers();

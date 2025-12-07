const { DataTypes } = require('sequelize');
const { getSequelize, isDbConnected } = require('../config/database');

// Create mock model when database is not available
const createMockConsultant = () => ({
  findOne: () => Promise.resolve(null),
  findByPk: () => Promise.resolve(null),
  findAndCountAll: () => Promise.resolve({ count: 0, rows: [] }),
  create: () => Promise.reject(new Error('Database not available')),
  update: () => Promise.reject(new Error('Database not available')),
  destroy: () => Promise.reject(new Error('Database not available'))
});

let Consultant;
try {
  const sequelize = getSequelize();
  if (isDbConnected() && sequelize && typeof sequelize.define === 'function') {
    Consultant = sequelize.define('Consultant', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: false,
    unique: true,
    references: {
      model: 'users',
      key: 'id'
    }
  },
  specializations: {
    type: DataTypes.JSONB,
    allowNull: false,
    defaultValue: [],
    // Array of: ['vastu', 'astrology', 'numerology', 'gemstone', 'feng-shui']
  },
  experience: {
    type: DataTypes.INTEGER, // years
    allowNull: false,
    defaultValue: 0
  },
  qualifications: {
    type: DataTypes.JSONB,
    defaultValue: [],
    // Array of objects: [{ degree, institution, year }]
  },
  certifications: {
    type: DataTypes.JSONB,
    defaultValue: [],
    // Array of objects: [{ name, issuer, year, expiryDate }]
  },
  biography: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  languages: {
    type: DataTypes.JSONB,
    defaultValue: ['English'],
    // Array of languages: ['English', 'Hindi', 'Sanskrit']
  },
  availability: {
    type: DataTypes.JSONB,
    defaultValue: {},
    // Object: { monday: { start: '09:00', end: '17:00', available: true }, ... }
  },
  timeZone: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'Asia/Kolkata'
  },
  consultationFees: {
    type: DataTypes.JSONB,
    defaultValue: {},
    // Object: { online: 1000, offline: 1500, phone: 800, email: 500 }
  },
  rating: {
    type: DataTypes.DECIMAL(3, 2),
    allowNull: true,
    validate: {
      min: 0,
      max: 5
    }
  },
  totalConsultations: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  totalReviews: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  isVerified: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  profileImage: {
    type: DataTypes.STRING,
    allowNull: true
  },
  website: {
    type: DataTypes.STRING,
    allowNull: true,
    validate: {
      isUrl: true
    }
  },
  socialLinks: {
    type: DataTypes.JSONB,
    defaultValue: {},
    // Object: { facebook, instagram, youtube, linkedin }
  },
  address: {
    type: DataTypes.JSONB,
    allowNull: true,
    // Object: { street, city, state, country, pincode }
  },
  bankDetails: {
    type: DataTypes.JSONB,
    allowNull: true,
    // Object: { accountNumber, ifscCode, bankName, accountHolder }
  },
  commissionRate: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: false,
    defaultValue: 10.00 // 10% commission
  },
  joinedDate: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW
  },
  lastActiveAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  totalEarnings: {
    type: DataTypes.DECIMAL(12, 2),
    defaultValue: 0.00
  },
  currentMonthEarnings: {
    type: DataTypes.DECIMAL(12, 2),
    defaultValue: 0.00
  }
}, {
  tableName: 'consultants',
  indexes: [
    {
      unique: true,
      fields: ['user_id']
    },
    {
      fields: ['is_active']
    },
    {
      fields: ['is_verified']
    },
    {
      fields: ['rating']
    },
    {
      fields: ['experience']
    },
    {
      fields: ['specializations'],
      using: 'gin'
    }
  ]
    });
  } else {
    Consultant = createMockConsultant();
  }
} catch (error) {
  console.warn('⚠️ Consultant model creation failed, using mock model:', error.message);
  Consultant = createMockConsultant();
}

module.exports = Consultant;

const { DataTypes } = require('sequelize');
const { getSequelize, isDbConnected } = require('../config/database');

// Create mock model when database is not available
const createMockConsultation = () => ({
  findOne: () => Promise.resolve(null),
  findByPk: () => Promise.resolve(null),
  findAndCountAll: () => Promise.resolve({ count: 0, rows: [] }),
  create: () => Promise.reject(new Error('Database not available')),
  update: () => Promise.reject(new Error('Database not available')),
  destroy: () => Promise.reject(new Error('Database not available'))
});

let Consultation;
try {
  const sequelize = getSequelize();
  if (isDbConnected() && sequelize && typeof sequelize.define === 'function') {
    Consultation = sequelize.define('Consultation', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  clientName: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      len: [2, 100]
    }
  },
  clientEmail: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      isEmail: true
    }
  },
  clientPhone: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      len: [10, 15]
    }
  },
  consultantId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'users',
      key: 'id'
    }
  },
  type: {
    type: DataTypes.ENUM('vastu', 'astrology', 'numerology', 'gemstone'),
    allowNull: false
  },
  serviceType: {
    type: DataTypes.ENUM('online', 'offline', 'phone', 'email'),
    allowNull: false,
    defaultValue: 'online'
  },
  scheduledDate: {
    type: DataTypes.DATE,
    allowNull: false
  },
  duration: {
    type: DataTypes.INTEGER, // in minutes
    allowNull: false,
    defaultValue: 60
  },
  status: {
    type: DataTypes.ENUM('scheduled', 'confirmed', 'in-progress', 'completed', 'cancelled', 'rescheduled'),
    allowNull: false,
    defaultValue: 'scheduled'
  },
  meetingLink: {
    type: DataTypes.STRING,
    allowNull: true
  },
  notes: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  clientAddress: {
    type: DataTypes.JSONB,
    allowNull: true,
    // Structure: { street, city, state, country, pincode }
  },
  birthDetails: {
    type: DataTypes.JSONB,
    allowNull: true,
    // Structure: { date, time, place, latitude, longitude }
  },
  consultationFee: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
    defaultValue: 0.00
  },
  paymentStatus: {
    type: DataTypes.ENUM('pending', 'paid', 'refunded', 'cancelled'),
    allowNull: false,
    defaultValue: 'pending'
  },
  paymentId: {
    type: DataTypes.STRING,
    allowNull: true
  },
  report: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  recommendations: {
    type: DataTypes.JSONB,
    defaultValue: []
  },
  rating: {
    type: DataTypes.INTEGER,
    allowNull: true,
    validate: {
      min: 1,
      max: 5
    }
  },
  feedback: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  followUpRequired: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  followUpDate: {
    type: DataTypes.DATE,
    allowNull: true
  }
}, {
  tableName: 'consultations',
  indexes: [
    {
      fields: ['client_email']
    },
    {
      fields: ['consultant_id']
    },
    {
      fields: ['status']
    },
    {
      fields: ['type']
    },
    {
      fields: ['scheduled_date']
    },
    {
      fields: ['payment_status']
    }
  ]
    });
  } else {
    Consultation = createMockConsultation();
  }
} catch (error) {
  console.warn('⚠️ Consultation model creation failed, using mock model:', error.message);
  Consultation = createMockConsultation();
}

module.exports = Consultation;

const { DataTypes } = require('sequelize');
const bcrypt = require('bcryptjs');
const { getSequelize, isDbConnected } = require('../config/database');

// Create a mock User model when database is not available
const createMockUser = () => {
  return {
    findOne: () => Promise.resolve(null),
    findByPk: () => Promise.resolve(null),
    findAndCountAll: () => Promise.resolve({ count: 0, rows: [] }),
    create: () => Promise.reject(new Error('Database not available')),
    update: () => Promise.reject(new Error('Database not available')),
    destroy: () => Promise.reject(new Error('Database not available'))
  };
};

// Only define the model if database is connected
let User;
try {
  const sequelize = getSequelize();
  if (isDbConnected() && sequelize && typeof sequelize.define === 'function') {
    User = sequelize.define('User', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    validate: {
      isEmail: true
    }
  },
  password: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      len: [6, 255]
    }
  },
  firstName: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      len: [2, 50]
    }
  },
  lastName: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      len: [2, 50]
    }
  },
  role: {
    type: DataTypes.ENUM('admin', 'consultant', 'editor'),
    allowNull: false,
    defaultValue: 'editor'
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  lastLogin: {
    type: DataTypes.DATE,
    allowNull: true
  },
  avatar: {
    type: DataTypes.STRING,
    allowNull: true
  },
  phone: {
    type: DataTypes.STRING,
    allowNull: true,
    validate: {
      len: [10, 15]
    }
  },
  department: {
    type: DataTypes.STRING,
    allowNull: true
  },
  permissions: {
    type: DataTypes.JSONB,
    defaultValue: {}
  }
}, {
  tableName: 'users',
  indexes: [
    {
      unique: true,
      fields: ['email']
    },
    {
      fields: ['role']
    },
    {
      name: 'users_is_active',
      fields: ['is_active']
    }
  ]
    });

    // Hash password before saving
    User.beforeCreate(async (user) => {
      if (user.password) {
        const salt = await bcrypt.genSalt(12);
        user.password = await bcrypt.hash(user.password, salt);
      }
    });

    User.beforeUpdate(async (user) => {
      if (user.changed('password')) {
        const salt = await bcrypt.genSalt(12);
        user.password = await bcrypt.hash(user.password, salt);
      }
    });

    // Instance methods
    User.prototype.comparePassword = async function(candidatePassword) {
      return bcrypt.compare(candidatePassword, this.password);
    };

    User.prototype.toJSON = function() {
      const values = Object.assign({}, this.get());
      delete values.password;
      return values;
    };
  } else {
    // Database not available, use mock
    User = createMockUser();
  }
} catch (error) {
  console.warn('⚠️ User model creation failed, using mock model:', error.message);
  User = createMockUser();
}

module.exports = User;

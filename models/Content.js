const { DataTypes } = require('sequelize');
const { getSequelize, isDbConnected } = require('../config/database');

// Create mock model when database is not available
const createMockContent = () => ({
  findOne: () => Promise.resolve(null),
  findByPk: () => Promise.resolve(null),
  findAndCountAll: () => Promise.resolve({ count: 0, rows: [] }),
  create: () => Promise.reject(new Error('Database not available')),
  update: () => Promise.reject(new Error('Database not available')),
  destroy: () => Promise.reject(new Error('Database not available'))
});

let Content;
try {
  const sequelize = getSequelize();
  if (isDbConnected() && sequelize && typeof sequelize.define === 'function') {
    Content = sequelize.define('Content', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  title: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      len: [3, 255]
    }
  },
  slug: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    validate: {
      len: [3, 255]
    }
  },
  content: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  excerpt: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  type: {
    type: DataTypes.ENUM('article', 'blog', 'page', 'service'),
    allowNull: false,
    defaultValue: 'article'
  },
  status: {
    type: DataTypes.ENUM('draft', 'published', 'archived'),
    allowNull: false,
    defaultValue: 'draft'
  },
  authorId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'users',
      key: 'id'
    }
  },
  featuredImage: {
    type: DataTypes.STRING,
    allowNull: true
  },
  metaTitle: {
    type: DataTypes.STRING,
    allowNull: true,
    validate: {
      len: [0, 60]
    }
  },
  metaDescription: {
    type: DataTypes.STRING,
    allowNull: true,
    validate: {
      len: [0, 160]
    }
  },
  tags: {
    type: DataTypes.JSONB,
    defaultValue: []
  },
  categories: {
    type: DataTypes.JSONB,
    defaultValue: []
  },
  publishedAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  viewCount: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  featured: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  }
}, {
  tableName: 'content',
  indexes: [
    {
      unique: true,
      fields: ['slug']
    },
    {
      fields: ['status']
    },
    {
      fields: ['type']
    },
    {
      fields: ['author_id']
    },
    {
      fields: ['published_at']
    }
  ]
    });
  } else {
    Content = createMockContent();
  }
} catch (error) {
  console.warn('⚠️ Content model creation failed, using mock model:', error.message);
  Content = createMockContent();
}

module.exports = Content;

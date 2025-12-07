const { getSequelize, isDbConnected } = require('../config/database');
const User = require('./User');
const Content = require('./Content');
const Consultation = require('./Consultation');
const Consultant = require('./Consultant');

// Define all models
const models = {
  User,
  Content,
  Consultation,
  Consultant
};

// Define associations only if database is connected
const defineAssociations = () => {
  try {
    if (!isDbConnected()) {
      console.log('⚠️ Skipping model associations - database not connected');
      return;
    }

    // User associations
    if (User.hasMany && Content.belongsTo) {
      User.hasMany(Content, { foreignKey: 'authorId', as: 'contents' });
      User.hasMany(Consultation, { foreignKey: 'consultantId', as: 'consultations' });
      User.hasOne(Consultant, { foreignKey: 'userId', as: 'consultantProfile' });

      // Content associations
      Content.belongsTo(User, { foreignKey: 'authorId', as: 'author' });

      // Consultation associations
      Consultation.belongsTo(User, { foreignKey: 'consultantId', as: 'consultant' });

      // Consultant associations
      Consultant.belongsTo(User, { foreignKey: 'userId', as: 'user' });
      Consultant.hasMany(Consultation, { foreignKey: 'consultantId', as: 'consultations' });
    }
  } catch (error) {
    console.warn('⚠️ Failed to define model associations:', error.message);
  }
};

// Initialize associations only if database is connected
if (isDbConnected()) {
  try {
    defineAssociations();

    // Initialize associations from models if they have associate method
    Object.keys(models).forEach(modelName => {
      if (models[modelName] && models[modelName].associate) {
        models[modelName].associate(models);
      }
    });
  } catch (error) {
    console.warn('⚠️ Failed to initialize model associations:', error.message);
  }
}

module.exports = {
  sequelize: getSequelize(),
  defineAssociations,
  ...models
};

const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { Sequelize } = require('sequelize');
const { getDbConnection } = require('../utils/dbConnection');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    // Create uploads directory if it doesn't exist
    const uploadDir = path.join(__dirname, '../uploads/remedies');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    // Generate unique filename: customer_id_timestamp.pdf
    const customerId = req.body.customer_id || 'unknown';
    const timestamp = Date.now();
    const ext = path.extname(file.originalname);
    cb(null, `remedy_${customerId}_${timestamp}${ext}`);
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  },
  fileFilter: function (req, file, cb) {
    // Only allow PDF files - check both mimetype and extension
    const isPDF = file.mimetype === 'application/pdf' || 
                  file.originalname.toLowerCase().endsWith('.pdf');
    if (isPDF) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed. Received: ' + file.mimetype));
    }
  }
});

// Error handling middleware for multer
const handleMulterError = (err, req, res, next) => {
  console.log('🔍 Multer error handler called:', err);
  if (err instanceof multer.MulterError) {
    console.log('📦 Multer error:', err.code, err.message);
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        status: 'error',
        message: 'File too large. Maximum size is 10MB',
        error: err.message
      });
    }
    return res.status(400).json({
      status: 'error',
      message: 'File upload error',
      error: err.message
    });
  } else if (err) {
    // Handle fileFilter errors and other errors
    console.log('⚠️ Non-multer error in multer handler:', err.message);
    return res.status(400).json({
      status: 'error',
      message: err.message || 'File validation failed',
      error: err.message
    });
  }
  next();
};

// Create remedy table if it doesn't exist
const createRemedyTable = async (sequelize) => {
  try {
    // First, check if table exists
    const [tables] = await sequelize.query(`
      SELECT TABLE_NAME 
      FROM information_schema.TABLES 
      WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'remedy'
    `);
    
    if (tables.length === 0) {
      // Table doesn't exist, create it
      await sequelize.query(`
        CREATE TABLE remedy (
          id INT AUTO_INCREMENT PRIMARY KEY,
          customer_id INT NOT NULL,
          problems TEXT,
          diagnosis TEXT,
          suggestions TEXT,
          products TEXT,
          reminders TEXT,
          file_path VARCHAR(500),
          file_name VARCHAR(255),
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX idx_customer_id (customer_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);
      console.log('✅ Remedy table created');
    } else {
      // Table exists, check if UNIQUE constraint exists and remove it if needed
      try {
        const [constraints] = await sequelize.query(`
          SELECT CONSTRAINT_NAME 
          FROM information_schema.TABLE_CONSTRAINTS 
          WHERE TABLE_SCHEMA = DATABASE() 
          AND TABLE_NAME = 'remedy' 
          AND CONSTRAINT_TYPE = 'UNIQUE'
          AND CONSTRAINT_NAME LIKE '%customer_id%'
        `);
        
        if (constraints.length > 0) {
          console.log('🔄 Removing UNIQUE constraint on customer_id to allow multiple remedies...');
          for (const constraint of constraints) {
            await sequelize.query(`
              ALTER TABLE remedy DROP INDEX ${constraint.CONSTRAINT_NAME}
            `);
          }
          console.log('✅ UNIQUE constraint removed');
        }
      } catch (alterError) {
        console.warn('⚠️ Could not alter table (may already be correct):', alterError.message);
      }
    }
    console.log('✅ Remedy table ready');
  } catch (error) {
    console.error('❌ Error creating remedy table:', error);
    throw error;
  }
};

// Save or update remedy data and file
// Note: Multer errors are handled by wrapping in try-catch and handleMulterError
router.post('/', (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      return handleMulterError(err, req, res, next);
    }
    next();
  });
}, async (req, res) => {
  let sequelize = null;
  
  try {
    sequelize = getDbConnection();
    await sequelize.authenticate();
    
    // Create table if it doesn't exist
    await createRemedyTable(sequelize);
    
    const { customer_id, problems, diagnosis, suggestions, products, reminders } = req.body;
    
    console.log('📥 Received remedy data:', {
      customer_id,
      hasFile: !!req.file,
      fileInfo: req.file ? {
        originalname: req.file.originalname,
        mimetype: req.file.mimetype,
        size: req.file.size
      } : null
    });
    
    // Validate required fields
    if (!customer_id) {
      return res.status(400).json({
        status: 'error',
        message: 'customer_id is required'
      });
    }
    
    // Get file information if uploaded
    let filePath = null;
    let fileName = null;
    if (req.file) {
      filePath = req.file.path;
      fileName = req.file.filename;
      console.log('📄 File uploaded:', { filePath, fileName });
    } else {
      console.log('⚠️ No file uploaded');
    }
    
    // Always create a new remedy (multiple remedies allowed per customer)
    console.log('💾 Creating new remedy for customer_id:', customer_id);
    const insertData = {
      customer_id: parseInt(customer_id),
      problems: problems || null,
      diagnosis: diagnosis || null,
      suggestions: suggestions || null,
      products: products || null,
      reminders: reminders || null,
      file_path: filePath || null,
      file_name: fileName || null
    };
    console.log('📝 Insert data:', { ...insertData, file_path: filePath ? 'present' : 'null', file_name: fileName || 'null' });
    
    try {
      const [insertResult] = await sequelize.query(
        `INSERT INTO remedy (customer_id, problems, diagnosis, suggestions, products, reminders, file_path, file_name)
         VALUES (:customer_id, :problems, :diagnosis, :suggestions, :products, :reminders, :file_path, :file_name)`,
        {
          replacements: insertData,
          type: Sequelize.QueryTypes.INSERT
        }
      );
      console.log('✅ Remedy created successfully, ID:', insertResult);
      
      res.status(201).json({
        status: 'success',
        message: 'Remedy saved successfully',
        data: {
          id: insertResult,
          customer_id: parseInt(customer_id),
          created: true
        }
      });
    } catch (insertError) {
      console.error('❌ INSERT error details:', {
        message: insertError.message,
        name: insertError.name,
        code: insertError.code,
        original: insertError.original ? {
          code: insertError.original.code,
          sqlMessage: insertError.original.sqlMessage,
          sql: insertError.original.sql
        } : null
      });
      throw insertError; // Re-throw to be caught by outer catch
    }
  } catch (error) {
    console.error('❌ Error saving remedy:', error);
    console.error('Error details:', {
      message: error.message,
      stack: error.stack,
      name: error.name
    });
    
    // Delete uploaded file if there was an error
    if (req.file && req.file.path) {
      try {
        if (fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }
      } catch (fileError) {
        console.warn('⚠️ Could not delete uploaded file:', fileError);
      }
    }
    
    // Check if it's a database error
    if (error.name === 'SequelizeValidationError') {
      return res.status(400).json({
        status: 'error',
        message: 'Validation error',
        error: error.message || 'Database validation failed',
        details: error.errors
      });
    }
    
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(400).json({
        status: 'error',
        message: 'A remedy already exists for this customer',
        error: error.message || 'Unique constraint violation'
      });
    }
    
    // Check for MySQL errors
    if (error.original && error.original.code) {
      console.log('🗄️ MySQL error:', error.original.code, error.original.sqlMessage);
      if (error.original.code === 'ER_DUP_ENTRY') {
        return res.status(400).json({
          status: 'error',
          message: 'A remedy already exists for this customer',
          error: error.original.sqlMessage || 'Duplicate entry'
        });
      }
      if (error.original.code === 'ER_NO_SUCH_TABLE') {
        return res.status(500).json({
          status: 'error',
          message: 'Database table not found. Please check database setup.',
          error: error.original.sqlMessage
        });
      }
    }
    
    res.status(500).json({
      status: 'error',
      message: 'Failed to save remedy',
      error: error.message || 'Unknown error occurred',
      errorType: error.name || 'Unknown',
      errorCode: error.code || error.original?.code || 'N/A'
    });
  } finally {
    if (sequelize) {
      try {
        await sequelize.close();
      } catch (closeError) {
        console.warn('⚠️ Error closing database connection:', closeError.message);
      }
    }
  }
});

// Get all remedies by customer_id (returns array of all remedies)
router.get('/:customer_id', async (req, res) => {
  let sequelize = null;
  
  try {
    sequelize = getDbConnection();
    await sequelize.authenticate();
    
    const customerId = parseInt(req.params.customer_id);
    
    if (isNaN(customerId)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid customer_id'
      });
    }
    
    const remedies = await sequelize.query(
      `SELECT * FROM remedy WHERE customer_id = :customer_id ORDER BY created_at DESC`,
      {
        replacements: { customer_id: customerId },
        type: Sequelize.QueryTypes.SELECT
      }
    );
    
    // Ensure remedies is an array
    const remediesArray = Array.isArray(remedies) ? remedies : [];
    
    console.log('📊 Found', remediesArray.length, 'remedies for customer_id:', customerId);
    
    // Process all remedies and add file URLs
    const remediesWithUrls = remediesArray.map(remedy => {
      let fileUrl = null;
      if (remedy.file_path && fs.existsSync(remedy.file_path)) {
        fileUrl = `/uploads/remedies/${remedy.file_name}`;
      }
      return {
        ...remedy,
        file_url: fileUrl
      };
    });
    
    res.status(200).json({
      status: 'success',
      data: {
        remedies: remediesWithUrls,
        count: remediesWithUrls.length
      }
    });
  } catch (error) {
    console.error('❌ Error fetching remedies:', error);
    console.error('Error details:', {
      message: error.message,
      name: error.name,
      code: error.code,
      original: error.original ? {
        code: error.original.code,
        sqlMessage: error.original.sqlMessage
      } : null
    });
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch remedies',
      error: error.message,
      errorType: error.name || 'Unknown',
      ...(error.original && {
        databaseError: {
          code: error.original.code,
          message: error.original.sqlMessage
        }
      })
    });
  } finally {
    if (sequelize) {
      try {
        await sequelize.close();
      } catch (closeError) {
        console.warn('⚠️ Error closing database connection:', closeError.message);
      }
    }
  }
});

// Download remedy file by remedy ID
router.get('/file/:remedy_id', async (req, res) => {
  let sequelize = null;
  
  try {
    sequelize = getDbConnection();
    await sequelize.authenticate();
    
    const remedyId = parseInt(req.params.remedy_id);
    
    if (isNaN(remedyId)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid remedy_id'
      });
    }
    
    const remedies = await sequelize.query(
      `SELECT file_path, file_name FROM remedy WHERE id = :remedy_id LIMIT 1`,
      {
        replacements: { remedy_id: remedyId },
        type: Sequelize.QueryTypes.SELECT
      }
    );
    
    // Ensure remedies is an array
    const remediesArray = Array.isArray(remedies) ? remedies : [];
    
    if (remediesArray.length > 0) {
      const remedy = remediesArray[0];
      
      if (remedy.file_path && fs.existsSync(remedy.file_path)) {
        res.download(remedy.file_path, remedy.file_name || 'remedy.pdf', (err) => {
          if (err) {
            console.error('❌ Error downloading file:', err);
            if (!res.headersSent) {
              res.status(500).json({
                status: 'error',
                message: 'Failed to download file'
              });
            }
          }
        });
      } else {
        res.status(404).json({
          status: 'error',
          message: 'File not found'
        });
      }
    } else {
      res.status(404).json({
        status: 'error',
        message: 'Remedy not found'
      });
    }
  } catch (error) {
    console.error('❌ Error downloading remedy file:', error);
    console.error('Error details:', {
      message: error.message,
      name: error.name,
      code: error.code
    });
    res.status(500).json({
      status: 'error',
      message: 'Failed to download remedy file',
      error: error.message,
      errorType: error.name || 'Unknown'
    });
  } finally {
    if (sequelize) {
      try {
        await sequelize.close();
      } catch (closeError) {
        console.warn('⚠️ Error closing database connection:', closeError.message);
      }
    }
  }
});

module.exports = router;


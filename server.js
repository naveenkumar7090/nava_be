const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const axios = require('axios');
const path = require('path');
require('dotenv').config();

const { initializeDatabase, isDbConnected } = require('./config/database');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const bookingRoutes = require('./routes/bookings');
const remedyRoutes = require('./routes/remedies');
const { getTickets, fetchAppointments, exchangeCodeForTokens } = require('./zohoserver');
const { authenticate } = require('./middleware/auth');
const zohoBookingsService = require('./services/zohoBookingsService');
const cookieParser = require('cookie-parser');

const app = express();
const PORT = process.env.PORT || 8080;
app.use(cookieParser());

// Security middleware
app.use(helmet());

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use(limiter);

// CORS configuration
const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:3001', 
  'https://nava-tech-admin.s3-website.ap-south-1.amazonaws.com',
  'http://nava-tech-admin.s3-website.ap-south-1.amazonaws.com',
  process.env.FRONTEND_URL
].filter(Boolean);

app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      console.log('CORS blocked origin:', origin);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'auth-token']
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Logging middleware
app.use(morgan('combined'));

// Static file serving for uploaded files
// Serve at /api/uploads to match axios baseURL
app.use('/api/uploads', express.static(path.join(__dirname, 'uploads')));
// Also serve at /uploads for direct access
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/remedies', remedyRoutes);
// Note: /api/bookings GET route is handled by Zoho API (see below)
// Only /api/bookings/details and /api/bookings/:id are handled by bookingRoutes
// Register bookingRoutes AFTER Zoho routes to avoid conflicts

// Token storage (in production, use database or secure storage)
let tokenStorage = {
  accessToken: null,
  refreshToken: null,
  expiresAt: null,
  tokenType: 'Bearer'
};

// Helper functions for token management
function storeTokens(accessToken, refreshToken, expiresIn = 3600) {
  const expiresAt = new Date(Date.now() + (expiresIn * 1000));
  tokenStorage = {
    accessToken,
    refreshToken,
    expiresAt,
    tokenType: 'Bearer'
  };
  console.log('🔐 Tokens stored:', {
    accessToken: accessToken?.substring(0, 20) + '...',
    refreshToken: refreshToken?.substring(0, 20) + '...',
    expiresAt: expiresAt.toISOString()
  });
}

function getStoredTokens() {
  return tokenStorage;
}

function clearTokens() {
  tokenStorage = {
    accessToken: null,
    refreshToken: null,
    expiresAt: null,
    tokenType: 'Bearer'
  };
  console.log('🗑️ Tokens cleared');
}

/**
 * Create re-authentication callback that returns redirect response
 * @param {Object} res - Express response object
 * @returns {Function} Callback function for re-authentication
 */
function createReauthCallback(res) {
  return async () => {
    console.log('🔄 Triggering automatic re-authentication...');
    
    // Clear existing tokens
    clearTokens();
    res.clearCookie('zoho_token');
    
    // Generate OAuth URL
    const authUrl = `${ZOHO_AUTH_URL}?scope=${encodeURIComponent(
      "zohobookings.data.READ,zohobookings.data.CREATE"
    )}&client_id=${clientId}&response_type=code&access_type=offline&redirect_uri=${redirectUri}`;
    
    console.log('🔗 Redirecting to OAuth URL:', authUrl);
    
    // Send redirect response
    res.status(302).json({
      status: 'redirect',
      message: 'Authentication required. Redirecting to OAuth...',
      redirect: true,
      authUrl: authUrl,
      action: 'REDIRECT_TO_AUTH'
    });
  };
}

const clientId = '1000.LPB9WKRLI7YXLWFBJTYBP31V8UL9BF';
const clientSecret = '1e2325d9be8e3c644b5f5e1f69f6cb931a244eb92e';
const redirectUri = "http://localhost:5000/oauth/callback"; // ✅ updated
const ZOHO_AUTH_URL = "https://accounts.zoho.in/oauth/v2/auth";
const ZOHO_TOKEN_URL = "https://accounts.zoho.in/oauth/v2/token";
/**
 * Step 1: Redirect user to Zoho authorization page
 */
app.get("/auth", (req, res) => {
  const scope = "zohobookings.data.READ,zohobookings.data.CREATE";
  const authUrl = `${ZOHO_AUTH_URL}?scope=${encodeURIComponent(
    scope
  )}&client_id=${clientId}&response_type=code&access_type=offline&redirect_uri=${redirectUri}`;
  res.redirect(authUrl);
});

/**
 * Step 2: Zoho redirects back here with "code"
 */
app.get("/oauth/callback", async (req, res) => {
  const { code, error } = req.query;

  if (error) return res.status(400).send(`OAuth failed: ${error}`);
  if (!code) return res.status(400).send("No authorization code received");

  try {
    const response = await axios.post(
      ZOHO_TOKEN_URL,
      null,
      {
        params: {
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
        },
      }
    );
console.log('🔑 OAuth Response:', {
      access_token: response.data.access_token?.substring(0, 20) + '...',
      refresh_token: response.data.refresh_token?.substring(0, 20) + '...',
      expires_in: response.data.expires_in,
      token_type: response.data.token_type
    });
    
    const accessToken = response.data.access_token;
    const refreshToken = response.data.refresh_token;
    const expiresIn = response.data.expires_in || 3600;
    
    // Store tokens using new storage system
    storeTokens(accessToken, refreshToken, expiresIn);

    // Save access token in httpOnly cookie
    res.cookie("zoho_token", accessToken, {
      httpOnly: false, // Set to false for testing (can access via JS)
      secure: false, // set to true in production (HTTPS)
      sameSite: 'lax', // Allow cross-site requests
      maxAge: 3600 * 1000, // 1 hour
      path: '/' // Ensure cookie is available for all paths
    });
    
    console.log('🍪 Setting cookie:', accessToken.substring(0, 20) + '...');

    res.send(`✅ Access token saved in cookie! You can now call /bookings ${accessToken}`);
  } catch (err) {
    console.error("Error fetching tokens:", err.response?.data || err.message);
    res.status(500).send("Failed to get tokens");
  }
});

/**
 * Middleware: Ensure valid Zoho access token
 */
async function ensureZohoAuth(req, res, next) {
  let token = req.cookies.zoho_token;
  const storedTokens = getStoredTokens();
  
  console.log('🔍 Token Check:', {
    cookieToken: token ? token.substring(0, 20) + '...' : 'None',
    storedAccessToken: storedTokens.accessToken ? storedTokens.accessToken.substring(0, 20) + '...' : 'None',
    storedRefreshToken: storedTokens.refreshToken ? storedTokens.refreshToken.substring(0, 20) + '...' : 'None',
    tokenExpiry: storedTokens.expiresAt
  });
  
  // Fallback to stored token if cookie fails
  if (!token && storedTokens.accessToken) {
    token = storedTokens.accessToken;
    console.log('🔑 Using stored access token');
  }
  
  // Check for Zoho token in Authorization header (in case sent manually)
  if (!token && req.headers.authorization) {
    const authHeader = req.headers.authorization;
    console.log('🔑 Auth Header:', authHeader);
    // Check if it's a Zoho token (not JWT)
    if (authHeader.startsWith('Zoho-oauthtoken ')) {
      token = authHeader.split(" ")[1];
      console.log('🔑 Using Zoho token from header:', token.substring(0, 10) + '...');
    } else if (authHeader.startsWith('Bearer ')) {
      // This is likely a JWT token, not a Zoho token
      return res.status(401).json({ 
        error: "Invalid token type. This endpoint requires Zoho OAuth token, not JWT. Please authenticate via /auth first.",
        hint: "Visit http://localhost:5000/auth to complete Zoho OAuth flow"
      });
    }
  }
  
  if (!token) {
    return res.status(401).json({ 
      error: "No Zoho access token found. Please complete Zoho OAuth authentication first.",
      authUrl: "http://localhost:5000/auth",
      hint: "This endpoint requires Zoho Bookings API access, not regular user authentication",
      debug: {
        cookiePresent: !!req.cookies.zoho_token,
        memoryTokenPresent: !!latestZohoToken,
        allCookies: Object.keys(req.cookies || {}),
        hasAuthHeader: !!req.headers.authorization
      }
    });
  }

  try {
    // Test token with lightweight Zoho API call
    await axios.get(
      "https://www.zohoapis.in/bookings/v1/json/workspaces",
      { headers: { Authorization: `Zoho-oauthtoken ${token}` } }
    );
    console.log('🔑 Token validated successfully:', token.substring(0, 10) + '...');
    req.zohoAccessToken = token;
    next();
  } catch (error) {
    console.log("🔄 Access token expired, attempting refresh...");
    console.log('Error details:', error.response?.data || error.message);

    const storedTokens = getStoredTokens();
    if (!storedTokens.refreshToken) {
      console.log('❌ No refresh token available in storage');
      return res.status(401).json({ 
        error: "No refresh token available. Please re-authenticate", 
        authUrl: "http://localhost:5000/auth",
        debug: {
          hasStoredRefreshToken: !!storedTokens.refreshToken,
          tokenExpiry: storedTokens.expiresAt,
          suggestion: "Complete OAuth flow by visiting /auth endpoint"
        }
      });
    }

    try {
      console.log('🔄 Attempting token refresh with stored refresh token');
      const response = await axios.post(
        ZOHO_TOKEN_URL,
        null,
        {
          params: {
            refresh_token: storedTokens.refreshToken,
            client_id: clientId,
            client_secret: clientSecret,
            grant_type: "refresh_token",
          },
        }
      );

      const newAccessToken = response.data.access_token;
      const newRefreshToken = response.data.refresh_token || storedTokens.refreshToken;
      const expiresIn = response.data.expires_in || 3600;

      // Update stored tokens
      storeTokens(newAccessToken, newRefreshToken, expiresIn);

      // Update cookie with new token
      res.cookie("zoho_token", newAccessToken, {
        httpOnly: false,
        secure: false,
        maxAge: expiresIn * 1000,
      });

      req.zohoAccessToken = newAccessToken;
      console.log("✅ Access token refreshed successfully");
      next();
    } catch (refreshError) {
      console.error(
        "Failed to refresh token:",
        refreshError.response?.data || refreshError.message
      );
      return res.status(401).json({ error: "Failed to refresh token" });
    }
  }
}

// ===== ZOHO BOOKINGS API ENDPOINTS =====
// These routes must be registered BEFORE bookingRoutes to take precedence

/**
 * Fetch all bookings with pagination - with automatic token refresh
 * This route handles GET /api/bookings and returns data from Zoho API
 */
app.get("/api/bookings", async (req, res) => {
  try {
    // Optional: Validate JWT Bearer token if provided (for user authentication)
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const jwtToken = authHeader.replace('Bearer ', '');
      try {
        const jwt = require('jsonwebtoken');
        const decoded = jwt.verify(jwtToken, process.env.JWT_SECRET);
        // User is authenticated, continue with request
        console.log('✅ JWT authentication successful for user:', decoded.id);
      } catch (jwtError) {
        // JWT validation failed, but we'll still try to proceed with Zoho tokens
        console.log('⚠️ JWT validation failed, proceeding without user authentication');
      }
    }
    
    const { page = 1, per_page = 50, ...filters } = req.query;
    const options = { page: parseInt(page), per_page: parseInt(per_page), ...filters };
    
    // Get stored tokens
    const storedTokens = getStoredTokens();
    let accessToken = req.cookies.zoho_token || storedTokens.accessToken;
    const refreshToken = storedTokens.refreshToken;
    
    console.log('🔍 Fetching bookings with options:', options);
    console.log('🔑 Using access token:', accessToken ? accessToken.substring(0, 20) + '...' : 'None');
    
    // Check if we have an access token
    if (!accessToken) {
      return res.status(401).json({
        status: 'error',
        message: 'No Zoho access token found. Please complete Zoho OAuth authentication first.',
        authUrl: 'http://localhost:5000/auth',
        hint: 'Visit the auth URL to complete Zoho OAuth flow'
      });
    }
    
    // Token refresh callback
    const onTokenRefresh = async (newAccessToken, newRefreshToken, expiresIn) => {
      console.log('🔄 Updating tokens after refresh...');
      storeTokens(newAccessToken, newRefreshToken, expiresIn);
      
      // Update cookie with new token
      res.cookie("zoho_token", newAccessToken, {
        httpOnly: false,
        secure: false,
        sameSite: 'lax',
        maxAge: expiresIn * 1000,
        path: '/'
      });
    };
    
    // Create re-authentication callback
    const onReauthRequired = createReauthCallback(res);
    
    const result = await zohoBookingsService.fetchBookings(
      accessToken, 
      options, 
      refreshToken, 
      onTokenRefresh,
      onReauthRequired
    );
    
    console.log('🔑 Response: data fetched successfully');
    res.json({
      status: 'success',
      message: 'Bookings fetched successfully',
      ...result
    });
  } catch (error) {
    console.error('Error fetching bookings:', error);
    
    // If re-authentication was triggered, the response has already been sent
    if (error.message === 'REAUTH_TRIGGERED') {
      console.log('✅ Re-authentication response sent to client');
      return; // Don't send another response
    }
    
    // If authentication failed completely, suggest re-authentication
    if (error.message.includes('Authentication failed')) {
      return res.status(401).json({
        status: 'error',
        message: 'Authentication failed. Please re-authenticate.',
        authUrl: 'http://localhost:5000/auth',
        hint: 'Your refresh token may have expired. Please complete the OAuth flow again.'
      });
    }
    
    res.status(error.status || 500).json({
      status: 'error',
      message: error.message,
      ...(error.isZohoError && { zohoError: error.zohoError })
    });
  }
});

/**
 * Fetch a specific booking by ID
 */
app.get("/api/bookings/:id", ensureZohoAuth, async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`🔍 Fetching booking with ID: ${id}`);
    
    const result = await zohoBookingsService.fetchBookingById(req.zohoAccessToken, id);
    
    res.json({
      status: 'success',
      message: 'Booking fetched successfully',
      ...result
    });
  } catch (error) {
    console.error(`Error fetching booking ${req.params.id}:`, error);
    res.status(error.status || 500).json({
      status: 'error',
      message: error.message,
      ...(error.isZohoError && { zohoError: error.zohoError })
    });
  }
});

/**
 * Create a new booking
 */
app.post("/api/bookings", ensureZohoAuth, async (req, res) => {
  try {
    const bookingData = req.body;
    
    // Validate booking data
    const validation = zohoBookingsService.validateBookingData(bookingData);
    if (!validation.isValid) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid booking data',
        errors: validation.errors
      });
    }
    
    console.log('📝 Creating new booking:', bookingData);
    const result = await zohoBookingsService.createBooking(req.zohoAccessToken, bookingData);
    
    res.status(201).json({
      status: 'success',
      ...result
    });
  } catch (error) {
    console.error('Error creating booking:', error);
    res.status(error.status || 500).json({
      status: 'error',
      message: error.message,
      ...(error.isZohoError && { zohoError: error.zohoError })
    });
  }
});

/**
 * Update an existing booking
 */
app.put("/api/bookings/:id", ensureZohoAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;
    
    console.log(`📝 Updating booking ${id}:`, updateData);
    const result = await zohoBookingsService.updateBooking(req.zohoAccessToken, id, updateData);
    
    res.json({
      status: 'success',
      ...result
    });
  } catch (error) {
    console.error(`Error updating booking ${req.params.id}:`, error);
    res.status(error.status || 500).json({
      status: 'error',
      message: error.message,
      ...(error.isZohoError && { zohoError: error.zohoError })
    });
  }
});

/**
 * Cancel/Delete a booking
 */
app.delete("/api/bookings/:id", ensureZohoAuth, async (req, res) => {
  try {
    const { id } = req.params;
    
    console.log(`🗑️ Cancelling booking ${id}`);
    const result = await zohoBookingsService.cancelBooking(req.zohoAccessToken, id);
    
    res.json({
      status: 'success',
      ...result
    });
  } catch (error) {
    console.error(`Error cancelling booking ${req.params.id}:`, error);
    res.status(error.status || 500).json({
      status: 'error',
      message: error.message,
      ...(error.isZohoError && { zohoError: error.zohoError })
    });
  }
});

/**     
 * Fetch bookings by staff ID - with automatic token refresh
 */
app.post("/api/bookings/by-staff", async (req, res) => {
  try {
    const { staff_id } = req.body;
    
    if (!staff_id) {
      return res.status(400).json({
        status: 'error',
        message: 'staff_id is required in request body'
      });
    }
    
    // Get stored tokens
    const storedTokens = getStoredTokens();
    let accessToken = req.cookies.zoho_token || storedTokens.accessToken;
    const refreshToken = storedTokens.refreshToken;
    
    console.log(`🔍 Fetching bookings for staff ID: ${staff_id}`);
    
    // Check if we have an access token
    if (!accessToken) {
      return res.status(401).json({
        status: 'error',
        message: 'No Zoho access token found. Please complete Zoho OAuth authentication first.',
        authUrl: 'http://localhost:5000/auth',
        hint: 'Visit the auth URL to complete Zoho OAuth flow'
      });
    }
    
    // Token refresh callback
    const onTokenRefresh = async (newAccessToken, newRefreshToken, expiresIn) => {
      console.log('🔄 Updating tokens after refresh...');
      storeTokens(newAccessToken, newRefreshToken, expiresIn);
      
      // Update cookie with new token
      res.cookie("zoho_token", newAccessToken, {
        httpOnly: false,
        secure: false,
        sameSite: 'lax',
        maxAge: expiresIn * 1000,
        path: '/'
      });
    };
    
    // Create re-authentication callback
    const onReauthRequired = createReauthCallback(res);
    
    // Fetch all bookings and filter by staff_id
    // Note: Zoho Bookings API doesn't have direct staff filtering, so we fetch all and filter
    const options = {
      page: 1,
      per_page: 200, // Get more records to ensure we capture all bookings for the staff
      staff_id: staff_id // Try passing staff_id as parameter (may or may not be supported)
    };
    
    const result = await zohoBookingsService.fetchBookings(
      accessToken, 
      options, 
      refreshToken, 
      onTokenRefresh,
      onReauthRequired
    );
    
    if (result && result.response && result.response.returnvalue && result.response.returnvalue.response) {
      const allBookings = result.response.returnvalue.response;
      
      // Filter bookings by staff_id
      const staffBookings = allBookings.filter(booking => 
        booking.staff_id === staff_id || booking.staff_id === String(staff_id)
      );
      
      console.log(`📊 Found ${staffBookings.length} bookings for staff ID: ${staff_id}`);
      
      // Return filtered results in the same format as original API
      const filteredResult = {
        ...result,
        response: {
          ...result.response,
          returnvalue: {
            ...result.response.returnvalue,
            response: staffBookings
          }
        }
      };
      
      res.json({
        status: 'success',
        message: `Bookings for staff ${staff_id} fetched successfully`,
        ...filteredResult
      });
    } else {
      res.json({
        status: 'success',
        message: 'No bookings found',
        response: {
          returnvalue: {
            response: []
          }
        }
      });
    }
  } catch (error) {
    console.error(`Error fetching bookings for staff ${req.body.staff_id}:`, error);
    
    // If re-authentication was triggered, the response has already been sent
    if (error.message === 'REAUTH_TRIGGERED') {
      console.log('✅ Re-authentication response sent to client');
      return; // Don't send another response
    }
    
    // If authentication failed completely, suggest re-authentication
    if (error.message.includes('Authentication failed')) {
      return res.status(401).json({
        status: 'error',
        message: 'Authentication failed. Please re-authenticate.',
        authUrl: 'http://localhost:5000/auth',
        hint: 'Your refresh token may have expired. Please complete the OAuth flow again.'
      });
    }
    
    res.status(error.status || 500).json({
      status: 'error',
      message: error.message,
      ...(error.isZohoError && { zohoError: error.zohoError })
    });
  }
});

/**
 * Fetch available time slots for booking
 */
app.get("/api/bookings/slots/available", ensureZohoAuth, async (req, res) => {
  try {
    const options = req.query;
    
    console.log('🕐 Fetching available slots:', options);
    const result = await zohoBookingsService.fetchAvailableSlots(req.zohoAccessToken, options);
    
    res.json({
      status: 'success',
      message: 'Available slots fetched successfully',
      ...result
    });
  } catch (error) {
    console.error('Error fetching available slots:', error);
    res.status(error.status || 500).json({
      status: 'error',
      message: error.message,
      ...(error.isZohoError && { zohoError: error.zohoError })
    });
  }
});

/**
 * Fetch services/resources
 */
app.get("/api/bookings/services", ensureZohoAuth, async (req, res) => {
  try {
    console.log('🛠️ Fetching services');
    const result = await zohoBookingsService.fetchServices(req.zohoAccessToken);
    
    res.json({
      status: 'success',
      message: 'Services fetched successfully',
      ...result
    });
  } catch (error) {
    console.error('Error fetching services:', error);
    res.status(error.status || 500).json({
      status: 'error',
      message: error.message,
      ...(error.isZohoError && { zohoError: error.zohoError })
    });
  }
});

/**
 * Fetch staff/consultants
 */
app.get("/api/staff", ensureZohoAuth, async (req, res) => {
  try {
    console.log('👥 Fetching staff/consultants');
    const result = await zohoBookingsService.fetchStaff(req.zohoAccessToken);
    
    res.json({
      status: 'success',
      message: 'Staff fetched successfully',
      ...result
    });
  } catch (error) {
    console.error('Error fetching staff:', error);
    res.status(error.status || 500).json({
      status: 'error',
      message: error.message,
      ...(error.isZohoError && { zohoError: error.zohoError })
    });
  }
});

/**
 * Fetch workspaces (for validation and debugging)
 */
app.get("/api/bookings/workspaces", ensureZohoAuth, async (req, res) => {
  try {
    console.log('🏢 Fetching workspaces');
    const result = await zohoBookingsService.fetchWorkspaces(req.zohoAccessToken);
    
    res.json({
      status: 'success',
      message: 'Workspaces fetched successfully',
      ...result
    });
  } catch (error) {
    console.error('Error fetching workspaces:', error);
    res.status(error.status || 500).json({
      status: 'error',
      message: error.message,
      ...(error.isZohoError && { zohoError: error.zohoError })
    });
  }
});

// Register bookingRoutes AFTER all Zoho routes
// This ensures /api/bookings/details works correctly
// Note: GET /api/bookings is handled by Zoho API above (line 337)
app.use('/api/bookings', bookingRoutes);

app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Smart Vastu & Astro Admin API is running',
    timestamp: new Date().toISOString(),
    database: {
      connected: isDbConnected(),
      status: isDbConnected() ? 'Connected' : 'Disconnected (Demo Mode)'
    },
    demo: !isDbConnected() ? {
      enabled: true,
      credentials: {
        email: 'admin@smartvastuastro.com',
        password: 'admin123'
      }
    } : undefined
  });
});

// Debug endpoint to show authentication status
app.get('/api/auth-status', (req, res) => {
  const jwtToken = req.headers.authorization?.replace('Bearer ', '');
  const zohoToken = req.cookies.zoho_token;
  
  res.json({
    status: 'success',
    authentication: {
      jwtToken: jwtToken ? 'Present (for app authentication)' : 'Not found',
      zohoToken: zohoToken ? 'Present (for Zoho API)' : 'Not found',
      message: zohoToken ? 
        'Zoho authentication is ready. You can access all booking endpoints' : 
        'Zoho authentication required. Visit /auth to authenticate with Zoho',
      authUrl: 'http://localhost:5000/auth'
    },
    endpoints: {
      '/api/bookings': 'GET - Fetch all bookings (Zoho OAuth required)',
      '/api/bookings/:id': 'GET - Fetch specific booking (Zoho OAuth required)',
      '/api/bookings': 'POST - Create new booking (Zoho OAuth required)',
      '/api/bookings/:id': 'PUT - Update booking (Zoho OAuth required)',
      '/api/bookings/:id': 'DELETE - Cancel booking (Zoho OAuth required)',
      '/api/bookings/slots/available': 'GET - Fetch available slots (Zoho OAuth required)',
      '/api/bookings/services': 'GET - Fetch services (Zoho OAuth required)',
      '/api/bookings/workspaces': 'GET - Fetch workspaces (Zoho OAuth required)',
      '/api/users': 'Requires JWT token (regular app login)',
      '/api/auth-status': 'No authentication required'
    }
  });
});

// Endpoint to get the latest Zoho token (for testing)
app.get('/api/get-zoho-token', (req, res) => {
  const zohoToken = req.cookies.zoho_token;
  const storedTokens = getStoredTokens();
  
  res.json({
    status: 'success',
    tokens: {
      cookieToken: zohoToken ? zohoToken.substring(0, 20) + '...' : 'No cookie token',
      storedAccessToken: storedTokens.accessToken ? storedTokens.accessToken.substring(0, 20) + '...' : 'No stored token',
      hasRefreshToken: !!storedTokens.refreshToken,
      expiresAt: storedTokens.expiresAt,
      fullAccessToken: storedTokens.accessToken // Only for testing - remove in production
    },
    instructions: {
      withToken: storedTokens.accessToken ? 
        `curl "http://localhost:5000/api/bookings" -H "Authorization: Zoho-oauthtoken ${storedTokens.accessToken}"` :
        'Complete OAuth at /auth first',
      note: 'Use this token in your Authorization header as: Zoho-oauthtoken TOKEN',
      authUrl: 'http://localhost:5000/auth'
    }
  });
});

// Endpoint to clear tokens (for testing)
app.post('/api/clear-tokens', (req, res) => {
  clearTokens();
  res.clearCookie('zoho_token');
  
  res.json({
    status: 'success',
    message: 'All tokens cleared successfully',
    note: 'You will need to re-authenticate via /auth'
  });
});

// Test endpoint for token refresh functionality
app.get('/api/test-token-refresh', async (req, res) => {
  try {
    const storedTokens = getStoredTokens();
    
    if (!storedTokens.accessToken) {
      return res.status(401).json({
        status: 'error',
        message: 'No access token found. Please authenticate first.',
        authUrl: 'http://localhost:5000/auth'
      });
    }
    
    // Try to make a simple API call to test token
    const testResult = await zohoBookingsService.fetchWorkspaces(storedTokens.accessToken);
    
    res.json({
      status: 'success',
      message: 'Token is valid and working',
      tokenInfo: {
        hasAccessToken: !!storedTokens.accessToken,
        hasRefreshToken: !!storedTokens.refreshToken,
        expiresAt: storedTokens.expiresAt
      },
      testResult: testResult
    });
  } catch (error) {
    console.error('Token test failed:', error);
    res.status(500).json({
      status: 'error',
      message: 'Token test failed',
      error: error.message
    });
  }
});

// Test endpoint to simulate expired refresh token scenario
app.post('/api/test-auto-reauth', async (req, res) => {
  try {
    console.log('🧪 Testing automatic re-authentication flow...');
    
    // Simulate expired tokens by clearing them
    clearTokens();
    res.clearCookie('zoho_token');
    
    // Now try to fetch bookings - this should trigger automatic re-authentication
    const { page = 1, per_page = 10 } = req.query;
    const options = { page: parseInt(page), per_page: parseInt(per_page) };
    
    // Get stored tokens (should be empty now)
    const storedTokens = getStoredTokens();
    let accessToken = req.cookies.zoho_token || storedTokens.accessToken;
    const refreshToken = storedTokens.refreshToken;
    
    if (!accessToken) {
      // This will trigger the automatic re-authentication flow
      const onReauthRequired = createReauthCallback(res);
      await onReauthRequired();
      return; // Response already sent by callback
    }
    
    res.json({
      status: 'success',
      message: 'This should not be reached in the test scenario'
    });
  } catch (error) {
    console.error('Auto re-auth test failed:', error);
    
    if (error.message === 'REAUTH_TRIGGERED') {
      console.log('✅ Auto re-authentication test successful');
      return; // Response already sent
    }
    
    res.status(500).json({
      status: 'error',
      message: 'Auto re-auth test failed',
      error: error.message
    });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    status: 'error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    status: 'error',
    message: 'Route not found'
  });
});

// Database connection and server start
const startServer = async () => {
  try {
    // Try to initialize database connection
    const dbConnected = await initializeDatabase();
    
    if (dbConnected) {
      console.log('✅ Server starting with database connection');
    } else {
      console.log('⚠️ Server starting WITHOUT database connection (Demo Mode)');
      console.log('📝 Demo credentials: admin@smartvastuastro.com / admin123');
    }
    
    app.listen(PORT, () => {
      console.log(`🚀 Server is running on port ${PORT}`);
      console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`🗄️ Database: ${isDbConnected() ? 'Connected' : 'Disconnected (Demo Mode)'}`);
      
      if (!isDbConnected()) {
        console.log('');
        console.log('🔑 DEMO MODE ACTIVE');
        console.log('📧 Email: admin@smartvastuastro.com');
        console.log('🔒 Password: admin123');
        console.log('');
      }
    });
  } catch (error) {
    console.error('❌ Unable to start server:', error);
    // Don't exit - try to start without database
    console.log('⚠️ Starting server without database...');
    
    app.listen(PORT, () => {
      console.log(`🚀 Server is running on port ${PORT} (Emergency Mode)`);
      console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log('🗄️ Database: Disconnected');
      console.log('');
      console.log('🔑 DEMO MODE ACTIVE');
      console.log('📧 Email: admin@smartvastuastro.com');
      console.log('🔒 Password: admin123');
    });
  }
};

startServer();

module.exports = app;

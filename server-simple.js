const express = require('express');
const cors = require('cors');
const axios = require('axios');
const cookieParser = require('cookie-parser');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware  
app.use(cookieParser());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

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

const clientId = '1000.LPB9WKRLI7YXLWFBJTYBP31V8UL9BF';
const clientSecret = '1e2325d9be8e3c644b5f5e1f69f6cb931a244eb92e';
const redirectUri = "http://localhost:5000/oauth/callback";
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
      maxAge: expiresIn * 1000,
      path: '/' // Ensure cookie is available for all paths
    });
    
    console.log('🍪 Setting cookie:', accessToken.substring(0, 20) + '...');

    res.send(`✅ Access token saved! You can now call /api/bookings. Token: ${accessToken}`);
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
        storedTokenPresent: !!storedTokens.accessToken,
        hasRefreshToken: !!storedTokens.refreshToken,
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

// Import Zoho Bookings Service
const zohoBookingsService = require('./services/zohoBookingsService');

// ===== ZOHO BOOKINGS API ENDPOINTS =====

/**
 * Fetch all bookings with pagination
 */
app.get("/api/bookings", ensureZohoAuth, async (req, res) => {
  try {
    const { page = 1, per_page = 50, ...filters } = req.query;
    const options = { page: parseInt(page), per_page: parseInt(per_page), ...filters };
    
    console.log('🔍 Fetching bookings with options:', options);
    const result = await zohoBookingsService.fetchBookings(req.zohoAccessToken, options);
    
    res.json({
      status: 'success',
      message: 'Bookings fetched successfully',
      ...result
    });
  } catch (error) {
    console.error('Error fetching bookings:', error);
    res.status(error.status || 500).json({
      status: 'error',
      message: error.message,
      ...(error.isZohoError && { zohoError: error.zohoError })
    });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Zoho Bookings API Server is running',
    timestamp: new Date().toISOString()
  });
});

// Debug endpoint to show authentication status
app.get('/api/auth-status', (req, res) => {
  const jwtToken = req.headers.authorization?.replace('Bearer ', '');
  const zohoToken = req.cookies.zoho_token;
  const storedTokens = getStoredTokens();
  
  res.json({
    status: 'success',
    authentication: {
      jwtToken: jwtToken ? 'Present (for app authentication)' : 'Not found',
      zohoToken: zohoToken ? 'Present (for Zoho API)' : 'Not found',
      storedTokens: {
        accessToken: storedTokens.accessToken ? 'Present' : 'Not found',
        refreshToken: storedTokens.refreshToken ? 'Present' : 'Not found',
        expiresAt: storedTokens.expiresAt
      },
      message: storedTokens.accessToken ? 
        'Zoho authentication is ready. You can access all booking endpoints' : 
        'Zoho authentication required. Visit /auth to authenticate with Zoho',
      authUrl: 'http://localhost:5000/auth'
    },
    endpoints: {
      '/api/bookings': 'GET - Fetch all bookings (Zoho OAuth required)',
      '/auth': 'GET - Start Zoho OAuth flow',
      '/api/auth-status': 'GET - Check authentication status'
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

// Start server without database dependency
app.listen(PORT, () => {
  console.log(`🚀 Zoho Bookings API Server is running on port ${PORT}`);
  console.log(`🔗 Visit http://localhost:${PORT}/auth to start OAuth flow`);
  console.log(`📊 Check status at http://localhost:${PORT}/api/auth-status`);
});

module.exports = app;

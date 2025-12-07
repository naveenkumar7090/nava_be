# Backend Deployment Guide

## 📦 **Manual Deployment Process**

### **Files Updated:**
- ✅ `server.js` - Updated CORS configuration to allow your frontend domain
- ✅ `server.js` - Fixed rate limiter configuration for Elastic Beanstalk
- ✅ `server.js` - Fixed `latestZohoToken` reference error

### **Fixes Applied:**

**1. CORS Configuration:**
```javascript
const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:3001', 
  'https://nava-tech-admin.s3-website.ap-south-1.amazonaws.com',
  'http://nava-tech-admin.s3-website.ap-south-1.amazonaws.com',
  process.env.FRONTEND_URL
].filter(Boolean);
```

**2. Elastic Beanstalk Proxy Configuration:**
```javascript
// Trust proxy for Elastic Beanstalk load balancer
app.set('trust proxy', 1);

// Rate limiting with proper proxy configuration
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  trustProxy: true, // Trust the proxy
  standardHeaders: true,
  legacyHeaders: false,
});
```

**3. Fixed Variable Reference:**
```javascript
// Fixed: latestZohoToken -> tokenStorage.accessToken
memoryTokenPresent: !!tokenStorage.accessToken,
```

## 🚀 **Deployment Steps:**

### **1. Create Deployment Zip:**
```bash
# Navigate to deployment folder
cd backend/deployment

# Create zip file (exclude node_modules if present)
zip -r vasa-backend-deployment.zip . -x "node_modules/*" "*.log" ".env"
```

### **2. Deploy to Elastic Beanstalk:**
1. Go to AWS Elastic Beanstalk Console
2. Select your environment: `nava-backend-env`
3. Click "Upload and Deploy"
4. Upload `vasa-backend-deployment.zip`
5. Wait for deployment to complete

### **3. Verify Deployment:**
```bash
# Test backend health
curl http://nava-backend-env.eba-i6zfpx5s.ap-south-1.elasticbeanstalk.com/health

# Check CORS headers (should include your frontend domain)
curl -H "Origin: http://nava-tech-admin.s3-website.ap-south-1.amazonaws.com" \
     -H "Access-Control-Request-Method: GET" \
     -H "Access-Control-Request-Headers: Content-Type" \
     -X OPTIONS \
     http://nava-backend-env.eba-i6zfpx5s.ap-south-1.elasticbeanstalk.com/api/auth
```

## 🔧 **What This Fixes:**

- ✅ **CORS Errors**: Your frontend can now call your backend without CORS issues
- ✅ **Multiple Origins**: Supports both HTTP and HTTPS versions of your frontend
- ✅ **Development**: Still works with localhost for local development
- ✅ **Proper Headers**: Includes all necessary CORS headers and methods

## 📋 **Environment Variables (Optional):**

If you want to use environment variables instead of hardcoded URLs:

```bash
# In Elastic Beanstalk Configuration > Environment Properties
FRONTEND_URL=http://nava-tech-admin.s3-website.ap-south-1.amazonaws.com
```

## 🧪 **Testing After Deployment:**

1. **Frontend Test:**
   - Visit: http://nava-tech-admin.s3-website.ap-south-1.amazonaws.com/
   - Open browser console
   - Navigate through the app
   - Check for CORS errors (should be none)

2. **Backend Test:**
   - All API calls from frontend should work
   - No "Access-Control-Allow-Origin" errors
   - Proper authentication flow

## 📝 **Deployment Checklist:**

- [ ] Updated `server.js` with CORS configuration
- [ ] Created deployment zip file
- [ ] Uploaded to Elastic Beanstalk
- [ ] Verified deployment success
- [ ] Tested frontend-backend communication
- [ ] Checked browser console for errors

## 🚨 **Troubleshooting:**

### **Still Getting CORS Errors:**
1. Check exact frontend URL in browser
2. Verify it matches `allowedOrigins` array
3. Check Elastic Beanstalk logs for CORS messages
4. Ensure deployment was successful

### **Deployment Failed:**
1. Check zip file structure
2. Verify all required files are included
3. Check Elastic Beanstalk logs
4. Ensure Node.js version compatibility

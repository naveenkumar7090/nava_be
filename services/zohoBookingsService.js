const axios = require('axios');
const qs = require('qs');

class ZohoBookingsService {
    constructor() {
        this.baseURL = 'https://www.zohoapis.in/bookings/v1/json';
        this.defaultParams = {
            page: 1,
            per_page: 50
        };
        
        // Zoho OAuth configuration
        this.clientId = '1000.LPB9WKRLI7YXLWFBJTYBP31V8UL9BF';
        this.clientSecret = '1e2325d9be8e3c644b5f5e1f69f6cb931a244eb92e';
        this.tokenUrl = 'https://accounts.zoho.in/oauth/v2/token';
    }

    /**
     * Create axios instance with authentication headers
     * @param {string} accessToken - Zoho OAuth access token
     * @returns {Object} Axios instance with auth headers
     */
    createAuthenticatedClient(accessToken) {
        console.log('🔑 Creating authenticated client with access token:', accessToken);
        return axios.create({
            baseURL: this.baseURL,
            headers: {
                'Authorization': `Zoho-oauthtoken ${accessToken}`,
                'Content-Type': 'application/x-www-form-urlencoded'
            }
        });
    }

    /**
     * Refresh Zoho access token using refresh token
     * @param {string} refreshToken - Zoho OAuth refresh token
     * @returns {Promise<Object>} New token data
     */
    async refreshAccessToken(refreshToken) {
        try {
            console.log('🔄 Attempting to refresh Zoho access token...');
            
            const response = await axios.post(this.tokenUrl, null, {
                params: {
                    refresh_token: refreshToken,
                    client_id: this.clientId,
                    client_secret: this.clientSecret,
                    grant_type: 'refresh_token',
                },
            });

            console.log('✅ Token refreshed successfully');
            return {
                success: true,
                accessToken: response.data.access_token,
                refreshToken: response.data.refresh_token || refreshToken,
                expiresIn: response.data.expires_in || 3600
            };
        } catch (error) {
            console.error('❌ Failed to refresh token:', error.response?.data || error.message);
            throw new Error('Failed to refresh access token');
        }
    }

    /**
     * Execute API call with automatic token refresh on 401 errors
     * @param {Function} apiCall - Function that makes the API call
     * @param {string} accessToken - Current access token
     * @param {string} refreshToken - Refresh token for token renewal
     * @param {Function} onTokenRefresh - Callback to update tokens in storage
     * @param {Function} onReauthRequired - Callback to trigger re-authentication
     * @returns {Promise<Object>} API response
     */
    async executeWithTokenRefresh(apiCall, accessToken, refreshToken, onTokenRefresh, onReauthRequired) {
        try {
            // First attempt with current token
            return await apiCall(accessToken);
        } catch (error) {
            // Check if it's a 401 (Unauthorized) error
            if (error.response?.status === 401 && refreshToken) {
                console.log('🔄 Token expired, attempting refresh...');
                
                try {
                    // Refresh the token
                    const tokenData = await this.refreshAccessToken(refreshToken);
                    
                    // Update tokens in storage via callback
                    if (onTokenRefresh) {
                        await onTokenRefresh(tokenData.accessToken, tokenData.refreshToken, tokenData.expiresIn);
                    }
                    
                    // Retry the API call with new token
                    console.log('🔄 Retrying API call with refreshed token...');
                    return await apiCall(tokenData.accessToken);
                } catch (refreshError) {
                    console.error('❌ Token refresh failed:', refreshError.message);
                    
                    // Automatically trigger re-authentication if callback is provided
                    if (onReauthRequired) {
                        console.log('🔄 Triggering automatic re-authentication...');
                        await onReauthRequired();
                        throw new Error('REAUTH_TRIGGERED');
                    } else {
                        throw new Error('Authentication failed. Please re-authenticate via /auth');
                    }
                }
            }
            
            // If it's not a 401 error or no refresh token, throw the original error
            throw error;
        }
    }

    /**
     * Fetch all bookings with pagination
     * @param {string} accessToken - Zoho OAuth access token
     * @param {Object} options - Query options (page, per_page, etc.)
     * @param {string} refreshToken - Refresh token for automatic token refresh
     * @param {Function} onTokenRefresh - Callback to update tokens in storage
     * @param {Function} onReauthRequired - Callback to trigger re-authentication
     * @returns {Promise<Object>} Bookings data
     */
     async fetchBookings(accessToken, options = {}, refreshToken = null, onTokenRefresh = null, onReauthRequired = null) {
         const apiCall = async (token) => {
             const client = this.createAuthenticatedClient(token);
             
            // Default date range - can be overridden by options
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 31);
            const tomorrowFormatted = tomorrow.toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric'
            }).replace(/,/g, '') + ' 23:59:59';
            
            const defaultDateRange = {
                "from_time": "18-Oct-2024 00:00:00",
                "to_time": tomorrowFormatted,
                "need_customer_more_info":"true",
            };
             
             const params = {
                 ...this.defaultParams,
                 ...defaultDateRange,
                 ...options
             };

             // Format data as required by Zoho API
             const payload = qs.stringify({
                data: JSON.stringify(params)
             });
             
             console.log('🔑 Sending payload to Zoho API:', payload);
             
             // Use POST request with form-urlencoded data
             const response = await client.post('/fetchappointment', payload);
             
             console.log('🔑 Response received from Zoho API',response.data);

            return response.data;
         };

         try {
             // Use token refresh wrapper if refresh token is available
             if (refreshToken && onTokenRefresh) {
                 return await this.executeWithTokenRefresh(apiCall, accessToken, refreshToken, onTokenRefresh, onReauthRequired);
             } else {
                 // Fallback to direct call without token refresh
                 return await apiCall(accessToken);
             }
        } catch (error) {
            console.error('Error fetching bookings:', error.response?.data || error.message);
            throw this.handleZohoError(error);
        }
    }

    /**
     * Fetch a specific booking by ID
     * @param {string} accessToken - Zoho OAuth access token
     * @param {string} bookingId - Booking ID
     * @returns {Promise<Object>} Booking data
     */
    async fetchBookingById(accessToken, bookingId) {
        try {
            const client = this.createAuthenticatedClient(accessToken);
            const response = await client.get(`/bookings/${bookingId}`);

            return {
                success: true,
                data: response.data
            };
        } catch (error) {
            console.error(`Error fetching booking ${bookingId}:`, error.response?.data || error.message);
            throw this.handleZohoError(error);
        }
    }

    /**
     * Create a new booking
     * @param {string} accessToken - Zoho OAuth access token
     * @param {Object} bookingData - Booking details
     * @returns {Promise<Object>} Created booking data
     */
    async createBooking(accessToken, bookingData) {
        try {
            const client = this.createAuthenticatedClient(accessToken);
            const response = await client.post('/bookings', bookingData);

            return {
                success: true,
                data: response.data,
                message: 'Booking created successfully'
            };
        } catch (error) {
            console.error('Error creating booking:', error.response?.data || error.message);
            throw this.handleZohoError(error);
        }
    }

    /**
     * Update an existing booking
     * @param {string} accessToken - Zoho OAuth access token
     * @param {string} bookingId - Booking ID
     * @param {Object} updateData - Updated booking details
     * @returns {Promise<Object>} Updated booking data
     */
    async updateBooking(accessToken, bookingId, updateData) {
        try {
            const client = this.createAuthenticatedClient(accessToken);
            const response = await client.put(`/bookings/${bookingId}`, updateData);

            return {
                success: true,
                data: response.data,
                message: 'Booking updated successfully'
            };
        } catch (error) {
            console.error(`Error updating booking ${bookingId}:`, error.response?.data || error.message);
            throw this.handleZohoError(error);
        }
    }

    /**
     * Cancel/Delete a booking
     * @param {string} accessToken - Zoho OAuth access token
     * @param {string} bookingId - Booking ID
     * @returns {Promise<Object>} Cancellation result
     */
    async cancelBooking(accessToken, bookingId) {
        try {
            const client = this.createAuthenticatedClient(accessToken);
            const response = await client.delete(`/bookings/${bookingId}`);

            return {
                success: true,
                data: response.data,
                message: 'Booking cancelled successfully'
            };
        } catch (error) {
            console.error(`Error cancelling booking ${bookingId}:`, error.response?.data || error.message);
            throw this.handleZohoError(error);
        }
    }

    /**
     * Fetch available time slots for a service
     * @param {string} accessToken - Zoho OAuth access token
     * @param {Object} options - Service and date options
     * @returns {Promise<Object>} Available slots
     */
    async fetchAvailableSlots(accessToken, options = {}) {
        try {
            const client = this.createAuthenticatedClient(accessToken);
            const response = await client.get('/slots', { params: options });

            return {
                success: true,
                data: response.data
            };
        } catch (error) {
            console.error('Error fetching available slots:', error.response?.data || error.message);
            throw this.handleZohoError(error);
        }
    }

    /**
     * Fetch services/resources
     * @param {string} accessToken - Zoho OAuth access token
     * @returns {Promise<Object>} Services data
     */
    async fetchServices(accessToken) {
        try {
            const client = this.createAuthenticatedClient(accessToken);
            const response = await client.get('/services');

            return {
                success: true,
                data: response.data
            };
        } catch (error) {
            console.error('Error fetching services:', error.response?.data || error.message);
            throw this.handleZohoError(error);
        }
    }

     /**
      * Fetch workspaces (for token validation)
      * @param {string} accessToken - Zoho OAuth access token
      * @returns {Promise<Object>} Workspaces data
      */
     async fetchWorkspaces(accessToken) {
         try {
             const client = this.createAuthenticatedClient(accessToken);
             const response = await client.get('/workspaces');

             return {
                 success: true,
                 data: response.data
             };
         } catch (error) {
             console.error('Error fetching workspaces:', error.response?.data || error.message);
             throw this.handleZohoError(error);
         }
     }

     /**
      * Fetch staff/consultants
      * @param {string} accessToken - Zoho OAuth access token
      * @returns {Promise<Object>} Staff data
      */
     async fetchStaff(accessToken) {
         try {
             const client = this.createAuthenticatedClient(accessToken);
             const response = await client.get('/staffs');

             return {
                 success: true,
                 data: response.data
             };
         } catch (error) {
             console.error('Error fetching staff:', error.response?.data || error.message);
             throw this.handleZohoError(error);
         }
     }

    /**
     * Handle Zoho API errors and convert to standardized format
     * @param {Error} error - Axios error object
     * @returns {Error} Standardized error
     */
     handleZohoError(error) {
         if (error.response) {
             const status = error.response.status;
             const errorData = error.response.data;

             const errorMap = {
                 400: 'Bad Request - Invalid parameters',
                 401: 'Unauthorized - Invalid or expired access token',
                 403: 'Forbidden - Insufficient permissions',
                 404: 'Not Found - Resource not found',
                 429: 'Too Many Requests - Rate limit exceeded',
                 500: 'Internal Server Error - Zoho API error',
                 503: 'Service Unavailable - Zoho API temporarily unavailable'
             };

             const message = errorMap[status] || `Zoho API Error: ${status}`;

             const customError = new Error(message);
             customError.status = status;
             customError.zohoError = errorData;
             customError.isZohoError = true;

             return customError;
         } else if (error.request) {
             const customError = new Error('Network Error - Unable to connect to Zoho API');
             customError.status = 503;
             customError.isNetworkError = true;
             return customError;
         } else {
             const customError = new Error(`Request Error: ${error.message}`);
             customError.status = 500;
             return customError;
         }
     }

    /**
     * Validate booking data before creating/updating
     * @param {Object} bookingData - Booking data to validate
     * @returns {Object} Validation result
     */
    validateBookingData(bookingData) {
        const errors = [];

        if (!bookingData.service_id) {
            errors.push('Service ID is required');
        }

        if (!bookingData.customer_name) {
            errors.push('Customer name is required');
        }

        if (!bookingData.customer_email) {
            errors.push('Customer email is required');
        }

        if (!bookingData.booking_date) {
            errors.push('Booking date is required');
        }

        if (!bookingData.booking_time) {
            errors.push('Booking time is required');
        }

        return {
            isValid: errors.length === 0,
            errors
        };
    }
}

module.exports = new ZohoBookingsService();

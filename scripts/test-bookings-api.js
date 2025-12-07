const axios = require('axios');

const BASE_URL = 'http://localhost:5000';

async function testBookingsAPI() {
  try {
    console.log('🧪 Testing Bookings API...\n');
    
    // Test 1: Get all bookings
    console.log('1️⃣ Testing GET /api/bookings (all bookings)');
    try {
      const response = await axios.get(`${BASE_URL}/api/bookings`);
      console.log('✅ Success!');
      console.log(`   Status: ${response.status}`);
      console.log(`   Total bookings: ${response.data.data.total}`);
      console.log(`   Returned: ${response.data.data.bookings.length} bookings`);
      console.log(`   First booking ID: ${response.data.data.bookings[0]?.id || 'N/A'}`);
      console.log(`   First booking email: ${response.data.data.bookings[0]?.email || 'N/A'}\n`);
    } catch (error) {
      console.log('❌ Error:', error.response?.data || error.message);
      console.log('   Make sure the server is running on port 5000\n');
    }
    
    // Test 2: Get bookings with pagination
    console.log('2️⃣ Testing GET /api/bookings?page=1&limit=5 (pagination)');
    try {
      const response = await axios.get(`${BASE_URL}/api/bookings?page=1&limit=5`);
      console.log('✅ Success!');
      console.log(`   Returned: ${response.data.data.bookings.length} bookings`);
      console.log(`   Total pages: ${response.data.data.pagination.totalPages}\n`);
    } catch (error) {
      console.log('❌ Error:', error.response?.data?.message || error.message, '\n');
    }
    
    // Test 3: Get bookings with filter
    console.log('3️⃣ Testing GET /api/bookings?consultation_type=astro (filter)');
    try {
      const response = await axios.get(`${BASE_URL}/api/bookings?consultation_type=astro`);
      console.log('✅ Success!');
      console.log(`   Filtered bookings: ${response.data.data.bookings.length}\n`);
    } catch (error) {
      console.log('❌ Error:', error.response?.data?.message || error.message, '\n');
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

testBookingsAPI();


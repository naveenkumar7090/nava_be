const axios = require('axios');

const testBookingDetails = async () => {
  try {
    const bookingIds = [
      "#NA-00128",
      "#NA-00127",
      "#NA-00126",
      "#NA-00125",
      "#NA-00124",
      "#NA-00123",
      "#NA-00122",
      "#NA-00121",
      "#NA-00120",
      "#NA-00115",
      "#NA-00114",
      "#NA-00113",
      "#NA-00112",
      "#NA-00111",
      "#NA-00110",
      "#NA-00109",
      "#NA-00108",
      "#NA-00104",
      "#NA-00103",
      "#NA-00100",
      "#NA-00099",
      "#NA-00098",
      "#NA-00083",
      "#NA-00078",
      "#NA-00077",
      "#NA-00076",
      "#NA-00075",
      "#NA-00074",
      "#NA-00073",
      "#NA-00072",
      "#NA-00071",
      "#NA-00070"
    ];

    console.log('🧪 Testing POST /api/bookings/details');
    console.log('📤 Request URL: http://localhost:5000/api/bookings/details');
    console.log('📤 Request Method: POST');
    console.log('📤 Total booking_ids:', bookingIds.length);
    console.log('📤 First 5 booking_ids:', bookingIds.slice(0, 5));
    console.log('');

    const response = await axios.post('http://localhost:5000/api/bookings/details', {
      booking_ids: bookingIds
    }, {
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      }
    });

    console.log('='.repeat(80));
    console.log('✅ SUCCESS - Response Received');
    console.log('='.repeat(80));
    console.log('📊 Response Status:', response.status);
    console.log('📊 Response Status Text:', response.statusText);
    console.log('');
    console.log('📦 Full Response Data:');
    console.log(JSON.stringify(response.data, null, 2));
    console.log('');
    
    if (response.data?.data) {
      console.log('📈 Summary Statistics:');
      console.log('  - Status:', response.data.status);
      console.log('  - Message:', response.data.message);
      console.log('  - Total Bookings Found:', response.data.data.found || 0);
      console.log('  - Total Bookings Requested:', response.data.data.requested || 0);
      console.log('  - Bookings Array Length:', response.data.data.bookings?.length || 0);
      
      if (response.data.data.not_found && response.data.data.not_found.length > 0) {
        console.log('  - ⚠️  Not Found:', response.data.data.not_found);
      } else {
        console.log('  - ✅ All requested bookings were found!');
      }

      if (response.data.data.bookings && response.data.data.bookings.length > 0) {
        console.log('');
        console.log('📋 Sample Booking (First One):');
        const firstBooking = response.data.data.bookings[0];
        console.log('  - ID:', firstBooking.id);
        console.log('  - Booking ID:', firstBooking.booking_id);
        console.log('  - User ID:', firstBooking.user_id);
        console.log('  - Email:', firstBooking.email);
        console.log('  - Service Name:', firstBooking.service_name);
        console.log('  - Consultation Type:', firstBooking.consultation_type);
        console.log('  - Created At:', firstBooking.created_at);
      }
    }
    
    console.log('='.repeat(80));

  } catch (error) {
    console.error('='.repeat(80));
    console.error('❌ ERROR - Request Failed');
    console.error('='.repeat(80));
    console.error('❌ Error Message:', error.message);
    
    if (error.response) {
      console.error('📄 Response Status:', error.response.status);
      console.error('📄 Response Status Text:', error.response.statusText);
      console.error('📄 Response Data:', JSON.stringify(error.response.data, null, 2));
      console.error('📄 Response Headers:', error.response.headers);
    } else if (error.request) {
      console.error('📄 Request was made but no response received');
      console.error('📄 Request:', error.request);
    } else {
      console.error('📄 Error setting up request:', error.message);
    }
    console.error('='.repeat(80));
    process.exit(1);
  }
};

testBookingDetails();


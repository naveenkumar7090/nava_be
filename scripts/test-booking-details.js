const axios = require('axios');

const testBookingDetails = async () => {
  try {
    const bookingIds = [
      "#NA-00128",
      "#NA-00127",
      "#NA-00126",
      "#NA-00125",
      "#NA-00124"
    ];

    console.log('🧪 Testing POST /api/bookings/details');
    console.log('📤 Request payload:', { booking_ids: bookingIds });
    console.log('');

    const response = await axios.post('http://localhost:5000/api/bookings/details', {
      booking_ids: bookingIds
    });

    console.log('✅ Response Status:', response.status);
    console.log('✅ Response Data:', JSON.stringify(response.data, null, 2));
    console.log('');
    console.log('📊 Summary:');
    console.log('  - Total bookings found:', response.data?.data?.found || 0);
    console.log('  - Total bookings requested:', response.data?.data?.requested || 0);
    console.log('  - Bookings array length:', response.data?.data?.bookings?.length || 0);
    
    if (response.data?.data?.not_found && response.data.data.not_found.length > 0) {
      console.log('  - Not found:', response.data.data.not_found);
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.response) {
      console.error('📄 Status:', error.response.status);
      console.error('📄 Data:', JSON.stringify(error.response.data, null, 2));
    }
  }
};

testBookingDetails();


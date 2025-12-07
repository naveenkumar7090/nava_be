// import axios from "axios";
const axios = require("axios");

async function fetchBookings() {
  try {
    let token = "1000.09a47b014a62c021b6dfa1a51e131537.882b5f05f9b34eed8ff2393e30b6dd7f";

    

    const response = await axios.get(
      "https://www.zohoapis.in/bookings/v1/json/bookings",
      {
        headers: {
          Authorization: "Zoho-oauthtoken 1000.34a88cb96bd49c59568a7bd6555d41f0.875ea572b3d9572be65b92dceae2cb9"
        },
        params: { page: 1, per_page: 50 },
      }
    );

    console.log(response.data);
  } catch (err) {
    console.error("Error fetching bookings:", err.response?.data || err.message,err.response);
  }
}

fetchBookings();

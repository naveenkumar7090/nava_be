import fetch from "node-fetch";

// ⚙️ Load these from environment variables for security
const CLIENT_ID = '1000.UXBCR9PX6RUNN33SWR4DVF2450L8CS';
const CLIENT_SECRET = 'c9e43548cf7be5e56797a211ab7e30db3d4d3db0a5';
const REDIRECT_URI = 'http://localhost:5000/oauth/callback';

// Store tokens in memory for simplicity (in production, save to DB)
let accessToken = null;
let refreshToken = null;
let tokenExpiry = null;

/**
 * Exchange authorization code for tokens
 */
export async function exchangeCodeForTokens(authCode) {
  const url = new URL("https://accounts.zoho.com/oauth/v2/token");
  url.search = new URLSearchParams({
    code: authCode,
    client_id: CLIENT_ID,
    client_secret: CLIENT_SECRET,
    redirect_uri: REDIRECT_URI,
    grant_type: "authorization_code",
  });

  const response = await fetch(url, { method: "POST" });
  const data = await response.json();

  if (data.error) throw new Error("Error exchanging code: " + data.error);

  accessToken = data.access_token;
  refreshToken = data.refresh_token; // store permanently
  tokenExpiry = Date.now() + data.expires_in * 1000;

  return data;
}

/**
 * Refresh access token using refresh token
 */
async function refreshAccessToken() {
  if (!refreshToken) throw new Error("No refresh token available!");

  const url = new URL("https://accounts.zoho.com/oauth/v2/token");
  url.search = new URLSearchParams({
    refresh_token: refreshToken,
    client_id: CLIENT_ID,
    client_secret: CLIENT_SECRET,
    grant_type: "refresh_token",
  });

  const response = await fetch(url, { method: "POST" });
  const data = await response.json();

  if (data.error) throw new Error("Error refreshing token: " + data.error);

  accessToken = data.access_token;
  tokenExpiry = Date.now() + data.expires_in * 1000;

  return accessToken;
}

/**
 * Ensure we have a valid access token
 */
async function getValidAccessToken() {
  if (!accessToken || Date.now() > tokenExpiry) {
    await refreshAccessToken();
  }
  return accessToken;
}

/**
 * Fetch appointments from Zoho Bookings
 */
export async function fetchAppointments(startDate, endDate) {
  const token = await getValidAccessToken();

  const url = `https://www.zohoapis.com/bookings/v1/json/fetchappointment?start_date=${startDate}&end_date=${endDate}`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Zoho-oauthtoken ${token}`,
    },
  });

  const data = await response.json();

  if (data.error) throw new Error("Failed to fetch appointments: " + JSON.stringify(data));

  return data.appointments || [];
}

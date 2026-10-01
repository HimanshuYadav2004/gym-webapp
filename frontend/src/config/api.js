import axios from 'axios';

// Set base URL from environment variable. In dev with it unset, use relative
// URLs so requests go through Vite's /api proxy — that also works when the
// dev server is opened from a phone on the LAN, where "localhost" is the phone.
const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? '' : 'http://localhost:5000');

axios.defaults.baseURL = API_URL;

// Add token to requests if available
const token = localStorage.getItem('token');
if (token) {
  axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
}

// A 402 means the gym's license has expired — bounce to the renewal page.
// A 403 with accountStatus means the account is pending admin approval
// (or was rejected) — bounce to that dedicated waiting page instead.
axios.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 402 && !window.location.pathname.startsWith('/renew')) {
      window.location.href = '/renew';
    } else if (error.response?.data?.accountStatus && !window.location.pathname.startsWith('/pending-approval')) {
      window.location.href = '/pending-approval';
    }
    return Promise.reject(error);
  }
);

export default axios;

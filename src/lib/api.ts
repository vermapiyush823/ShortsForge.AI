import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '/api/v1';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT token
api.interceptors.request.use(
  (config) => {
    if (typeof window !== 'undefined') {
      const authData = localStorage.getItem('auth_store');
      if (authData) {
        try {
          const parsed = JSON.parse(authData);
          const token = parsed.state?.accessToken;
          if (token && config.headers) {
            config.headers.Authorization = `Bearer ${token}`;
          }
        } catch (e) {
          console.error('Error parsing auth store', e);
        }
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      if (typeof window !== 'undefined') {
        const authData = localStorage.getItem('auth_store');
        if (authData) {
          try {
            const parsed = JSON.parse(authData);
            const refreshToken = parsed.state?.refreshToken;
            if (refreshToken) {
              // Attempt to refresh token pair
              const refreshRes = await axios.post(`${API_BASE_URL}/auth/refresh`, {
                refresh_token: refreshToken,
              });
              
              const { access_token, refresh_token } = refreshRes.data;
              
              // Save new tokens back to store
              parsed.state.accessToken = access_token;
              parsed.state.refreshToken = refresh_token;
              localStorage.setItem('auth_store', JSON.stringify(parsed));
              
              // Retry the original request
              originalRequest.headers.Authorization = `Bearer ${access_token}`;
              return api(originalRequest);
            }
          } catch (refreshError) {
            console.error('Token refresh failed', refreshError);
            // Clear auth store and redirect to login
            localStorage.removeItem('auth_store');
            window.location.href = '/login';
          }
        }
      }
    }
    return Promise.reject(error);
  }
);

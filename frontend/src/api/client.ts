import axios from 'axios';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const BASE_URL = (import.meta as any).env?.VITE_API_URL || 'http://localhost:7000';

const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach token
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for global error handling
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('access_token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default apiClient;

// Auth API
export const authAPI = {
  signup: (data: { username: string; email: string; password: string }) =>
    apiClient.post('/auth/signup', data),

  login: (data: { username: string; password: string }) =>
    apiClient.post('/login', data, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    }),

  // ✅ Fetch fresh user data from DB
  getMe: () => apiClient.get('/auth/me'),
};

// ─────────────────────────────────────────────
// Upload API
// ─────────────────────────────────────────────
export const uploadAPI = {
  uploadFile: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.post('/upload/file', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  getDocuments: () => apiClient.get('/upload/documents'),
};

// ─────────────────────────────────────────────
// Admin API
// ─────────────────────────────────────────────
export const adminAPI = {
  // Users
  getUsers: () =>
    apiClient.get('/admin/users'),

  updateRole: (userId: number, role: string) =>
    apiClient.put(`/admin/users/${userId}/role`, { role }),

  // Role Requests
  getRoleRequests: () =>
    apiClient.get('/admin/role-requests'),

  // Now uses request_id instead of user_id
  approveRoleRequest: (requestId: number) =>
    apiClient.post(`/admin/approve-role/${requestId}`),

  rejectRoleRequest: (requestId: number) =>
    apiClient.post(`/admin/reject-role/${requestId}`),

  // Request admin access (any logged-in user)
  requestAdminAccess: (reason: string) =>
    apiClient.post('/admin/request-admin-access', 
      { reason ,
        "headers":{"token":"Bearer " + localStorage.getItem('access_token')
      },
    }),
};

export interface User {
  user_id: number;
  username: string;
  email: string;
  role: string;
}

export interface Document {
  file_id: number;
  file_name: string;
  file_path: string;
  user_id: number;
  uploaded_at: string;
}

export interface AuthState {
  token: string | null;
  user: User | null;
  isAuthenticated: boolean;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface SignUpRequest {
  username: string;
  email: string;
  password: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
}

export interface RoleRequest {
  user_id: number;
  username: string;
  email: string;
  current_role: string;
  requested_at: string;
}

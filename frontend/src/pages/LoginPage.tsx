import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LogIn, Brain, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import apiClient from '../api/client';

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const { showToast } = useToast();

  const [form, setForm] = useState({ email: '', password: '' });
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = () => {
    const errs: Record<string, string> = {};

    if (!form.email.trim()) {
      errs.email = 'Email is required';
    }

    if (!form.password) {
      errs.password = 'Password is required';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);

    try {
      const res = await apiClient.post('/auth/login', {
        email: form.email,
        password: form.password,
      });

      const { access_token } = res.data;

      let payload: Record<string, unknown> = {};
      try {
        payload = JSON.parse(atob(access_token.split('.')[1]));
      } catch {
        payload = {};
      }

      const userData = {
        user_id: (payload.user_id as number) || 1,
        username: (payload.sub as string) || form.email,
        email: (payload.email as string) || form.email,
        role: (payload.role as string) || 'USER',
      };

      login(access_token, userData);
      showToast('success', 'Welcome back!', `Logged in as ${userData.username}`);
      navigate('/home');
    } catch (err: unknown) {
      const error = err as {
        response?: {
          status?: number;
          data?: { detail?: string };
        };
      };

      if (error.response?.status === 401) {
        showToast('error', 'Authentication Failed', 'Invalid email or password. Please try again.');
      } else if (error.response?.status === 403) {
        showToast('error', 'Access Denied', 'You do not have permission to access this resource.');
      } else if (error.response?.status === 422) {
        showToast('error', 'Validation Error', 'Please check your input fields.');
        console.error('Validation error:', error.response?.data);
      } else {
        showToast('error', 'Error', 'Something went wrong. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left Panel */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden">
        <img
          src="/images/auth-bg.jpg"
          alt="Background"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-900/90 via-blue-900/80 to-slate-900/90" />
        <div className="relative z-10 flex flex-col justify-between p-12 w-full">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center">
              <Brain className="w-6 h-6 text-white" />
            </div>
            <span className="text-white font-bold text-xl tracking-tight">KnowledgeBase</span>
          </div>

          <div className="space-y-6">
            <div className="space-y-4">
              <h1 className="text-5xl font-bold text-white leading-tight">
                Your Enterprise <br />
                <span className="text-indigo-300">Knowledge Hub</span>
              </h1>
              <p className="text-blue-200 text-lg max-w-sm leading-relaxed">
                Centralize, search, and leverage your knowledge data with AI-powered intelligence.
              </p>
            </div>
            
          </div>

          <div className="flex items-center gap-2">
            <div className="flex -space-x-2">
              {['#6366f1', '#8b5cf6', '#06b6d4', '#10b981'].map((color, i) => (
                <div
                  key={i}
                  className="w-8 h-8 rounded-full border-2 border-slate-800 flex items-center justify-center text-xs text-white font-bold"
                  style={{ backgroundColor: color }}
                >
                  {['A', 'B', 'C', 'D'][i]}
                </div>
              ))}
            </div>

          </div>
        </div>
      </div>

      {/* Right Panel */}
      <div className="flex-1 flex items-center justify-center p-6 bg-slate-50">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2 justify-center mb-8">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center">
              <Brain className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-xl text-slate-800">KnowledgeBase</span>
          </div>

          <div className="bg-white rounded-2xl shadow-xl border border-slate-100 p-8">
            <div className="mb-8">
              <h2 className="text-2xl font-bold text-slate-900">Welcome back</h2>
              <p className="text-slate-500 mt-1 text-sm">Sign in to your account to continue</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Email
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="Enter your email"
                  className={`w-full px-4 py-3 rounded-xl border text-sm transition-all outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 ${
                    errors.email
                      ? 'border-red-400 bg-red-50'
                      : 'border-slate-200 bg-slate-50 hover:border-slate-300 focus:bg-white'
                  }`}
                />
                {errors.email && (
                  <p className="text-red-500 text-xs mt-1">{errors.email}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPwd ? 'text' : 'password'}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Enter your password"
                    className={`w-full px-4 py-3 pr-12 rounded-xl border text-sm transition-all outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 ${
                      errors.password
                        ? 'border-red-400 bg-red-50'
                        : 'border-slate-200 bg-slate-50 hover:border-slate-300 focus:bg-white'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd(!showPwd)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                  >
                    {showPwd ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-red-500 text-xs mt-1">{errors.password}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-semibold py-3 rounded-xl transition-all duration-200 shadow-lg shadow-indigo-200 hover:shadow-indigo-300 hover:-translate-y-0.5 active:translate-y-0 text-sm"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <LogIn className="w-5 h-5" />
                )}
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            <div className="mt-5 pt-5 border-t border-slate-100 text-center">
              <p className="text-slate-500 text-sm">
                Don't have an account?{' '}
                <Link
                  to="/signup"
                  className="text-indigo-600 font-semibold hover:text-indigo-700 transition-colors"
                >
                  Create account
                </Link>
              </p>
            </div>
          </div>

          <p className="text-center text-xs text-slate-400 mt-6">
            © 2024 KnowledgeBase. Enterprise Knowledge Management System.
          </p>
        </div>
      </div>
    </div>
  );
}
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Brain,
  Home,
  MessageSquare,
  FileText,
  Shield,
  LogOut,
  ChevronRight,
  ChevronLeft,
  ShieldAlert,
  User,
  Bell,
  Crown,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import RequestAdminModal from './RequestAdminModal';

const navItems = [
  { path: '/home', icon: Home, label: 'Home', color: 'text-indigo-400' },
  { path: '/chat', icon: MessageSquare, label: 'Chat', color: 'text-violet-400' },
  { path: '/documents', icon: FileText, label: 'Documents', color: 'text-blue-400' },
];

export default function Sidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const [collapsed, setCollapsed] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);

  const isAdmin = user?.role === 'ADMIN';

  const handleLogout = () => {
    logout();
    showToast('info', 'Signed Out', 'You have been successfully signed out.');
    navigate('/login');
  };

  const isActive = (path: string) => location.pathname === path;

  return (
    <>
      <aside
        className={`h-screen bg-slate-900 flex flex-col transition-all duration-300 relative flex-shrink-0 ${
          collapsed ? 'w-[72px]' : 'w-[240px]'
        }`}
      >
        {/* Gradient border right */}
        <div className="absolute right-0 top-0 bottom-0 w-px bg-gradient-to-b from-indigo-500/30 via-violet-500/20 to-transparent" />

        {/* Logo */}
        <div className={`flex items-center gap-3 px-4 py-5 border-b border-slate-800 ${collapsed ? 'justify-center' : ''}`}>
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center flex-shrink-0 shadow-lg shadow-indigo-900/50">
            <Brain className="w-4 h-4 text-white" />
          </div>
          {!collapsed && (
            <div>
              <span className="text-white font-bold text-sm tracking-tight">KnowledgeBase</span>
              <p className="text-slate-500 text-[10px]">Enterprise KMS</p>
            </div>
          )}
        </div>

        {/* Collapse Toggle */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="absolute -right-3 top-16 w-6 h-6 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-700 transition-all z-10 shadow-md"
        >
          {collapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
        </button>

        {/* User Badge */}
        <div className={`mx-3 mt-4 p-3 rounded-xl bg-slate-800/60 border border-slate-700/50 ${collapsed ? 'flex justify-center' : ''}`}>
          {collapsed ? (
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center">
              <span className="text-white text-xs font-bold">{user?.username?.[0]?.toUpperCase()}</span>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center flex-shrink-0">
                <span className="text-white text-sm font-bold">{user?.username?.[0]?.toUpperCase()}</span>
              </div>
              <div className="min-w-0">
                <p className="text-white text-xs font-semibold truncate">{user?.username}</p>
                <div className="flex items-center gap-1 mt-0.5">
                  {isAdmin ? (
                    <span className="flex items-center gap-1 text-[10px] font-medium text-amber-400">
                      <Crown className="w-2.5 h-2.5" /> Admin
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <User className="w-2.5 h-2.5" /> User
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Nav Section Label */}
        {!collapsed && (
          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest px-4 mt-5 mb-1">Navigation</p>
        )}

        {/* Nav Items */}
        <nav className="flex-1 px-2 mt-2 space-y-1 overflow-y-auto">
          {navItems.map(({ path, icon: Icon, label, color }) => (
            <Link
              key={path}
              to={path}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 group relative
                ${isActive(path)
                  ? 'bg-indigo-600/20 border border-indigo-500/30 text-white'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/80'
                }
                ${collapsed ? 'justify-center' : ''}
              `}
            >
              {isActive(path) && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-r-full bg-indigo-500" />
              )}
              <Icon className={`w-4 h-4 flex-shrink-0 ${isActive(path) ? 'text-indigo-400' : color} group-hover:scale-110 transition-transform`} />
              {!collapsed && (
                <span className="text-sm font-medium">{label}</span>
              )}
              {collapsed && (
                <div className="absolute left-full ml-3 px-2 py-1 bg-slate-800 text-white text-xs rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity shadow-xl border border-slate-700 z-50">
                  {label}
                </div>
              )}
            </Link>
          ))}

          {/* Admin Tab */}
          {isAdmin && (
            <>
              {!collapsed && (
                <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest px-1 pt-4 pb-1">Admin</p>
              )}
              {!collapsed && <div className="border-t border-slate-800 mb-1" />}
              <Link
                to="/admin/roles"
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 group relative
                  ${isActive('/admin/roles')
                    ? 'bg-amber-600/20 border border-amber-500/30 text-white'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/80'
                  }
                  ${collapsed ? 'justify-center' : ''}
                `}
              >
                {isActive('/admin/roles') && (
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-r-full bg-amber-500" />
                )}
                <Shield className={`w-4 h-4 flex-shrink-0 ${isActive('/admin/roles') ? 'text-amber-400' : 'text-amber-500/70'} group-hover:scale-110 transition-transform`} />
                {!collapsed && (
                  <div className="flex items-center justify-between w-full">
                    <span className="text-sm font-medium">Manage Roles</span>
                    <span className="text-[10px] bg-amber-500/20 text-amber-400 border border-amber-500/30 px-1.5 py-0.5 rounded-full font-medium">
                      Admin
                    </span>
                  </div>
                )}
                {collapsed && (
                  <div className="absolute left-full ml-3 px-2 py-1 bg-slate-800 text-white text-xs rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity shadow-xl border border-slate-700 z-50">
                    Manage Roles
                  </div>
                )}
              </Link>
            </>
          )}
        </nav>

        {/* Bottom Section */}
        <div className={`p-3 border-t border-slate-800 space-y-1 ${collapsed ? 'flex flex-col items-center gap-1' : ''}`}>
          {/* Request Admin Access (non-admin users) */}
          {!isAdmin && (
            <button
              onClick={() => setShowAdminModal(true)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-400 hover:text-amber-400 hover:bg-amber-500/10 transition-all group
                ${collapsed ? 'justify-center' : ''}
              `}
            >
              <div className="relative flex-shrink-0">
                <ShieldAlert className="w-4 h-4 group-hover:scale-110 transition-transform" />
                <div className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              </div>
              {!collapsed && <span className="text-xs font-medium">Request Admin Access</span>}
              {collapsed && (
                <div className="absolute left-full ml-3 px-2 py-1 bg-slate-800 text-white text-xs rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity shadow-xl border border-slate-700 z-50">
                  Request Admin Access
                </div>
              )}
            </button>
          )}

          {/* Notifications placeholder */}
          <button className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-all group ${collapsed ? 'justify-center' : ''}`}>
            <Bell className="w-4 h-4 group-hover:scale-110 transition-transform flex-shrink-0" />
            {!collapsed && <span className="text-xs font-medium">Notifications</span>}
          </button>

          {/* Logout */}
          <button
            onClick={handleLogout}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-all group ${collapsed ? 'justify-center' : ''}`}
          >
            <LogOut className="w-4 h-4 group-hover:scale-110 transition-transform flex-shrink-0" />
            {!collapsed && <span className="text-xs font-medium">Sign Out</span>}
            {collapsed && (
              <div className="absolute left-full ml-3 px-2 py-1 bg-slate-800 text-white text-xs rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity shadow-xl border border-slate-700 z-50">
                Sign Out
              </div>
            )}
          </button>
        </div>
      </aside>

      <RequestAdminModal open={showAdminModal} onClose={() => setShowAdminModal(false)} />
    </>
  );
}

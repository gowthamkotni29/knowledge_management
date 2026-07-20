import { useState, useEffect } from 'react';
import {
  Shield, Users, Crown, UserCheck, UserX, Search,
  Loader2, RefreshCw, Check, X, AlertTriangle,
  ChevronDown, Filter, User as UserIcon, Clock
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import apiClient from '../api/client';

interface UserItem {
  user_id: number;
  username: string;
  email: string;
  role: string;
}

interface RoleRequest {
  request_id: number;
  user_id: number;
  username: string;
  email: string;
  current_role: string;
  reason: string;
  requested_at: string;
  status: 'pending' | 'approved' | 'rejected';
}

type Tab = 'users' | 'requests';

export default function AdminRolesPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState<Tab>('users');
  const [users, setUsers] = useState<UserItem[]>([]);
  const [requests, setRequests] = useState<RoleRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [filterRole, setFilterRole] = useState<'ALL' | 'ADMIN' | 'USER'>('ALL');
  const [confirmModal, setConfirmModal] = useState<{
    type: 'promote' | 'demote' | 'approve' | 'reject';
    user: UserItem | RoleRequest;
  } | null>(null);

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // ─── Fetch all users and role requests ───────────────────────────────────────
  const fetchData = async () => {
    setLoading(true);
    try {
      const [usersRes, reqRes] = await Promise.all([
        apiClient.get('/admin/users'),
        apiClient.get('/admin/role-requests'),
      ]);

      setUsers(usersRes.data?.users || []);
      setRequests(reqRes.data?.requests || []);
    } catch (err: unknown) {
      const error = err as { response?: { status?: number } };
      if (error.response?.status === 403) {
        showToast('error', 'Access Denied', 'You do not have admin rights.');
      } else {
        showToast('error', 'Failed', 'Unable to load admin data.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // ─── Promote / Demote user role ──────────────────────────────────────────────
  const handleRoleChange = async (userId: number, newRole: string) => {
    setActionLoading(userId);
    try {
      await apiClient.put(`/admin/users/${userId}/role`, { role: newRole });

      // Optimistically update local users list
      setUsers((prev) =>
        prev.map((u) => (u.user_id === userId ? { ...u, role: newRole } : u))
      );

      // If demoting, mark any pending requests for that user as rejected locally
      if (newRole === 'USER') {
        setRequests((prev) =>
          prev.map((r) =>
            r.user_id === userId && r.status === 'pending'
              ? { ...r, status: 'rejected' }
              : r
          )
        );
      }

      showToast(
        'success',
        'Role Updated',
        `User role changed to ${newRole} successfully.`
      );
    } catch (err: unknown) {
      const error = err as {
        response?: { status?: number; data?: { detail?: string } };
      };
      const detail = error.response?.data?.detail;

      if (error.response?.status === 403) {
        showToast('error', 'Access Denied', 'You do not have permission to modify roles.');
      } else if (error.response?.status === 400) {
        showToast('error', 'Not Allowed', detail || 'This action is not permitted.');
      } else if (error.response?.status === 404) {
        showToast('error', 'User Not Found', 'Selected user does not exist.');
      } else if (error.response?.status === 422) {
        showToast('error', 'Invalid Role', detail || 'The specified role is invalid.');
      } else {
        showToast('error', 'Update Failed', 'Unable to update user role.');
      }
    } finally {
      setActionLoading(null);
      setConfirmModal(null);
    }
  };

  // ─── Approve / Reject role request ──────────────────────────────────────────
  // Note: now uses request_id instead of user_id in the URL
  const handleRequest = async (
    requestId: number,
    userId: number,
    action: 'approve' | 'reject'
  ) => {
    setActionLoading(requestId);
    try {
      const res = await apiClient.post(`/admin/${action}-role/${requestId}`);
      const data = res.data;

      // Update the request status locally
      setRequests((prev) =>
        prev.map((r) =>
          r.request_id === requestId
            ? { ...r, status: action === 'approve' ? 'approved' : 'rejected' }
            : r
        )
      );

      if (action === 'approve') {
        // Promote the user in the users list
        setUsers((prev) =>
          prev.map((u) =>
            u.user_id === (data?.user_id ?? userId) ? { ...u, role: 'ADMIN' } : u
          )
        );
        showToast(
          'success',
          'Request Approved',
          `${data?.username ?? 'User'} has been granted admin access.`
        );
      } else {
        showToast(
          'success',
          'Request Rejected',
          `${data?.username ?? 'User'}'s admin access request has been rejected.`
        );
      }
    } catch (err: unknown) {
      const error = err as {
        response?: { status?: number; data?: { detail?: string } };
      };
      const detail = error.response?.data?.detail;

      if (error.response?.status === 403) {
        showToast('error', 'Access Denied', 'You do not have permission.');
      } else if (error.response?.status === 404) {
        showToast('error', 'Not Found', detail || 'Pending request or user not found.');
      } else {
        showToast('error', 'Action Failed', 'Unable to process request.');
      }
    } finally {
      setActionLoading(null);
      setConfirmModal(null);
    }
  };

  // ─── Derived state ───────────────────────────────────────────────────────────
  const filteredUsers = users.filter((u) => {
    const matchSearch =
      u.username.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase());
    const matchRole = filterRole === 'ALL' || u.role === filterRole;
    return matchSearch && matchRole;
  });

  const pendingCount = requests.filter((r) => r.status === 'pending').length;

  const stats = [
    {
      label: 'Total Users',
      value: users.length,
      icon: Users,
      color: 'text-indigo-500 bg-indigo-50',
    },
    {
      label: 'Admins',
      value: users.filter((u) => u.role === 'ADMIN').length,
      icon: Crown,
      color: 'text-amber-500 bg-amber-50',
    },
    {
      label: 'Pending Requests',
      value: pendingCount,
      icon: Clock,
      color: 'text-orange-500 bg-orange-50',
    },
    {
      label: 'Approved',
      value: requests.filter((r) => r.status === 'approved').length,
      icon: UserCheck,
      color: 'text-emerald-500 bg-emerald-50',
    },
  ];

  // ─── Confirm modal handler ───────────────────────────────────────────────────
  const handleConfirm = () => {
    if (!confirmModal) return;
    const { type, user } = confirmModal;

    if (type === 'promote') {
      handleRoleChange((user as UserItem).user_id, 'ADMIN');
    } else if (type === 'demote') {
      handleRoleChange((user as UserItem).user_id, 'USER');
    } else if (type === 'approve') {
      const req = user as RoleRequest;
      handleRequest(req.request_id, req.user_id, 'approve');
    } else if (type === 'reject') {
      const req = user as RoleRequest;
      handleRequest(req.request_id, req.user_id, 'reject');
    }
  };

  // ─── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-50">

      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-8 py-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-md shadow-amber-200">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Role Management</h1>
              <p className="text-slate-500 text-sm mt-0.5">
                Manage user roles and access requests
              </p>
            </div>
          </div>
          <button
            onClick={fetchData}
            className="flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-xl text-slate-600 text-sm hover:bg-slate-50 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>
      </div>

      <div className="p-8 space-y-6">

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-slate-500 text-xs font-medium">{label}</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1">{value}</p>
                </div>
                <div className={`w-10 h-10 rounded-xl ${color} flex items-center justify-center`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-slate-200 p-1 rounded-xl w-fit">
          {(['users', 'requests'] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`relative px-5 py-2 rounded-lg text-sm font-semibold transition-all ${
                tab === t
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {t === 'users' ? 'All Users' : 'Access Requests'}
              {t === 'requests' && pendingCount > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-orange-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {pendingCount}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Content */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
          </div>

        ) : tab === 'users' ? (

          /* ── Users Tab ── */
          <div className="space-y-4">
            <div className="flex items-center gap-3">

              {/* Search */}
              <div className="flex-1 relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by username or email..."
                  className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              {/* Role filter */}
              <div className="relative">
                <select
                  value={filterRole}
                  onChange={(e) =>
                    setFilterRole(e.target.value as 'ALL' | 'ADMIN' | 'USER')
                  }
                  className="appearance-none pl-10 pr-8 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-700 outline-none cursor-pointer focus:border-indigo-500"
                >
                  <option value="ALL">All Roles</option>
                  <option value="ADMIN">Admin Only</option>
                  <option value="USER">Users Only</option>
                </select>
                <Filter className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <ChevronDown className="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">

              {/* Table header */}
              <div className="grid grid-cols-12 px-6 py-3 bg-slate-50 border-b border-slate-100 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <div className="col-span-1">#</div>
                <div className="col-span-3">User</div>
                <div className="col-span-4">Email</div>
                <div className="col-span-2">Current Role</div>
                <div className="col-span-2">Actions</div>
              </div>

              {filteredUsers.length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                  <UserIcon className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p>No users found</p>
                </div>
              ) : (
                filteredUsers.map((u) => (
                  <div
                    key={u.user_id}
                    className="grid grid-cols-12 px-6 py-4 border-b border-slate-50 hover:bg-slate-50 transition-colors items-center"
                  >
                    <div className="col-span-1 text-slate-400 text-sm">#{u.user_id}</div>

                    <div className="col-span-3 flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center flex-shrink-0">
                        <span className="text-white text-xs font-bold">
                          {u.username[0].toUpperCase()}
                        </span>
                      </div>
                      <span className="text-slate-800 text-sm font-semibold">
                        {u.username}
                      </span>
                    </div>

                    <div className="col-span-4 text-slate-500 text-sm truncate">
                      {u.email}
                    </div>

                    <div className="col-span-2">
                      {u.role === 'ADMIN' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 bg-amber-100 border border-amber-200 px-2.5 py-1 rounded-full">
                          <Crown className="w-3 h-3" /> Admin
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-full">
                          <UserIcon className="w-3 h-3" /> User
                        </span>
                      )}
                    </div>

                    <div className="col-span-2">
                      {actionLoading === u.user_id ? (
                        <Loader2 className="w-4 h-4 text-indigo-500 animate-spin" />
                      ) : u.role === 'ADMIN' ? (
                        <button
                          onClick={() => setConfirmModal({ type: 'demote', user: u })}
                          className="flex items-center gap-1.5 text-xs text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg transition-colors border border-red-200 font-medium"
                        >
                          <UserX className="w-3.5 h-3.5" /> Revoke Admin
                        </button>
                      ) : (
                        <button
                          onClick={() => setConfirmModal({ type: 'promote', user: u })}
                          className="flex items-center gap-1.5 text-xs text-amber-700 hover:bg-amber-50 px-3 py-1.5 rounded-lg transition-colors border border-amber-200 font-medium"
                        >
                          <Crown className="w-3.5 h-3.5" /> Make Admin
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

        ) : (

          /* ── Requests Tab ── */
          <div className="space-y-4">
            {requests.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
                <Shield className="w-12 h-12 text-slate-200 mx-auto mb-4" />
                <p className="text-slate-500">No access requests found</p>
              </div>
            ) : (
              requests.map((req) => (
                <div
                  key={req.request_id}
                  className={`bg-white rounded-2xl border p-6 transition-all ${
                    req.status === 'pending'
                      ? 'border-orange-200 shadow-sm shadow-orange-100'
                      : req.status === 'approved'
                      ? 'border-emerald-200 opacity-75'
                      : 'border-red-200 opacity-75'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-4">

                      {/* Avatar */}
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center flex-shrink-0">
                        <span className="text-white font-bold text-sm">
                          {req.username[0].toUpperCase()}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <p className="text-slate-900 font-bold text-sm">{req.username}</p>
                        <p className="text-slate-400 text-xs">{req.email}</p>

                        {/* Reason box */}
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 mt-2 max-w-lg">
                          <p className="text-xs text-slate-500 font-medium mb-1">
                            Reason for request:
                          </p>
                          <p className="text-slate-700 text-sm leading-relaxed">
                            {req.reason}
                          </p>
                        </div>

                        {/* Timestamp */}
                        <p className="text-slate-400 text-xs flex items-center gap-1 mt-2">
                          <Clock className="w-3 h-3" />
                          Requested {formatDate(req.requested_at)}
                        </p>
                      </div>
                    </div>

                    {/* Status badge OR action buttons */}
                    {req.status !== 'pending' ? (
                      <span
                        className={`flex-shrink-0 text-xs font-bold px-3 py-1.5 rounded-full border ${
                          req.status === 'approved'
                            ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                            : 'text-red-700 bg-red-50 border-red-200'
                        }`}
                      >
                        {req.status.charAt(0).toUpperCase() + req.status.slice(1)}
                      </span>
                    ) : actionLoading === req.request_id ? (
                      <Loader2 className="w-5 h-5 text-indigo-500 animate-spin flex-shrink-0" />
                    ) : (
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          onClick={() => setConfirmModal({ type: 'approve', user: req })}
                          className="flex items-center gap-1.5 text-sm font-semibold text-white bg-emerald-500 hover:bg-emerald-600 px-4 py-2 rounded-xl transition-colors shadow-md shadow-emerald-200"
                        >
                          <Check className="w-4 h-4" /> Approve
                        </button>
                        <button
                          onClick={() => setConfirmModal({ type: 'reject', user: req })}
                          className="flex items-center gap-1.5 text-sm font-semibold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 px-4 py-2 rounded-xl transition-colors"
                        >
                          <X className="w-4 h-4" /> Reject
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Confirm Modal */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setConfirmModal(null)}
          />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm border border-slate-200 overflow-hidden">

            {/* Modal header */}
            <div
              className={`p-6 ${
                confirmModal.type === 'approve' || confirmModal.type === 'promote'
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
                  : 'bg-gradient-to-r from-red-500 to-rose-500'
              }`}
            >
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-6 h-6 text-white" />
                <h3 className="text-white font-bold text-lg">
                  {confirmModal.type === 'approve' && 'Approve Admin Access'}
                  {confirmModal.type === 'reject' && 'Reject Admin Request'}
                  {confirmModal.type === 'promote' && 'Promote to Admin'}
                  {confirmModal.type === 'demote' && 'Revoke Admin Access'}
                </h3>
              </div>
            </div>

            {/* Modal body */}
            <div className="p-6">
              <p className="text-slate-600 text-sm leading-relaxed">
                Are you sure you want to continue for{' '}
                <span className="font-semibold text-slate-800">
                  {'username' in confirmModal.user ? confirmModal.user.username : ''}
                </span>
                ?
              </p>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setConfirmModal(null)}
                  className="flex-1 px-4 py-2.5 border border-slate-200 rounded-xl text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirm}
                  className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-white text-sm font-bold transition-colors ${
                    confirmModal.type === 'approve' || confirmModal.type === 'promote'
                      ? 'bg-emerald-500 hover:bg-emerald-600'
                      : 'bg-red-500 hover:bg-red-600'
                  }`}
                >
                  Confirm
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
import { useState } from 'react';
import { ShieldAlert, X, Loader2, Send, Crown } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { adminAPI } from '../api/client';

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function RequestAdminModal({ open, onClose }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!reason.trim()) {
      showToast('warning', 'Reason Required', 'Please provide a reason for requesting admin access.');
      return;
    }

    if (reason.trim().length < 10) {
      showToast('warning', 'Too Short', 'Please provide a more detailed reason (at least 10 characters).');
      return;
    }

    setLoading(true);
    try {
      // Uses POST /admin/request-admin-access with { reason }
      await adminAPI.requestAdminAccess(reason.trim());

      setSent(true);
      showToast(
        'success',
        'Request Submitted',
        'Your admin access request has been sent to the administrator.'
      );
    } catch (err: unknown) {
      const error = err as {
        response?: { status?: number; data?: { detail?: string } };
      };
      const detail = error.response?.data?.detail;

      if (error.response?.status === 400) {
        // Already an admin OR already has a pending request
        showToast('warning', 'Not Allowed', detail || 'You already have a pending request or are already an admin.');
      } else if (error.response?.status === 403) {
        showToast('error', 'Access Denied', 'You are not authorized to make this request.');
      } else {
        showToast(
          'error',
          'Request Failed',
          detail || 'Could not submit request. Please try again.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (loading) return; // Prevent closing while submitting
    setSent(false);
    setReason('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">

      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-slate-900/70 backdrop-blur-sm"
        onClick={handleClose}
      />

      {/* Modal */}
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-scale-in">

        {/* Header */}
        <div className="bg-gradient-to-r from-amber-500 to-orange-500 p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                <ShieldAlert className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-white font-bold text-lg">Request Admin Access</h2>
                <p className="text-amber-100 text-xs">Submit a request to the administrator</p>
              </div>
            </div>
            <button
              onClick={handleClose}
              disabled={loading}
              className="text-white/70 hover:text-white transition-colors disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6">
          {sent ? (

            /* ── Success State ── */
            <div className="text-center py-6 space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto">
                <Crown className="w-8 h-8 text-emerald-500" />
              </div>
              <div>
                <h3 className="text-slate-900 font-bold text-lg">Request Submitted!</h3>
                <p className="text-slate-500 text-sm mt-2">
                  Your admin access request has been sent. An administrator will
                  review your request shortly.
                </p>
              </div>
              <button
                onClick={handleClose}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 rounded-xl transition-colors text-sm"
              >
                Close
              </button>
            </div>

          ) : (

            /* ── Form State ── */
            <form onSubmit={handleSubmit} className="space-y-4">

              {/* Info banner */}
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                <p className="text-amber-800 text-sm">
                  <strong>Note:</strong> Admin access grants you the ability to
                  upload documents, manage users, and approve role requests. This
                  request will be reviewed by an existing administrator.
                </p>
              </div>

              {/* Current user */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Current User:{' '}
                  <span className="text-indigo-600">{user?.username}</span>
                </label>
              </div>

              {/* Reason textarea */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Reason for Request <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={reason}
                  onChange={(e) => {
                    if (e.target.value.length <= 500) setReason(e.target.value);
                  }}
                  placeholder="Explain why you need admin access..."
                  rows={4}
                  maxLength={500}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 text-sm transition-all outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 focus:bg-white resize-none"
                />
                <p
                  className={`text-xs mt-1 text-right transition-colors ${
                    reason.length >= 450 ? 'text-orange-500' : 'text-slate-400'
                  }`}
                >
                  {reason.length}/500
                </p>
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={loading}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !reason.trim()}
                  className="flex-1 flex items-center justify-center gap-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-semibold py-2.5 rounded-xl transition-all text-sm shadow-lg shadow-amber-200 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {loading
                    ? <Loader2 className="w-4 h-4 animate-spin" />
                    : <Send className="w-4 h-4" />
                  }
                  {loading ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
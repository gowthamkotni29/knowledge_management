import { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { CheckCircle, XCircle, AlertTriangle, Info, X } from 'lucide-react';

interface Toast {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
}

interface ToastContextType {
  showToast: (type: Toast['type'], title: string, message: string) => void;
}

const ToastContext = createContext<ToastContextType | null>(null);

const toastConfig = {
  success: {
    icon: CheckCircle,
    bg: 'bg-emerald-50 border-emerald-200',
    icon_color: 'text-emerald-500',
    title_color: 'text-emerald-800',
    msg_color: 'text-emerald-600',
    bar: 'bg-emerald-400',
  },
  error: {
    icon: XCircle,
    bg: 'bg-red-50 border-red-200',
    icon_color: 'text-red-500',
    title_color: 'text-red-800',
    msg_color: 'text-red-600',
    bar: 'bg-red-400',
  },
  warning: {
    icon: AlertTriangle,
    bg: 'bg-amber-50 border-amber-200',
    icon_color: 'text-amber-500',
    title_color: 'text-amber-800',
    msg_color: 'text-amber-600',
    bar: 'bg-amber-400',
  },
  info: {
    icon: Info,
    bg: 'bg-blue-50 border-blue-200',
    icon_color: 'text-blue-500',
    title_color: 'text-blue-800',
    msg_color: 'text-blue-600',
    bar: 'bg-blue-400',
  },
};

export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((type: Toast['type'], title: string, message: string) => {
    const id = Math.random().toString(36).substr(2, 9);
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="fixed top-4 right-4 z-[9999] flex flex-col gap-3 pointer-events-none">
        {toasts.map((toast) => {
          const config = toastConfig[toast.type];
          const Icon = config.icon;
          return (
            <div
              key={toast.id}
              className={`pointer-events-auto flex items-start gap-3 min-w-[320px] max-w-[420px] p-4 rounded-xl border shadow-xl backdrop-blur-sm ${config.bg} animate-slide-in`}
            >
              <Icon className={`w-5 h-5 mt-0.5 flex-shrink-0 ${config.icon_color}`} />
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-semibold ${config.title_color}`}>{toast.title}</p>
                <p className={`text-xs mt-0.5 ${config.msg_color}`}>{toast.message}</p>
              </div>
              <button
                onClick={() => removeToast(toast.id)}
                className="flex-shrink-0 text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
              <div className={`absolute bottom-0 left-0 h-1 rounded-b-xl ${config.bar} animate-shrink-bar`} />
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within ToastProvider');
  return context;
};

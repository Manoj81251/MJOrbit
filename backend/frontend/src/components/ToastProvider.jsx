import { AlertCircle, AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';

import { showErrorToast, showSuccessToast, showToast, showWarningToast, subscribeToToasts } from '../services/toast';

const ToastContext = createContext(null);

function getToastIcon(type) {
  if (type === 'success') return CheckCircle2;
  if (type === 'warning') return AlertTriangle;
  return AlertCircle;
}

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);

  useEffect(() => subscribeToToasts((payload) => {
    if (!payload?.message) {
      return;
    }

    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const nextItem = {
      id,
      type: payload.type || 'success',
      message: payload.message,
      persistent: Boolean(payload.persistent)
    };

    setItems((current) => [...current, nextItem]);

    if (!nextItem.persistent && nextItem.type !== 'error') {
      window.setTimeout(() => {
        setItems((current) => current.filter((item) => item.id !== id));
      }, 2600);
    }
  }), []);

  const value = useMemo(() => ({
    showToast,
    showSuccessToast,
    showErrorToast,
    showWarningToast
  }), []);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="global-toast-stack" aria-live="polite">
        {items.map((item) => {
          const Icon = getToastIcon(item.type);
          return (
            <div className={`global-toast-card ${item.type}`} key={item.id} role="status">
              <div className="global-toast-icon"><Icon size={18} /></div>
              <div className="global-toast-message">{item.message}</div>
              <button className="global-toast-close" onClick={() => setItems((current) => current.filter((toast) => toast.id !== item.id))} type="button">
                <X size={16} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used inside ToastProvider');
  }
  return context;
}

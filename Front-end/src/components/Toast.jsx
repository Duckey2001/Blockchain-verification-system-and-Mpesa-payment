import { useEffect } from "react";

export default function Toast({ toast, clearToast }) {
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(clearToast, 4000);
      return () => clearTimeout(timer);
    }
  }, [toast, clearToast]);

  if (!toast) return null;

  return (
    <div className={`toast ${toast.type}`}>
      <div className="toastTitle">{toast.title}</div>
      <div className="toastMsg">{toast.message}</div>
      <button className="toastClose" onClick={clearToast} aria-label="Close">
        ×
      </button>
    </div>
  );
}
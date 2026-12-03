import { useState, useEffect  } from 'react'
import '../../App.css'

export function useToast() {
  const [toast, setToast] = useState(null);

  function showToast(message, type = 'info') {
    setToast({
      id: Date.now(),
      message,
      type
    });
  }

  function hideToast() {
    setToast(null);
  }

  useEffect(() => {
    if (!toast) return;

    const timer = setTimeout(() => {
      setToast(null);
    }, 3000);

    return () => clearTimeout(timer);
  }, [toast]);

  return { toast, showToast, hideToast };
}

export function ToastWindow({ message, type, onClose }) {
    return (
        <div className="toast">
            <span role="status"> {message} </span>
            <button type="button" aria-label="Dismiss notification" onClick={onClose}>
                x
            </button>
        </div>
    )
}

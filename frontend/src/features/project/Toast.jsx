import { useState, useEffect  } from 'react'
import '../../App.css'
export default function useToast() {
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

  function toastWindow({ message, type, onClose }) {
      if (!message) return null;
      
      useEffect(() => {
          const timer = setTimeout(onClose, 3000);
          
          return () => clearTimeout(timer);
        }, [message, onClose]);
        
      return (
        <div className="toast">
            <span>{message}</span>
            <button onClick={onClose}>×</button>
        </div>
      );
  }
  return { toast, showToast, hideToast, toastWindow };
}

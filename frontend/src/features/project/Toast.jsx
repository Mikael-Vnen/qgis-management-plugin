import { useState, useEffect, useCallback } from 'react'

export function useToast() {
  const [toast, setToast] = useState(null)

  // Keep function references stable between renders.
  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type })
  }, [])

  const hideToast = useCallback(() => {
    setToast(null)
  }, [])

  useEffect(() => {
    if (!toast) return

    const duration = toast.type === 'error' ? 7000 : 3000

    const timer = setTimeout(hideToast, duration)

    // Cancel the previous timer when a new notification appears.
    return () => clearTimeout(timer)
  }, [toast, hideToast])

  return { toast, showToast, hideToast }
}


export function ToastWindow({ message, type, onClose }) {
  const isError = type === 'error'

  return (
    <div
      className="toast"
      style={{
        backgroundColor: isError ? '#b42318' : undefined,
        maxWidth: 'calc(100% - 40px)',
        boxSizing: 'border-box',
        overflowWrap: 'anywhere',
      }}
    >
      <span role={isError ? 'alert' : 'status'}>
        {isError && <strong>Error: </strong>}
        {message}
      </span>

      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={onClose}
      >
        ×
      </button>
    </div>
  )
}

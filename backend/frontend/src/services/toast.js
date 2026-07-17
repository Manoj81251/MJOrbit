const EVENT_NAME = 'profiletrackhub-toast';

export function showToast(payload) {
  window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: payload }));
}

export function showSuccessToast(message) {
  showToast({ type: 'success', message });
}

export function showErrorToast(message) {
  showToast({ type: 'error', message });
}

export function showWarningToast(message) {
  showToast({ type: 'warning', message });
}

export function subscribeToToasts(listener) {
  const handler = (event) => listener(event.detail);
  window.addEventListener(EVENT_NAME, handler);
  return () => window.removeEventListener(EVENT_NAME, handler);
}

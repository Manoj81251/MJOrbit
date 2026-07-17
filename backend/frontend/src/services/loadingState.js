const listeners = new Set();

const state = {
  pendingRequests: 0,
  currentMessage: ''
};

function emit() {
  const snapshot = { ...state };
  listeners.forEach((listener) => listener(snapshot));
}

export function subscribeLoadingState(listener) {
  listeners.add(listener);
  listener({ ...state });

  return () => {
    listeners.delete(listener);
  };
}

export function beginRequestLoading(message = '') {
  state.pendingRequests += 1;
  if (message) {
    state.currentMessage = message;
  }
  emit();
}

export function endRequestLoading() {
  state.pendingRequests = Math.max(0, state.pendingRequests - 1);
  if (state.pendingRequests === 0) {
    state.currentMessage = '';
  }
  emit();
}

export function getLoadingStateSnapshot() {
  return { ...state };
}

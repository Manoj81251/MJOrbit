const listeners = new Set();

const state = {
  pendingRequests: 0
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

export function beginRequestLoading() {
  state.pendingRequests += 1;
  emit();
}

export function endRequestLoading() {
  state.pendingRequests = Math.max(0, state.pendingRequests - 1);
  emit();
}

export function getLoadingStateSnapshot() {
  return { ...state };
}

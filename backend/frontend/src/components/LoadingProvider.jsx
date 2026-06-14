import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { getLoadingStateSnapshot, subscribeLoadingState } from '../services/loadingState';

const LoadingContext = createContext(null);

function GlobalLoadingOverlay({ message }) {
  return (
    <div className="global-loading-overlay" role="status" aria-live="polite" aria-busy="true">
      <div className="global-loading-card">
        <div className="global-loading-spinner" />
        <div className="global-loading-copy">{message || 'Please wait...'}</div>
      </div>
    </div>
  );
}

export function LoadingProvider({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const navTimerRef = useRef(null);
  const [pendingRequests, setPendingRequests] = useState(getLoadingStateSnapshot().pendingRequests);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeMessage, setRouteMessage] = useState('Please wait...');
  const [manualLoadingCount, setManualLoadingCount] = useState(0);
  const [manualMessage, setManualMessage] = useState('Please wait...');

  useEffect(() => subscribeLoadingState((snapshot) => {
    setPendingRequests(snapshot.pendingRequests || 0);
  }), []);

  useEffect(() => {
    if (!routeLoading) {
      return undefined;
    }

    window.clearTimeout(navTimerRef.current);
    navTimerRef.current = window.setTimeout(() => {
      setRouteLoading(false);
      setRouteMessage('Please wait...');
    }, 220);

    return () => {
      window.clearTimeout(navTimerRef.current);
    };
  }, [location.key, location.pathname, location.search, routeLoading]);

  const startRouteLoading = useCallback((message = 'Please wait...') => {
    setRouteMessage(message);
    setRouteLoading(true);
  }, []);

  const stopRouteLoading = useCallback(() => {
    window.clearTimeout(navTimerRef.current);
    setRouteLoading(false);
    setRouteMessage('Please wait...');
  }, []);

  const startManualLoading = useCallback((message = 'Please wait, loading data...') => {
    setManualMessage(message);
    setManualLoadingCount((value) => value + 1);
  }, []);

  const stopManualLoading = useCallback(() => {
    setManualLoadingCount((value) => Math.max(0, value - 1));
  }, []);

  const navigateWithLoading = useCallback((to, options = {}) => {
    const {
      message = 'Please wait...',
      replace = false,
      state
    } = options;
    const targetPath = typeof to === 'string' ? to : `${to.pathname || ''}${to.search || ''}${to.hash || ''}`;
    const currentPath = `${location.pathname}${location.search}${location.hash}`;

    if (routeLoading || targetPath === currentPath) {
      return false;
    }

    startRouteLoading(message);
    navigate(to, { replace, state });
    return true;
  }, [location.hash, location.pathname, location.search, navigate, routeLoading, startRouteLoading]);

  const runWithLoading = useCallback(async (task, message = 'Please wait, loading data...') => {
    startManualLoading(message);

    try {
      return await task();
    } finally {
      stopManualLoading();
    }
  }, [startManualLoading, stopManualLoading]);

  const isBusy = routeLoading || pendingRequests > 0 || manualLoadingCount > 0;
  const overlayMessage = routeLoading
    ? routeMessage
    : manualLoadingCount > 0
      ? manualMessage
      : 'Please wait, loading data...';

  const value = useMemo(() => ({
    isBusy,
    pendingRequests,
    routeLoading,
    navigateWithLoading,
    runWithLoading,
    startManualLoading,
    startRouteLoading,
    stopManualLoading,
    stopRouteLoading
  }), [
    isBusy,
    navigateWithLoading,
    pendingRequests,
    routeLoading,
    runWithLoading,
    startManualLoading,
    startRouteLoading,
    stopManualLoading,
    stopRouteLoading
  ]);

  return (
    <LoadingContext.Provider value={value}>
      {children}
      {isBusy ? <GlobalLoadingOverlay message={overlayMessage} /> : null}
    </LoadingContext.Provider>
  );
}

export function useLoading() {
  const context = useContext(LoadingContext);

  if (!context) {
    throw new Error('useLoading must be used inside LoadingProvider');
  }

  return context;
}

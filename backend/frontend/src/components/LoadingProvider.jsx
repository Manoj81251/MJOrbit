import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import LoadingOverlay from './LoadingOverlay';
import { getLoadingStateSnapshot, subscribeLoadingState } from '../services/loadingState';

const LoadingContext = createContext(null);

export function LoadingProvider({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const navTimerRef = useRef(null);
  const [pendingRequests, setPendingRequests] = useState(getLoadingStateSnapshot().pendingRequests);
  const [requestMessage, setRequestMessage] = useState(getLoadingStateSnapshot().currentMessage || '');
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeMessage, setRouteMessage] = useState('Page is loading...');
  const [manualLoadingCount, setManualLoadingCount] = useState(0);
  const [manualMessage, setManualMessage] = useState('Please wait...');

  useEffect(() => subscribeLoadingState((snapshot) => {
    setPendingRequests(snapshot.pendingRequests || 0);
    setRequestMessage(snapshot.currentMessage || '');
  }), []);

  useEffect(() => {
    if (!routeLoading) {
      return undefined;
    }

    window.clearTimeout(navTimerRef.current);
    navTimerRef.current = window.setTimeout(() => {
      setRouteLoading(false);
      setRouteMessage('Page is loading...');
    }, 220);

    return () => {
      window.clearTimeout(navTimerRef.current);
    };
  }, [location.key, location.pathname, location.search, routeLoading]);

  const startRouteLoading = useCallback((message = 'Page is loading...') => {
    setRouteMessage(message);
    setRouteLoading(true);
  }, []);

  const stopRouteLoading = useCallback(() => {
    window.clearTimeout(navTimerRef.current);
    setRouteLoading(false);
    setRouteMessage('Page is loading...');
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
      : requestMessage || 'Please wait...';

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
      {isBusy ? <LoadingOverlay message={overlayMessage} /> : null}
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

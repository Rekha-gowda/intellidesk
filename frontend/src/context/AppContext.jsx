import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, clearTokens, getAccessToken, saveTokens } from '../api/client';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [theme, setTheme] = useState(() => localStorage.getItem('intellidesk_theme') || 'light');
  const [toasts, setToasts] = useState([]);
  const [notifications, setNotifications] = useState({ unread_count: 0, items: [] });
  const [departments, setDepartments] = useState([]);
  const [refreshTick, setRefreshTick] = useState(0);

  const notify = useCallback((message, type = 'info', title = '') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type, title }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const bumpRefresh = useCallback(() => setRefreshTick((t) => t + 1), []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('intellidesk_theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));

  const loadDepartments = useCallback(async () => {
    try {
      const data = await api.get('/auth/departments/');
      setDepartments(data);
    } catch {
      /* ignore */
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    if (!getAccessToken()) return;
    try {
      const data = await api.get('/auth/notifications/');
      setNotifications(data);
    } catch {
      /* ignore */
    }
  }, []);

  const refreshMe = useCallback(async () => {
    if (!getAccessToken()) {
      setUser(null);
      setAuthLoading(false);
      return null;
    }
    try {
      const me = await api.get('/auth/me/');
      setUser(me);
      return me;
    } catch {
      clearTokens();
      setUser(null);
      return null;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDepartments();
    refreshMe();
  }, [loadDepartments, refreshMe]);

  useEffect(() => {
    if (user) {
      loadNotifications();
      const iv = setInterval(loadNotifications, 30000);
      return () => clearInterval(iv);
    }
  }, [user, refreshTick, loadNotifications]);

  const login = async (identifier, password) => {
    const data = await api.post('/auth/login/', { identifier, password });
    saveTokens(data.tokens);
    setUser(data.user);
    notify(`Welcome back, ${data.user.full_name}!`, 'success', 'Signed in');
    return data.user;
  };

  const register = async (payload) => {
    const data = await api.post('/auth/register/', payload);
    saveTokens(data.tokens);
    setUser(data.user);
    notify('Your IntelliDesk account is ready!', 'success', 'Welcome');
    return data.user;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout/', {});
    } catch {
      /* ignore */
    }
    clearTokens();
    setUser(null);
    setNotifications({ unread_count: 0, items: [] });
    notify('You have been signed out securely.', 'info');
  };

  const markNotificationRead = async (id = null) => {
    try {
      if (id) {
        await api.post(`/auth/notifications/${id}/read/`, {});
      } else {
        await api.post('/auth/notifications/read-all/', {});
      }
      loadNotifications();
    } catch {
      /* ignore */
    }
  };

  return (
    <AppContext.Provider
      value={{
        user,
        setUser,
        authLoading,
        theme,
        toggleTheme,
        toasts,
        notify,
        dismissToast,
        notifications,
        loadNotifications,
        markNotificationRead,
        departments,
        loadDepartments,
        refreshMe,
        login,
        register,
        logout,
        refreshTick,
        bumpRefresh,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}

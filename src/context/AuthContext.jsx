import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService, setUnauthorizedHandler, tokenStorage } from '../services';
import { STORAGE_KEYS } from '../utils/constants';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => (tokenStorage.getToken() ? tokenStorage.getUser() : null));
  const [initializing, setInitializing] = useState(() => Boolean(tokenStorage.getToken()));
  const [loading, setLoading] = useState(false);
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState('');

  // Clear local state if any API request receives HTTP 401
  useEffect(() => {
    setUnauthorizedHandler((msg) => {
      tokenStorage.clear();
      setUser(null);
      setSessionExpiredMessage(msg || 'Your session has expired. Please sign in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  // Validate stored JWT against GET /api/auth/me on application startup
  useEffect(() => {
    const token = tokenStorage.getToken();
    if (!token) {
      setInitializing(false);
      return;
    }

    let cancelled = false;
    authService
      .me()
      .then((me) => {
        if (!cancelled) {
          setUser(me);
          // Persist refreshed safe profile in whichever storage already holds the token
          const useLocal = Boolean(localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN));
          tokenStorage.setUser(me, useLocal);
        }
      })
      .catch(() => {
        if (!cancelled) {
          tokenStorage.clear();
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) setInitializing(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async ({ username, password, rememberMe = true }) => {
    setLoading(true);
    setSessionExpiredMessage('');
    try {
      const res = await authService.login({ username, password });
      tokenStorage.setToken(res.access_token, rememberMe);
      tokenStorage.setUser(res.user, rememberMe);
      setUser(res.user);
      return res.user;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    tokenStorage.clear();
    setUser(null);
    setSessionExpiredMessage('');
  }, []);

  const clearSessionExpiredMessage = useCallback(() => {
    setSessionExpiredMessage('');
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user && tokenStorage.getToken()),
        initializing,
        loading,
        sessionExpiredMessage,
        clearSessionExpiredMessage,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

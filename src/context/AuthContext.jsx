import { createContext, useCallback, useContext, useState } from 'react';
import { apiClient, extractApiError, setApiAuthToken } from '../services/api';

const VALID_ROLES = ['customer', 'provider', 'admin'];

function isValidUserProfile(value) {
  if (!value || typeof value !== 'object') return false;
  return (
    typeof value.id === 'string' &&
    typeof value.email === 'string' &&
    typeof value.name === 'string' &&
    typeof value.role === 'string' &&
    VALID_ROLES.includes(value.role)
  );
}

function assertAuthPayload(data, actionLabel) {
  if (!data || typeof data !== 'object') {
    throw new Error(
      `${actionLabel} failed: server returned an unexpected response instead of JSON.`
    );
  }
  if (typeof data.error === 'string' && data.error.trim()) {
    throw new Error(data.error);
  }
  if (typeof data.token !== 'string' || !data.token.trim()) {
    throw new Error(`${actionLabel} failed: authentication token missing in server response.`);
  }
  if (!isValidUserProfile(data.user)) {
    throw new Error(`${actionLabel} failed: user profile or role missing in server response.`);
  }
  return { token: data.token, user: data.user };
}

const AuthContext = createContext(undefined);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [authLoading, setAuthLoading] = useState(false);

  const applySession = useCallback((nextToken, nextUser) => {
    setApiAuthToken(nextToken);
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const login = useCallback(
    async (email, password) => {
      setAuthLoading(true);
      try {
        const res = await apiClient.post('/auth/login', {
          email,
          password,
        });
        const validated = assertAuthPayload(res.data, 'Sign In');
        applySession(validated.token, validated.user);
        return validated.user;
      } catch (err) {
        throw new Error(extractApiError(err) || 'Login failed.');
      } finally {
        setAuthLoading(false);
      }
    },
    [applySession]
  );

  const register = useCallback(
    async (payload) => {
      setAuthLoading(true);
      try {
        const res = await apiClient.post('/auth/register', payload);
        const validated = assertAuthPayload(res.data, 'Create Account');
        applySession(validated.token, validated.user);
        return validated.user;
      } catch (err) {
        throw new Error(extractApiError(err) || 'Registration failed.');
      } finally {
        setAuthLoading(false);
      }
    },
    [applySession]
  );

  const adminSignup = useCallback(
    async (payload) => {
      setAuthLoading(true);
      try {
        const res = await apiClient.post('/auth/admin/signup', payload);
        const validated = assertAuthPayload(res.data, 'Admin Signup');
        if (validated.user.role !== 'admin') {
          throw new Error('Admin signup failed: server did not assign admin role.');
        }
        applySession(validated.token, validated.user);
        return validated.user;
      } catch (err) {
        throw new Error(extractApiError(err) || 'Admin signup failed.');
      } finally {
        setAuthLoading(false);
      }
    },
    [applySession]
  );

  const adminLogin = useCallback(
    async (email, password) => {
      setAuthLoading(true);
      try {
        const res = await apiClient.post('/auth/admin/login', { email, password });
        const validated = assertAuthPayload(res.data, 'Admin Login');
        if (validated.user.role !== 'admin') {
          throw new Error('Access denied: this account is not an administrator.');
        }
        applySession(validated.token, validated.user);
        return validated.user;
      } catch (err) {
        throw new Error(extractApiError(err) || 'Admin login failed.');
      } finally {
        setAuthLoading(false);
      }
    },
    [applySession]
  );

  const bootstrapAdmin = useCallback(
    async (payload) => {
      setAuthLoading(true);
      try {
        const res = await apiClient.post('/auth/bootstrap-admin', payload);
        const validated = assertAuthPayload(res.data, 'Admin Setup');
        applySession(validated.token, validated.user);
        return validated.user;
      } catch (err) {
        throw new Error(extractApiError(err) || 'Admin bootstrap failed.');
      } finally {
        setAuthLoading(false);
      }
    },
    [applySession]
  );

  const startDemoSession = useCallback(
    async (role) => {
      setAuthLoading(true);
      try {
        const res = await apiClient.post('/auth/demo-session', { role });
        const validated = assertAuthPayload(res.data, 'Demo Sign In');
        applySession(validated.token, validated.user);
        return validated.user;
      } catch (err) {
        throw new Error(extractApiError(err) || 'Demo sign-in failed.');
      } finally {
        setAuthLoading(false);
      }
    },
    [applySession]
  );

  const refreshUser = useCallback(async () => {
    if (!token) return;
    try {
      const res = await apiClient.get('/auth/me');
      if (isValidUserProfile(res.data?.user)) {
        setUser(res.data.user);
      }
    } catch {
      // Keep existing state on transient network failure
    }
  }, [token]);

  const updateWalletBalanceLocal = useCallback((balance) => {
    setUser((prev) => (prev ? { ...prev, walletBalance: balance } : prev));
  }, []);

  const logout = useCallback(() => {
    setApiAuthToken(null);
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(user && user.role && token),
        authLoading,
        login,
        register,
        adminSignup,
        adminLogin,
        bootstrapAdmin,
        startDemoSession,
        refreshUser,
        updateWalletBalanceLocal,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

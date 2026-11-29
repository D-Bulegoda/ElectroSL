import { useCallback, useEffect, useState } from 'react';
import { AuthContext } from './contexts';

const readInitialAuthState = () => {
  try {
    const storedToken = localStorage.getItem('token') || localStorage.getItem('jwt');
    const storedRole = localStorage.getItem('role');
    const storedUser = localStorage.getItem('user');

    if (storedToken) {
      let parsedUser = null;
      if (storedUser) {
        parsedUser = JSON.parse(storedUser);
      } else if (storedRole) {
        parsedUser = { role: storedRole };
      }
      return { token: storedToken, role: storedRole, user: parsedUser };
    }
  } catch (e) {
    console.error('Failed to restore auth session from localStorage:', e);
  }
  return { token: null, role: null, user: null };
};

export const AuthProvider = ({ children }) => {
  const [initial] = useState(readInitialAuthState);
  const [user, setUser] = useState(initial.user);
  const [token, setToken] = useState(initial.token);
  const [role, setRole] = useState(initial.role);
  const loading = false;

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('jwt');
    localStorage.removeItem('role');
    localStorage.removeItem('user');

    setToken(null);
    setRole(null);
    setUser(null);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      logout();
    };

    window.addEventListener('electrosl:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('electrosl:unauthorized', handleUnauthorized);
  }, [logout]);

  const login = (authToken, userData) => {
    const userRole = userData?.role || 'Customer';
    localStorage.setItem('token', authToken);
    localStorage.setItem('jwt', authToken);
    localStorage.setItem('role', userRole);
    localStorage.setItem('user', JSON.stringify(userData));

    setToken(authToken);
    setRole(userRole);
    setUser(userData);
  };

  const value = {
    user,
    token,
    role,
    isAuthenticated: Boolean(token && user),
    loading,
    login,
    logout,
    setUser,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

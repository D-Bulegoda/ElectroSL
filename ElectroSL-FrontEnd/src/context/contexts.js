import { createContext } from 'react';

export const AuthContext = createContext({
  user: null,
  token: null,
  role: null,
  isAuthenticated: false,
  loading: true,
  login: () => {},
  logout: () => {},
  setUser: () => {},
});

export const SignalRContext = createContext();

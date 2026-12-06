import { createContext, useContext, useEffect, useRef, useState } from 'react';
import api, { getAccessToken, setAccessToken } from '../services/api';
import { createSocket } from '../services/socket';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const socketRef = useRef(null);

  const completeLogin = (session) => {
    setAccessToken(session.accessToken);
    setUser(session.user);
  };

  useEffect(() => {
    api.post('/auth/refresh')
      .then(({ data }) => completeLogin(data.data))
      .catch(() => { setAccessToken(''); setUser(null); })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (user) {
      socketRef.current?.disconnect();
      socketRef.current = createSocket(getAccessToken());
      socketRef.current.connect();
    }
    return () => socketRef.current?.disconnect();
  }, [user]);

  const login = async (credentials) => {
    const { data } = await api.post('/auth/login', credentials);
    completeLogin(data.data);
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    completeLogin(data.data);
  };

  const logout = async () => {
    await api.post('/auth/logout').catch(() => {});
    setAccessToken('');
    setUser(null);
  };

  const refreshProfile = async () => {
    const { data } = await api.get('/users/me');
    setUser(data.data.user);
  };

  const updateProfile = async (payload) => {
    const { data } = await api.patch('/users/me', payload);
    setUser(data.data.user);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshProfile, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

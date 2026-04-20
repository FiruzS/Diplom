import React, { createContext, useContext, useState, useEffect } from 'react';
import { login as loginApi, getCurrentUser } from '../services/api';

const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Проверяем наличие сохранённой сессии
    const token = localStorage.getItem('token');
    if (token) {
      loadUser();
    } else {
      setLoading(false);
    }
  }, []);

  const loadUser = async () => {
    try {
      const response = await getCurrentUser();
      setUser(response.data.user);
      setError(null);
    } catch (err) {
      console.error('Ошибка загрузки пользователя:', err);
      localStorage.removeItem('token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const login = async (username, password) => {
    try {
      setError(null);
      const response = await loginApi({ username, password });
      const { token, user } = response.data;
      
      localStorage.setItem('token', token);
      setUser(user);
      return { success: true };
    } catch (err) {
      const message = err.response?.data?.error || 'Ошибка входа';
      setError(message);
      return { success: false, error: message };
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
    setError(null);
  };

  // Проверка прав доступа
  const hasPermission = (permission) => {
    if (!user) return false;
    
    const permissions = {
      admin: ['create', 'read', 'update', 'delete', 'manage_users', 'manage_maintenance', 'view_reports', 'view_equipment', 'view_maintenance', 'manage_budget'],
      manager: ['read', 'view_equipment', 'view_maintenance', 'view_reports', 'manage_budget'],
      technician: ['read', 'manage_maintenance', 'view_maintenance', 'view_equipment'],
      super_technician: ['read', 'manage_maintenance', 'view_maintenance', 'view_equipment', 'view_all_tasks', 'manage_all_tasks', 'manage_budget'],
      viewer: ['read', 'view_equipment', 'view_maintenance']
    };
    
    return permissions[user.role]?.includes(permission) || false;
  };

  // Проверка роли
  const hasRole = (...roles) => {
    return user && roles.includes(user.role);
  };

  const value = {
    user,
    loading,
    error,
    login,
    logout,
    hasPermission,
    hasRole,
    isAuthenticated: !!user
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;

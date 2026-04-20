import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor для добавления токена авторизации к каждому запросу
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    console.log('\n📋 [API Interceptor] Токен найден:', token ? '✅ ДА' : '❌ НЕТ');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
      console.log('✅ [API Interceptor] Токен добавлен в заголовок');
      console.log('📤 [API Interceptor] Запрос:', config.method.toUpperCase(), config.url);
    } else {
      console.warn('⚠️ [API Interceptor] Токен НЕ найден в localStorage');
    }
    return config;
  },
  (error) => {
    console.error('❌ [API Interceptor] Ошибка:', error);
    return Promise.reject(error);
  }
);

// Оборудование
export const getEquipment = (params) => api.get('/equipment', { params });
export const getEquipmentById = (id) => api.get(`/equipment/${id}`);
export const createEquipment = (data) => api.post('/equipment', data);
export const updateEquipment = (id, data) => api.put(`/equipment/${id}`, data);
export const deleteEquipment = (id) => api.delete(`/equipment/${id}`);
export const getEquipmentStats = () => api.get('/equipment/stats/status');
export const getFaultyParts = (id) => api.get(`/equipment/${id}/faulty-parts`);

// Категории
export const getCategories = () => api.get('/categories');
export const createCategory = (data) => api.post('/categories', data);
export const updateCategory = (id, data) => api.put(`/categories/${id}`, data);
export const deleteCategory = (id) => api.delete(`/categories/${id}`);

// Обслуживание
export const getMaintenance = (params) => api.get('/maintenance', { params });
export const getMaintenanceById = (id) => api.get(`/maintenance/${id}`);
export const createMaintenance = (data) => api.post('/maintenance', data);
export const updateMaintenance = (id, data) => api.put(`/maintenance/${id}`, data);
export const deleteMaintenance = (id) => api.delete(`/maintenance/${id}`);

// Отчёты
export const getDashboardData = () => api.get('/reports/dashboard');
export const getValueReport = () => api.get('/reports/value');
export const getMaintenanceReport = (params) => api.get('/reports/maintenance', { params });

// Пользователи и авторизация
export const login = (credentials) => api.post('/users/login', credentials);
export const getCurrentUser = () => api.get('/users/me');
export const getUsers = () => api.get('/users');
export const createUser = (data) => api.post('/users', data);
export const updateUser = (id, data) => api.put(`/users/${id}`, data);
export const deleteUser = (id) => api.delete(`/users/${id}`);
export const getRoles = () => api.get('/users/roles/list');

// Обслуживание - просроченное и плановое
export const getPendingMaintenance = () => api.get('/maintenance/pending/overdue');
export const checkMaintenance = () => api.post('/maintenance/check');
export const getMaintenanceStats = () => api.get('/maintenance/stats/summary');

// Бюджет и финансы
export const getBudget = () => api.get('/budget');
export const getBudgetStats = () => api.get('/budget/stats');
export const getBudgetTransactions = (params) => api.get('/budget/transactions', { params });
export const addTransaction = (data) => api.post('/budget/transaction', data);
export const deleteTransaction = (id) => api.delete(`/budget/transaction/${id}`);
export const getBudgetYears = () => api.get('/budget/years');

// Запросы на обслуживание (для workflow менеджер→техник)
export const getMaintenanceRequests = (params) => api.get('/maintenance-requests', { params });
export const getPendingMaintenanceRequests = () => api.get('/maintenance-requests/pending');
export const getRejectedMaintenanceRequests = () => api.get('/maintenance-requests/rejected');
export const getMyMaintenanceTasks = () => api.get('/maintenance-requests/my-tasks');
export const createMaintenanceRequest = (data) => api.post('/maintenance-requests', data);
export const approveMaintenanceRequest = (id, data) => api.post(`/maintenance-requests/${id}/approve`, data);
export const rejectMaintenanceRequest = (id, data) => api.post(`/maintenance-requests/${id}/reject`, data);
export const deleteMaintenanceRequest = (id) => api.delete(`/maintenance-requests/${id}`);
export const startMaintenanceRequest = (id) => api.post(`/maintenance-requests/${id}/start`);
export const completeMaintenanceRequest = (id, data) => api.post(`/maintenance-requests/${id}/complete`, data);

// Запросы на ремонт (для workflow админ→техник→менеджер)
export const getRepairRequests = (params) => api.get('/repair-requests', { params });
export const createRepairRequest = (data) => api.post('/repair-requests', data);
export const createRepairRequestWithEstimate = (data) => api.post('/repair-requests/with-estimate', data);
export const assignTechnicianToRepair = (id, data) => api.post(`/repair-requests/${id}/assign`, data);

// Получить список техников
export const getTechnicians = () => api.get('/equipment/utils/technicians');

// ТО частей оборудования
export const startPartMaintenance = (equipmentId, partId) => 
  api.post(`/equipment/${equipmentId}/assembly-parts/${partId}/maintenance-start`);
export const finishPartMaintenance = (equipmentId, partId, data) => 
  api.post(`/equipment/${equipmentId}/assembly-parts/${partId}/maintenance-finish`, data);
export const completePartMaintenance = (equipmentId, partId, data) => 
  api.post(`/equipment/${equipmentId}/assembly-parts/${partId}/maintenance-complete`, data);

// Отправка сообщения о поломке
export const sendFailureMessage = (id) => api.post(`/equipment/${id}/send-failure-message`);

// Отправка уведомления технику о проверке оборудования
export const notifyTechnicianInspection = (id) => api.post(`/equipment/${id}/notify-technician-inspection`);

// Запрос средств у менеджера
export const requestFunds = (data) => api.post('/equipment/request-funds', data);

// Уведомления
export const getNotifications = () => api.get('/notifications');
export const getUnreadNotifications = () => api.get('/notifications/unread');
export const getTypeNotifications = (type) => api.get(`/notifications/type/${type}`);
export const markNotificationAsRead = (id) => api.patch(`/notifications/${id}/read`);
export const markAllNotificationsAsRead = () => api.patch('/notifications/mark-all-read');
export const sendToSuperTechnician = (notificationId) => api.post(`/notifications/${notificationId}/send-to-super-technician`);

// Интерцептор для добавления токена авторизации
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;

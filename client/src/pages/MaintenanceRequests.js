import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Button,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Alert,
  CircularProgress,
  Badge,
} from '@mui/material';
import {
  CheckCircle as CheckCircleIcon,
  Cancel as CancelIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material';
import {
  getMaintenanceRequests,
  approveMaintenanceRequest,
  rejectMaintenanceRequest,
  deleteMaintenanceRequest,
  getUsers,
} from '../services/api';
import { format } from 'date-fns';
import { useAuth } from '../contexts/AuthContext';

function MaintenanceRequests() {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogType, setDialogType] = useState(''); // 'approve' или 'reject'
  const [formData, setFormData] = useState({
    assignedTo: '',
    estimatedCost: '',
  });

  const isManager = user?.role === 'manager';
  const isTechnician = user?.role === 'technician';
  const isAdmin = user?.role === 'admin';
  const isSuperTechnician = user?.role === 'super_technician';
  const canApprove = isManager || isAdmin || isSuperTechnician;

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 10000); // Обновление каждые 10 сек
    return () => clearInterval(interval);
  }, []);

  const loadData = async () => {
    try {
      console.log('Загрузка запросов на обслуживание для роли:', user?.role);
      
      let url = '/api/maintenance-requests';
      
      if (isAdmin) {
        url = '/api/maintenance-requests/for-manager';
      } else if (isManager) {
        url = '/api/maintenance-requests/for-manager';
      } else if (isTechnician) {
        url = '/api/maintenance-requests/for-technician';
      } else if (isSuperTechnician) {
        url = '/api/maintenance-requests/for-super-technician';
      } else {
        console.log('У пользователя нет подходящей роли для просмотра запросов на обслуживание');
        return [];
      }
      
      console.log('Запрашиваем запросы на обслуживание по адресу:', url);
      
      const [requestsRes, usersRes] = await Promise.all([
        fetch(url, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'application/json',
          },
        }),
        getUsers(),
      ]);
      
      console.log('Статус ответа от сервера:', requestsRes.status);
      
      if (!requestsRes.ok) {
        const responseText = await requestsRes.text();
        console.error('Текст ошибки:', responseText.substring(0, 500));
        
        if (requestsRes.status === 403) {
          console.log('Доступ запрещен для:', url);
          setRequests([]);
        } else {
          throw new Error(responseText || 'Ошибка при получении данных');
        }
      } else {
        const requestsData = await requestsRes.json();
        console.log('📊 ПОЛУЧЕНЫ ДАННЫЕ С СЕРВЕРА:');
        console.log('Количество:', requestsData.length);
        console.log('Роль:', user?.role);
        console.log('URL:', url);
        if (requestsData.length > 0) {
          console.log('Первый запрос:');
          console.log('  _id:', requestsData[0]._id);
          console.log('  status:', requestsData[0].status);
          console.log('  assignedTo:', requestsData[0].assignedTo);
          console.log('  equipment:', requestsData[0].equipment?.name);
        }
        setRequests(requestsData);
        console.log('Получены запросы на обслуживание:', requestsData.length, 'шт.');
      }
      
      // Фильтруем только техников
      const techs = (usersRes.data || []).filter(u => u.role === 'technician');
      setTechnicians(techs);
      setError(null);
    } catch (err) {
      setError('Ошибка загрузки данных');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (request, type) => {
    console.log('=== ОТКРЫТИЕ ДИАЛОГА ===');
    console.log('request:', request);
    console.log('request.assignedTo:', request.assignedTo);
    console.log('request.assignedTo?.fullName:', request.assignedTo?.fullName);
    
    setSelectedRequest(request);
    setDialogType(type);
    setFormData({
      assignedTo: '',
      estimatedCost: request.estimatedCost?.toString() || '',
    });
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setSelectedRequest(null);
  };

  const handleApprove = async () => {
    try {
      // Супер-техник назначает техника и сумму — запрос идёт менеджеру
      if (isSuperTechnician) {
        if (!formData.assignedTo) {
          setError('Выберите техника');
          return;
        }
        if (!formData.estimatedCost || parseFloat(formData.estimatedCost) <= 0) {
          setError('Укажите сумму для ТО');
          return;
        }
        // Используем endpoint assign — просто назначаем, не одобряем
        const resp = await fetch(`/api/maintenance-requests/${selectedRequest._id}/assign`, {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            estimatedCost: parseFloat(formData.estimatedCost),
            technicianId: formData.assignedTo,
          }),
        });
        if (!resp.ok) {
          const err = await resp.json();
          throw new Error(err.error || 'Ошибка');
        }
        handleCloseDialog();
        await loadData();
        return;
      }
  
      // Менеджер/админ одобряет бюджет
      await approveMaintenanceRequest(selectedRequest._id, {
        estimatedCost: parseFloat(formData.estimatedCost) || selectedRequest.estimatedCost,
      });
      handleCloseDialog();
      await loadData();
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Ошибка при обработке');
    }
  };

  const handleReject = async () => {
    try {
      await rejectMaintenanceRequest(selectedRequest._id, {
        reason: 'Отклонено',
      });
      handleCloseDialog();
      // Загружаем данные заново, чтобы обновить таблицу
      await loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Ошибка при отклонении');
    }
  };

  const handleStartWork = async (requestId) => {
    try {
      setLoading(true);
      const response = await fetch(`/api/maintenance-requests/${requestId}/start`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json',
        },
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Ошибка при начале работы');
      }
      
      await loadData();
      setError(null);
    } catch (err) {
      setError(err.message || 'Ошибка при начале работы');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteWork = async (request) => {
    try {
      setLoading(true);
      // Запрашиваем фактическую стоимость и примечания
      const actualCost = window.prompt(
        `Фактическая стоимость работ (по умолчанию ${request.estimatedCost}):`,
        request.estimatedCost.toString()
      );
      
      if (actualCost === null) return; // Отменено пользователем
      
      const notes = window.prompt('Примечания к работе:', request.notes || '');
      
      const response = await fetch(`/api/maintenance-requests/${request._id}/complete`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          actualCost: parseFloat(actualCost) || request.estimatedCost,
          notes: notes || '',
        }),
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Ошибка при завершении работы');
      }
      
      await loadData();
      setError(null);
    } catch (err) {
      setError(err.message || 'Ошибка при завершении работы');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (request) => {
    if (!window.confirm(`Вы уверены, что хотите удалить запрос на обслуживание для оборудования "${request.equipment?.name}"?`)) {
      return;
    }
    
    try {
      setLoading(true);
      await deleteMaintenanceRequest(request._id);
      await loadData();
      setError(null);
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Ошибка при удалении');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      'Ожидает одобрения': 'warning',
      'Одобрено': 'success',
      'Отклонено': 'error',
      'В процессе': 'info',
      'Завершено': 'default',
    };
    return colors[status] || 'default';
  };

  const pendingCount = requests.filter(r => r.status === 'Ожидает одобрения').length;

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">
          Запросы на обслуживание
          {pendingCount > 0 && (
            <Badge badgeContent={pendingCount} color="error" sx={{ ml: 2 }}>
              <span></span>
            </Badge>
          )}
        </Typography>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Оборудование</TableCell>
              <TableCell>Тип</TableCell>
              <TableCell>Сумма</TableCell>
              <TableCell>Статус</TableCell>
              <TableCell>Описание</TableCell>
              <TableCell>Дата создания</TableCell>
              <TableCell>Назначен</TableCell>
              {isManager || isAdmin ? (
                <TableCell>Видно технику с</TableCell>
              ) : null}
              <TableCell>Действия</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {requests.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} align="center">
                  <Typography color="textSecondary" sx={{ py: 2 }}>
                    {isTechnician 
                      ? 'Нет назначенных задач' 
                      : 'Нет запросов на обслуживание'}
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              requests.map((request) => (
                <TableRow key={request._id}>
                  <TableCell>
                    {request.equipment?.name || 'Неизвестно'}
                    <br />
                    <Typography variant="caption" color="text.secondary">
                      {request.equipment?.inventoryNumber}
                    </Typography>
                  </TableCell>
                  <TableCell>{request.type}</TableCell>
                  <TableCell>{request.estimatedCost?.toLocaleString('ru-RU')} ₽</TableCell>
                  <TableCell>
                    <Chip
                      label={request.status}
                      color={getStatusColor(request.status)}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>{request.description}</TableCell>
                  <TableCell>
                    {format(new Date(request.createdAt), 'dd.MM.yyyy HH:mm')}
                  </TableCell>
                  <TableCell>
                    {request.assignedTo?.fullName || '-'}
                  </TableCell>
                  {(isManager || isAdmin) && (
                    <TableCell>
                      {request.visibleToTechnicianAt ? (
                        <Typography variant="body2">
                          {format(new Date(request.visibleToTechnicianAt), 'dd.MM.yyyy HH:mm')}
                          {new Date(request.visibleToTechnicianAt) > new Date() && (
                            <Chip
                              label={`Через ${Math.ceil((new Date(request.visibleToTechnicianAt) - new Date()) / 60000)} мин`}
                              size="small"
                              color="warning"
                              sx={{ ml: 1 }}
                            />
                          )}
                        </Typography>
                      ) : (
                        '-'
                      )}
                    </TableCell>
                  )}
                  <TableCell>
                    {/* Супер-техник: видит запросы без назначенного техника */}
                    {isSuperTechnician && request.status === 'Ожидает одобрения' && !request.assignedTo && (
                      <Button
                        variant="contained"
                        size="small"
                        color="primary"
                        startIcon={<CheckCircleIcon />}
                        onClick={() => handleOpenDialog(request, 'approve')}
                      >
                        Назначить техника и сумму
                      </Button>
                    )}
                    {isSuperTechnician && request.status === 'Ожидает одобрения' && request.assignedTo && (
                      <Chip label="Ожидает одобрения менеджера" color="warning" size="small" />
                    )}

                    {/* Менеджер/админ: видит запросы где супер-техник уже назначил техника */}
                    {(isManager || isAdmin) && request.status === 'Ожидает одобрения' && request.assignedTo && (
                      <Box display="flex" gap={1}>
                        <Button
                          variant="contained"
                          size="small"
                          color="success"
                          startIcon={<CheckCircleIcon />}
                          onClick={() => handleOpenDialog(request, 'approve')}
                        >
                          Одобрить
                        </Button>
                        <Button
                          variant="outlined"
                          size="small"
                          color="error"
                          startIcon={<CancelIcon />}
                          onClick={() => handleOpenDialog(request, 'reject')}
                        >
                          Отклонить
                        </Button>
                      </Box>
                    )}
                    {(isManager || isAdmin) && request.status === 'Ожидает одобрения' && !request.assignedTo && (
                      <Chip label="Ожидает назначения супер-техника" color="warning" size="small" />
                    )}

                    {/* Менеджер/админ: удалить отклонённые или одобренные */}
                    {(isManager || isAdmin) && (request.status === 'Одобрено' || request.status === 'Отклонено' || request.status === 'Завершено') && (
                      <Button
                        variant="outlined"
                        size="small"
                        color="error"
                        startIcon={<DeleteIcon />}
                        onClick={() => handleDelete(request)}
                      >
                        Удалить
                      </Button>
                    )}

                    {/* Техник: начать и завершить работу */}
                    {isTechnician && request.status === 'Одобрено' && (
                      <>
                        {request.visibleToTechnicianAt && new Date(request.visibleToTechnicianAt) > new Date() ? (
                          <Chip
                            label={`Доступно через ${Math.ceil((new Date(request.visibleToTechnicianAt) - new Date()) / 60000)} мин`}
                            color="warning"
                            size="small"
                          />
                        ) : (
                          <Button
                            variant="contained"
                            size="small"
                            color="primary"
                            onClick={() => handleStartWork(request._id)}
                          >
                            Начать работу
                          </Button>
                        )}
                      </>
                    )}
                    {isTechnician && request.status === 'В процессе' && (
                      <Button
                        variant="contained"
                        size="small"
                        color="success"
                        onClick={() => handleCompleteWork(request)}
                      >
                        Завершить работу
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>
          {dialogType === 'approve'
            ? (isSuperTechnician ? 'Назначить техника и сумму' : 'Одобрить запрос на ТО')
            : 'Отклонить запрос'}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            {/* Супер-техник выбирает техника и сумму */}
            {dialogType === 'approve' && isSuperTechnician && (
              <>
                <Alert severity="info">
                  Запрос пойдёт менеджеру для одобрения бюджета
                </Alert>
                <FormControl fullWidth>
                  <InputLabel>Назначить техника</InputLabel>
                  <Select
                    value={formData.assignedTo}
                    label="Назначить техника"
                    onChange={(e) => setFormData({ ...formData, assignedTo: e.target.value })}
                  >
                    {technicians.map((tech) => (
                      <MenuItem key={tech._id} value={tech._id}>
                        {tech.fullName}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <TextField
                  label="Сумма на ТО (₽)"
                  type="number"
                  value={formData.estimatedCost}
                  onChange={(e) => setFormData({ ...formData, estimatedCost: e.target.value })}
                  fullWidth
                  required
                  inputProps={{ min: 1 }}
                />
              </>
            )}
            {/* Менеджер одобряет бюджет */}
            {dialogType === 'approve' && (isManager || isAdmin) && (
              <>
                <Alert severity="info">
                  Техник: <strong>{selectedRequest?.assignedTo?.fullName}</strong><br/>
                  Сумма: <strong>{selectedRequest?.estimatedCost?.toLocaleString('ru-RU')} ₽</strong>
                </Alert>
                <Typography variant="body2" color="text.secondary">
                  Подтвердите одобрение бюджета для ТО. Средства будут списаны с баланса.
                </Typography>
              </>
            )}
            {dialogType === 'reject' && (
              <Alert severity="warning">Запрос будет отклонён. Статус оборудования сменится на “Списано”.</Alert>
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Отмена</Button>
          <Button
            onClick={dialogType === 'approve' ? handleApprove : handleReject}
            variant="contained"
            color={dialogType === 'approve' ? 'success' : 'error'}
            disabled={dialogType === 'approve' && isSuperTechnician && (!formData.assignedTo || !formData.estimatedCost)}
          >
            {dialogType === 'approve'
              ? (isSuperTechnician ? 'Назначить' : 'Одобрить')
              : 'Отклонить'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default MaintenanceRequests;

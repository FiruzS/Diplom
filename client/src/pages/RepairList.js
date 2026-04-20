import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Paper,
  Alert,
  IconButton,
  Tooltip
} from '@mui/material';
import {
  Delete as DeleteIcon
} from '@mui/icons-material';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';

function RepairList() {
  const { user } = useAuth();
  const isSuperTechnician = user?.role === 'super_technician';
  
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [fundsDialogOpen, setFundsDialogOpen] = useState(false);
  const [estimatedCost, setEstimatedCost] = useState('');
  const [description, setDescription] = useState('');

  // Загрузка запросов на ремонт
  const loadRequests = async () => {
    try {
      setLoading(true);
      setError(null);
      
      console.log('=== ЗАГРУЗКА ЗАПРОСОВ НА РЕМОНТ (СУПЕР-ТЕХНИК) ===');
      console.log('Роль:', user?.role);
      
      const response = await api.get('/repair-requests/for-super-technician');
      console.log('Получено запросов:', response.data.length);
      response.data.forEach(req => {
        console.log('Запрос:', {
          ID: req._id,
          Оборудование: req.equipment?.name,
          Статус: req.status,
          Стоимость: req.estimatedCost
        });
      });
      
      setRequests(response.data);
    } catch (err) {
      console.error('Ошибка загрузки запросов:', err);
      setError('Не удалось загрузить запросы на ремонт');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isSuperTechnician) {
      loadRequests();
    }
    
    // Автоматическая перезагрузка при возврате на страницу
    const handleFocus = () => {
      console.log('Страница в фокусе - перезагружаем список');
      loadRequests();
    };
    
    window.addEventListener('focus', handleFocus);
    
    return () => {
      window.removeEventListener('focus', handleFocus);
    };
  }, [isSuperTechnician]);

  // Начать проверку
  const handleStartCheck = async (id) => {
    try {
      console.log('НАЧАЛО ПРОВЕРКИ:', id);
      await api.post(`/repair-requests/${id}/start-check`);
      alert('✅ Проверка начата! Теперь вы можете запросить средства.');
      loadRequests();
    } catch (err) {
      console.error('Ошибка начала проверки:', err);
      alert('Ошибка: ' + (err.response?.data?.error || err.message));
    }
  };

  // Открыть диалог запроса средств
  const handleOpenFundsDialog = (request) => {
    setSelectedRequest(request);
    setEstimatedCost('');
    setDescription('');
    setFundsDialogOpen(true);
  };

  // Запросить средства у менеджера
  const handleRequestFunds = async () => {
    try {
      if (!selectedRequest) return;
      
      console.log('ЗАПРОС СРЕДСТВ:', {
        requestId: selectedRequest._id,
        estimatedCost,
        description
      });
      
      await api.post(`/repair-requests/${selectedRequest._id}/request-funds`, {
        estimatedCost: parseFloat(estimatedCost),
        description
      });
      
      alert('✅ Средства запрошены! Ожидайте одобрения менеджера.');
      setFundsDialogOpen(false);
      setSelectedRequest(null);
      loadRequests();
    } catch (err) {
      console.error('Ошибка запроса средств:', err);
      alert('Ошибка: ' + (err.response?.data?.error || err.message));
    }
  };

  // Завершить ремонт
  const handleCompleteRepair = async (id) => {
    try {
      console.log('ЗАВЕРШЕНИЕ РЕМОНТА:', id);
      
      if (!window.confirm('Вы уверены что хотите завершить ремонт? Оборудование будет переведено в "В работе".')) {
        return;
      }
      
      await api.post(`/repair-requests/${id}/complete`);
      alert('✅ Ремонт завершен! Оборудование переведено в "В работе".');
      loadRequests();
    } catch (err) {
      console.error('Ошибка завершения ремонта:', err);
      alert('Ошибка: ' + (err.response?.data?.error || err.message));
    }
  };

  // Удалить запрос на ремонт
  const handleDeleteRequest = async (id) => {
    try {
      console.log('УДАЛЕНИЕ ЗАПРОСА:', id);
      
      if (!window.confirm('Вы уверены что хотите удалить этот запрос на ремонт? Это действие нельзя отменить.')) {
        return;
      }
      
      await api.delete(`/repair-requests/${id}`);
      alert('✅ Запрос на ремонт удален!');
      loadRequests();
    } catch (err) {
      console.error('Ошибка удаления запроса:', err);
      alert('Ошибка: ' + (err.response?.data?.error || err.message));
    }
  };

  // Получение цвета для статуса
  const getStatusColor = (status) => {
    const colors = {
      'Ожидает проверки': 'default',
      'На проверке': 'warning',
      'Ожидает одобрения': 'info',
      'Одобрено': 'success',
      'Завершено': 'success'
    };
    return colors[status] || 'default';
  };

  if (!isSuperTechnician) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error">
          Доступ запрещен. Эта страница только для супер-техников.
        </Alert>
      </Box>
    );
  }

  if (loading) {
    return (
      <Box sx={{ p: 3, textAlign: 'center' }}>
        <Typography>Загрузка запросов...</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>
        Ремонт оборудования
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Оборудование</TableCell>
              <TableCell>Инв. номер</TableCell>
              <TableCell>Часть</TableCell>
              <TableCell>Статус</TableCell>
              <TableCell>Стоимость</TableCell>
              <TableCell align="right">Действия</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {requests.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} align="center">
                  <Typography variant="body2" color="textSecondary">
                    Нет запросов на ремонт
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              requests.map((request) => (
                <TableRow key={request._id}>
                  <TableCell>{request.equipment?.name || 'Неизвестно'}</TableCell>
                  <TableCell>{request.equipment?.inventoryNumber || '-'}</TableCell>
                  <TableCell>{request.partName || 'Всё оборудование'}</TableCell>
                  <TableCell>
                    <Chip
                      label={request.status}
                      color={getStatusColor(request.status)}
                    />
                  </TableCell>
                  <TableCell>
                    {request.estimatedCost ? `${request.estimatedCost} ₽` : '-'}
                  </TableCell>
                  <TableCell align="right">
                    {request.status === 'Ожидает проверки' && (
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => handleStartCheck(request._id)}
                      >
                        Начать проверку
                      </Button>
                    )}
                    
                    {request.status === 'На проверке' && (
                      <Button
                        size="small"
                        variant="contained"
                        color="primary"
                        onClick={() => handleOpenFundsDialog(request)}
                      >
                        Запросить средства
                      </Button>
                    )}
                    
                    {request.status === 'Одобрено' && (
                      <Button
                        size="small"
                        variant="contained"
                        color="success"
                        onClick={() => handleCompleteRepair(request._id)}
                      >
                        Завершить ремонт
                      </Button>
                    )}
                    
                    {/* Кнопка удаления доступна для всех статусов кроме "Завершено" */}
                    {request.status !== 'Завершено' && (
                      <Tooltip title="Удалить запрос">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => handleDeleteRequest(request._id)}
                          sx={{ ml: 1 }}
                        >
                          <DeleteIcon />
                        </IconButton>
                      </Tooltip>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Диалог запроса средств */}
      <Dialog open={fundsDialogOpen} onClose={() => setFundsDialogOpen(false)}>
        <DialogTitle>Запрос средств на ремонт</DialogTitle>
        <DialogContent sx={{ minWidth: 400 }}>
          {selectedRequest && (
            <Box sx={{ mb: 2 }}>
              <Typography variant="body2" color="textSecondary">
                Оборудование: {selectedRequest.equipment?.name}
              </Typography>
              <Typography variant="body2" color="textSecondary">
                Часть: {selectedRequest.partName || 'Всё оборудование'}
              </Typography>
            </Box>
          )}
          
          <TextField
            autoFocus
            margin="dense"
            label="Сумма (₽)"
            type="number"
            fullWidth
            value={estimatedCost}
            onChange={(e) => setEstimatedCost(e.target.value)}
            required
          />
          
          <TextField
            margin="dense"
            label="Описание работ"
            multiline
            rows={3}
            fullWidth
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFundsDialogOpen(false)}>
            Отмена
          </Button>
          <Button 
            onClick={handleRequestFunds} 
            color="primary" 
            variant="contained"
            disabled={!estimatedCost || !description}
          >
            Запросить
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default RepairList;

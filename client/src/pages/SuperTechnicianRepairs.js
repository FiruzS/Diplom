import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Button,
  CircularProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
} from '@mui/material';
import {
  Build as BuildIcon,
  Warning as WarningIcon,
  Refresh as RefreshIcon,
  CheckCircle as CheckCircleIcon,
  Search as SearchIcon,
  AttachMoney as MoneyIcon,
  Done as DoneIcon,
} from '@mui/icons-material';
import api from '../services/api';
import { useNavigate } from 'react-router-dom';

function SuperTechnicianRepairs() {
  const navigate = useNavigate();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Диалог запроса денег
  const [fundsDialogOpen, setFundsDialogOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [requestedAmount, setRequestedAmount] = useState('');
  const [repairDescription, setRepairDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Загрузка задач на ремонт для супер-техника
  const loadTasks = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Получаем уведомления типа repair_task для супер-техника
      const response = await api.get('/notifications/type/repair_task');
      
      // Фильтруем - НЕ показываем завершённые задачи (status: completed)
      const activeTasks = (response.data || []).filter(
        task => task.data?.status !== 'completed'
      );
      setTasks(activeTasks);
      
    } catch (err) {
      console.error('Ошибка загрузки задач:', err);
      setError('Ошибка загрузки задач на ремонт');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
  }, []);

  // Начать проверку поломки
  const handleStartCheck = async (task) => {
    try {
      // Обновляем статус задачи
      await api.patch(`/notifications/${task._id}`, {
        data: {
          ...task.data,
          status: 'checking',
          checkStartedAt: new Date().toISOString()
        }
      });
      
      alert('✅ Проверка поломки начата');
      loadTasks();
    } catch (err) {
      alert('❌ Ошибка: ' + (err.response?.data?.error || err.message));
    }
  };

  // Открыть диалог запроса денег
  const handleOpenFundsDialog = (task) => {
    setSelectedTask(task);
    setRequestedAmount('');
    setRepairDescription('');
    setFundsDialogOpen(true);
  };

  // Закрыть диалог
  const handleCloseFundsDialog = () => {
    setFundsDialogOpen(false);
    setSelectedTask(null);
    setRequestedAmount('');
    setRepairDescription('');
  };

  // Запросить деньги у менеджера
  const handleRequestFunds = async () => {
    if (!requestedAmount || parseFloat(requestedAmount) <= 0) {
      alert('Укажите сумму');
      return;
    }

    try {
      setSubmitting(true);
      
      // Создаём уведомление для менеджера
      await api.post('/notifications', {
        title: '💰 Запрос на ремонт',
        message: `Супер-техник запрашивает ${requestedAmount} ₽ для ремонта оборудования "${selectedTask.data?.equipmentName}" (${selectedTask.data?.inventoryNumber}). ${selectedTask.data?.partName ? `Сломана деталь: ${selectedTask.data?.partName}.` : ''} ${repairDescription ? `Описание: ${repairDescription}` : ''}`,
        type: 'warning',
        priority: 'high',
        recipientRole: 'manager',
        equipment: selectedTask.data?.equipmentId,
        data: {
          notificationType: 'repair_funds_request',
          inventoryNumber: selectedTask.data?.inventoryNumber,
          equipmentId: selectedTask.data?.equipmentId,
          equipmentName: selectedTask.data?.equipmentName,
          partName: selectedTask.data?.partName,
          requestedAmount: parseFloat(requestedAmount),
          repairDescription: repairDescription,
          originalTaskId: selectedTask._id,
          requestedAt: new Date().toISOString()
        }
      });
      
      // Обновляем статус задачи супер-техника
      await api.patch(`/notifications/${selectedTask._id}`, {
        data: {
          ...selectedTask.data,
          status: 'waiting_approval',
          requestedAmount: parseFloat(requestedAmount),
          fundsRequestedAt: new Date().toISOString()
        }
      });
      
      alert('✅ Запрос на ремонт отправлен менеджеру!');
      handleCloseFundsDialog();
      loadTasks();
      
    } catch (err) {
      alert('❌ Ошибка: ' + (err.response?.data?.error || err.message));
    } finally {
      setSubmitting(false);
    }
  };

  // Завершить ремонт
  const handleCompleteRepair = async (task) => {
    if (!window.confirm('Вы уверены что ремонт завершён?')) return;
    
    try {
      console.log('🔧 Завершение ремонта, данные задачи:', task.data);
      console.log('🔧 partName:', task.data?.partName);
      console.log('🔧 equipmentId:', task.data?.equipmentId);
      
      // Обновляем статус оборудования на "В работе"
      if (task.data?.equipmentId) {
        await api.put(`/equipment/${task.data.equipmentId}`, {
          status: 'В работе'
        });
        console.log('✅ Статус оборудования обновлён на "В работе"');
      }
      
      // Удаляем уведомление о задаче (ремонт завершён - задача больше не нужна)
      await api.delete(`/notifications/${task._id}`);
      
      // Восстанавливаем статус деталей на ОК
      if (task.data?.equipmentId) {
        try {
          const equipmentRes = await api.get(`/equipment/${task.data.equipmentId}`);
          const equipment = equipmentRes.data;
          const brokenParts = equipment.assemblyParts?.filter(p => p.status === 'Сломана' || p.isFaulty);
          
          for (const part of (brokenParts || [])) {
            // Если есть имя детали - обновляем только её, иначе - все сломанные
            if (!task.data?.partName || part.name === task.data.partName) {
              await api.put(`/equipment/${task.data.equipmentId}/assembly-parts/${part._id}`, {
                status: 'ОК'
              });
              console.log('✅ Деталь "' + part.name + '" возвращена в статус ОК');
            }
          }
        } catch (e) {
          console.error('Ошибка обновления статуса деталей:', e);
        }
      }
      
      alert('✅ Ремонт завершён! Оборудование возвращено в работу.');
      loadTasks();
      
    } catch (err) {
      alert('❌ Ошибка: ' + (err.response?.data?.error || err.message));
    }
  };

  // Перейти к оборудованию
  const handleViewEquipment = (equipmentId) => {
    if (equipmentId) {
      navigate(`/equipment/${equipmentId}/3d`);
    }
  };

  // Форматирование даты
  const formatDate = (dateString) => {
    if (!dateString) return '—';
    return new Date(dateString).toLocaleString('ru-RU');
  };

  // Получить статус задачи
  const getTaskStatus = (task) => {
    const status = task.data?.status;
    if (status === 'approved') return { label: 'Одобрено ✅', color: 'success' };
    if (status === 'waiting_approval') return { label: 'Ожидает одобрения', color: 'warning' };
    if (status === 'checking') return { label: 'На проверке', color: 'info' };
    return { label: 'Новая', color: 'error' };
  };

  // Получить доступные действия для задачи
  const getTaskActions = (task) => {
    const status = task.data?.status;
    
    // Если одобрено - можно завершить ремонт
    if (status === 'approved') {
      return (
        <Button
          size="small"
          variant="contained"
          color="success"
          startIcon={<DoneIcon />}
          onClick={() => handleCompleteRepair(task)}
        >
          Завершить ремонт
        </Button>
      );
    }
    
    // Если ожидает одобрения - только просмотр
    if (status === 'waiting_approval') {
      return (
        <Chip label="Ожидает менеджера..." color="warning" size="small" />
      );
    }
    
    // Если на проверке - можно запросить деньги
    if (status === 'checking') {
      return (
        <Button
          size="small"
          variant="contained"
          color="warning"
          startIcon={<MoneyIcon />}
          onClick={() => handleOpenFundsDialog(task)}
        >
          Запросить деньги
        </Button>
      );
    }
    
    // Новая задача - начать проверку
    return (
      <Button
        size="small"
        variant="contained"
        color="primary"
        startIcon={<SearchIcon />}
        onClick={() => handleStartCheck(task)}
      >
        Начать проверку
      </Button>
    );
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Paper sx={{ p: 3, mb: 3 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
          <Typography variant="h5" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <BuildIcon color="warning" />
            Задачи на ремонт
          </Typography>
          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={loadTasks}
          >
            Обновить
          </Button>
        </Box>

        {/* Инструкция */}
        <Alert severity="info" sx={{ mb: 2 }}>
          <strong>Порядок работы:</strong> Проверить поломку → Запросить деньги у менеджера → Дождаться одобрения → Завершить ремонт
        </Alert>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {tasks.length === 0 ? (
          <Alert severity="success" icon={<CheckCircleIcon />}>
            Нет активных задач на ремонт. Все оборудование в порядке!
          </Alert>
        ) : (
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Оборудование</TableCell>
                  <TableCell>Инв. номер</TableCell>
                  <TableCell>Сломанная деталь</TableCell>
                  <TableCell>Получено</TableCell>
                  <TableCell align="center">Статус</TableCell>
                  <TableCell align="center">Действия</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {tasks.map((task) => {
                  const taskStatus = getTaskStatus(task);
                  
                  return (
                    <TableRow 
                      key={task._id}
                      sx={{
                        bgcolor: taskStatus.color === 'success' ? '#e8f5e9' :
                                 taskStatus.color === 'warning' ? '#fff3e0' :
                                 taskStatus.color === 'info' ? '#e3f2fd' : '#ffebee',
                        '&:hover': { bgcolor: '#f5f5f5' }
                      }}
                    >
                      <TableCell>
                        <Box display="flex" alignItems="center" gap={1}>
                          <WarningIcon color="error" fontSize="small" />
                          <Typography fontWeight="medium">
                            {task.data?.equipmentName || task.title}
                          </Typography>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Chip 
                          label={task.data?.inventoryNumber || '—'} 
                          size="small" 
                          color="primary"
                          variant="outlined"
                          onClick={() => handleViewEquipment(task.data?.equipmentId)}
                          sx={{ cursor: 'pointer' }}
                        />
                      </TableCell>
                      <TableCell>
                        {task.data?.partName ? (
                          <Chip 
                            label={task.data.partName} 
                            size="small" 
                            color="error"
                            icon={<WarningIcon />}
                          />
                        ) : (
                          <Typography color="text.secondary">—</Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {formatDate(task.createdAt)}
                        </Typography>
                      </TableCell>
                      <TableCell align="center">
                        <Chip
                          label={taskStatus.label}
                          color={taskStatus.color}
                          size="small"
                        />
                        {task.data?.requestedAmount && (
                          <Typography variant="caption" display="block" color="text.secondary">
                            Запрошено: {task.data.requestedAmount} ₽
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell align="center">
                        <Box display="flex" gap={1} justifyContent="center" flexWrap="wrap">
                          {getTaskActions(task)}
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={() => handleViewEquipment(task.data?.equipmentId)}
                          >
                            3D Модель
                          </Button>
                        </Box>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      {/* Диалог запроса денег */}
      <Dialog open={fundsDialogOpen} onClose={handleCloseFundsDialog} maxWidth="sm" fullWidth>
        <DialogTitle>
          <Box display="flex" alignItems="center" gap={1}>
            <MoneyIcon color="warning" />
            Запросить деньги на ремонт
          </Box>
        </DialogTitle>
        <DialogContent>
          {selectedTask && (
            <Box sx={{ mb: 3, mt: 1 }}>
              <Alert severity="warning" sx={{ mb: 2 }}>
                <Typography variant="body2">
                  <strong>Оборудование:</strong> {selectedTask.data?.equipmentName}
                </Typography>
                <Typography variant="body2">
                  <strong>Инв. номер:</strong> {selectedTask.data?.inventoryNumber}
                </Typography>
                {selectedTask.data?.partName && (
                  <Typography variant="body2">
                    <strong>Сломанная деталь:</strong> {selectedTask.data?.partName}
                  </Typography>
                )}
              </Alert>
            </Box>
          )}
          
          <TextField
            fullWidth
            type="number"
            label="Сумма на ремонт (₽)"
            value={requestedAmount}
            onChange={(e) => setRequestedAmount(e.target.value)}
            sx={{ mb: 2 }}
            InputProps={{ inputProps: { min: 0 } }}
            required
          />
          
          <TextField
            fullWidth
            multiline
            rows={3}
            label="Описание работ"
            value={repairDescription}
            onChange={(e) => setRepairDescription(e.target.value)}
            placeholder="Опишите что нужно сделать для ремонта..."
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseFundsDialog} color="inherit">
            Отмена
          </Button>
          <Button
            onClick={handleRequestFunds}
            variant="contained"
            color="warning"
            disabled={!requestedAmount || submitting}
            startIcon={submitting ? <CircularProgress size={20} /> : <MoneyIcon />}
          >
            {submitting ? 'Отправка...' : 'Запросить'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default SuperTechnicianRepairs;

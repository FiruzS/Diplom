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
  Cancel as CancelIcon,
  AttachMoney as MoneyIcon,
} from '@mui/icons-material';
import api from '../services/api';

function RepairApproval() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Диалог одобрения/отклонения
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogType, setDialogType] = useState('approve'); // 'approve' или 'reject'
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Загрузка запросов на ремонт
  const loadRequests = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Получаем уведомления типа repair_funds_request для менеджера
      const response = await api.get('/notifications/type/repair_funds_request');
      // Фильтруем только непрочитанные (ожидающие решения)
      const pendingRequests = (response.data || []).filter(req => req.data?.status !== 'processed');
      setRequests(pendingRequests);
      
    } catch (err) {
      console.error('Ошибка загрузки запросов:', err);
      setError('Ошибка загрузки запросов на ремонт');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  // Открыть диалог одобрения
  const handleOpenApproveDialog = (request) => {
    setSelectedRequest(request);
    setDialogType('approve');
    setDialogOpen(true);
  };

  // Открыть диалог отклонения
  const handleOpenRejectDialog = (request) => {
    setSelectedRequest(request);
    setDialogType('reject');
    setRejectReason('');
    setDialogOpen(true);
  };

  // Закрыть диалог
  const handleCloseDialog = () => {
    setDialogOpen(false);
    setSelectedRequest(null);
    setRejectReason('');
  };

  // Одобрить запрос
  const handleApprove = async () => {
    try {
      setSubmitting(true);
      
      // Находим задачу супер-техника и обновляем её статус на "approved"
      const originalTaskId = selectedRequest.data?.originalTaskId;
      if (originalTaskId) {
        await api.patch(`/notifications/${originalTaskId}`, {
          data: {
            status: 'approved',
            approvedAt: new Date().toISOString(),
            approvedAmount: selectedRequest.data?.requestedAmount
          }
        });
      }
      
      // Создаём уведомление для супер-техника
      await api.post('/notifications', {
        title: '✅ Ремонт одобрен',
        message: `Менеджер одобрил ${selectedRequest.data?.requestedAmount} ₽ для ремонта оборудования "${selectedRequest.data?.equipmentName}" (${selectedRequest.data?.inventoryNumber}). Можете приступать к ремонту.`,
        type: 'success',
        priority: 'high',
        recipientRole: 'super_technician',
        equipment: selectedRequest.data?.equipmentId,
        data: {
          notificationType: 'repair_approved',
          inventoryNumber: selectedRequest.data?.inventoryNumber,
          equipmentId: selectedRequest.data?.equipmentId,
          equipmentName: selectedRequest.data?.equipmentName,
          partName: selectedRequest.data?.partName,
          approvedAmount: selectedRequest.data?.requestedAmount,
          approvedAt: new Date().toISOString()
        }
      });
      
      // Списываем деньги из бюджета
      try {
        await api.post('/budget/transaction', {
          type: 'expense',
          amount: selectedRequest.data?.requestedAmount,
          category: 'repair',
          description: `Ремонт оборудования ${selectedRequest.data?.equipmentName} (${selectedRequest.data?.inventoryNumber})${selectedRequest.data?.partName ? `. Деталь: ${selectedRequest.data?.partName}` : ''}`,
          equipmentId: selectedRequest.data?.equipmentId
        });
      } catch (budgetErr) {
        console.error('Ошибка списания из бюджета:', budgetErr);
      }
      
      // Помечаем запрос как обработанный (status: 'processed')
      await api.patch(`/notifications/${selectedRequest._id}`, {
        data: {
          ...selectedRequest.data,
          status: 'processed',
          processedAt: new Date().toISOString()
        }
      });
      
      alert('✅ Ремонт одобрен! Супер-техник получил уведомление.');
      handleCloseDialog();
      loadRequests();
      
    } catch (err) {
      alert('❌ Ошибка: ' + (err.response?.data?.error || err.message));
    } finally {
      setSubmitting(false);
    }
  };

  // Отклонить запрос
  const handleReject = async () => {
    try {
      setSubmitting(true);
      
      // Создаём уведомление для супер-техника об отклонении
      await api.post('/notifications', {
        title: '❌ Ремонт отклонён',
        message: `Менеджер отклонил запрос на ${selectedRequest.data?.requestedAmount} ₽ для ремонта оборудования "${selectedRequest.data?.equipmentName}" (${selectedRequest.data?.inventoryNumber}). ${rejectReason ? `Причина: ${rejectReason}` : ''}`,
        type: 'error',
        priority: 'high',
        recipientRole: 'super_technician',
        equipment: selectedRequest.data?.equipmentId,
        data: {
          notificationType: 'repair_rejected',
          inventoryNumber: selectedRequest.data?.inventoryNumber,
          equipmentId: selectedRequest.data?.equipmentId,
          equipmentName: selectedRequest.data?.equipmentName,
          partName: selectedRequest.data?.partName,
          rejectedAmount: selectedRequest.data?.requestedAmount,
          rejectReason: rejectReason,
          rejectedAt: new Date().toISOString()
        }
      });
      
      // Обновляем статус оборудования на "Списано" если отклонено
      if (selectedRequest.data?.equipmentId) {
        await api.put(`/equipment/${selectedRequest.data.equipmentId}`, {
          status: 'Списано'
        });
      }
      
      // Помечаем запрос менеджера как обработанный (status: 'processed')
      await api.patch(`/notifications/${selectedRequest._id}`, {
        data: {
          ...selectedRequest.data,
          status: 'processed',
          processedAt: new Date().toISOString()
        }
      });
      
      // Удаляем задачу супер-техника (repair_task) по ID originalTaskId
      const originalTaskId = selectedRequest.data?.originalTaskId;
      if (originalTaskId) {
        try {
          await api.delete(`/notifications/${originalTaskId}`);
        } catch (e) {
          console.error('Не удалось удалить задачу супер-техника:', e);
        }
      }
      
      alert('❌ Ремонт отклонён. Оборудование списано.');
      handleCloseDialog();
      loadRequests();
      
    } catch (err) {
      alert('❌ Ошибка: ' + (err.response?.data?.error || err.message));
    } finally {
      setSubmitting(false);
    }
  };

  // Форматирование даты
  const formatDate = (dateString) => {
    if (!dateString) return '—';
    return new Date(dateString).toLocaleString('ru-RU');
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
            <MoneyIcon color="warning" />
            Запросы на ремонт
          </Typography>
          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={loadRequests}
          >
            Обновить
          </Button>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {requests.length === 0 ? (
          <Alert severity="success" icon={<CheckCircleIcon />}>
            Нет запросов на ремонт, ожидающих одобрения.
          </Alert>
        ) : (
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Оборудование</TableCell>
                  <TableCell>Инв. номер</TableCell>
                  <TableCell>Сломанная деталь</TableCell>
                  <TableCell align="right">Сумма</TableCell>
                  <TableCell>Описание</TableCell>
                  <TableCell>Запрошено</TableCell>
                  <TableCell align="center">Действия</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {requests.map((request) => (
                  <TableRow 
                    key={request._id}
                    sx={{
                      bgcolor: '#fff3e0',
                      '&:hover': { bgcolor: '#ffe0b2' }
                    }}
                  >
                    <TableCell>
                      <Box display="flex" alignItems="center" gap={1}>
                        <WarningIcon color="error" fontSize="small" />
                        <Typography fontWeight="medium">
                          {request.data?.equipmentName || '—'}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Chip 
                        label={request.data?.inventoryNumber || '—'} 
                        size="small" 
                        color="primary"
                        variant="outlined"
                      />
                    </TableCell>
                    <TableCell>
                      {request.data?.partName ? (
                        <Chip 
                          label={request.data.partName} 
                          size="small" 
                          color="error"
                        />
                      ) : '—'}
                    </TableCell>
                    <TableCell align="right">
                      <Typography fontWeight="bold" color="warning.main">
                        {request.data?.requestedAmount?.toLocaleString()} ₽
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {request.data?.repairDescription || '—'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">
                        {formatDate(request.createdAt)}
                      </Typography>
                    </TableCell>
                    <TableCell align="center">
                      <Box display="flex" gap={1} justifyContent="center">
                        <Button
                          size="small"
                          variant="contained"
                          color="success"
                          startIcon={<CheckCircleIcon />}
                          onClick={() => handleOpenApproveDialog(request)}
                        >
                          Одобрить
                        </Button>
                        <Button
                          size="small"
                          variant="contained"
                          color="error"
                          startIcon={<CancelIcon />}
                          onClick={() => handleOpenRejectDialog(request)}
                        >
                          Отклонить
                        </Button>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      {/* Диалог одобрения/отклонения */}
      <Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>
          <Box display="flex" alignItems="center" gap={1}>
            {dialogType === 'approve' ? (
              <CheckCircleIcon color="success" />
            ) : (
              <CancelIcon color="error" />
            )}
            {dialogType === 'approve' ? 'Одобрить ремонт' : 'Отклонить ремонт'}
          </Box>
        </DialogTitle>
        <DialogContent>
          {selectedRequest && (
            <Box sx={{ mt: 1 }}>
              <Alert severity={dialogType === 'approve' ? 'success' : 'error'} sx={{ mb: 2 }}>
                <Typography variant="body2">
                  <strong>Оборудование:</strong> {selectedRequest.data?.equipmentName}
                </Typography>
                <Typography variant="body2">
                  <strong>Инв. номер:</strong> {selectedRequest.data?.inventoryNumber}
                </Typography>
                {selectedRequest.data?.partName && (
                  <Typography variant="body2">
                    <strong>Сломанная деталь:</strong> {selectedRequest.data?.partName}
                  </Typography>
                )}
                <Typography variant="body2">
                  <strong>Запрошенная сумма:</strong> {selectedRequest.data?.requestedAmount?.toLocaleString()} ₽
                </Typography>
              </Alert>
              
              {dialogType === 'approve' ? (
                <Typography>
                  После одобрения сумма <strong>{selectedRequest.data?.requestedAmount?.toLocaleString()} ₽</strong> будет списана из бюджета, и супер-техник сможет приступить к ремонту.
                </Typography>
              ) : (
                <>
                  <Typography sx={{ mb: 2 }}>
                    После отклонения оборудование будет <strong>списано</strong>.
                  </Typography>
                  <TextField
                    fullWidth
                    multiline
                    rows={3}
                    label="Причина отклонения"
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Укажите причину отклонения..."
                  />
                </>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog} color="inherit">
            Отмена
          </Button>
          <Button
            onClick={dialogType === 'approve' ? handleApprove : handleReject}
            variant="contained"
            color={dialogType === 'approve' ? 'success' : 'error'}
            disabled={submitting}
            startIcon={submitting ? <CircularProgress size={20} /> : (dialogType === 'approve' ? <CheckCircleIcon /> : <CancelIcon />)}
          >
            {submitting ? 'Обработка...' : (dialogType === 'approve' ? 'Одобрить' : 'Отклонить')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default RepairApproval;

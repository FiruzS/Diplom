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
  Paper,
  Button,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  CircularProgress,
  Alert,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import { PlayArrow as StartIcon, Delete as DeleteIcon, Assignment as AssignmentIcon, DoneAll as CompleteTaskIcon } from '@mui/icons-material';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';

function TechnicianTasks() {
  const { user } = useAuth();

  const [rows, setRows] = useState([]); // объединённый список
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [technicians, setTechnicians] = useState([]);
  const [performingAction, setPerformingAction] = useState(null);

  // Диалог для TechnicianTask — назначить техника
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [selectedTechnician, setSelectedTechnician] = useState('');

  // Диалог завершения TechnicianTask
  const [finishDialogOpen, setFinishDialogOpen] = useState(false);

  // Диалог для MaintenanceRequest — назначить техника + сумму
  const [mrAssignDialog, setMrAssignDialog] = useState(false);
  const [selectedMR, setSelectedMR] = useState(null);
  const [mrTechnicianId, setMrTechnicianId] = useState('');
  const [mrCost, setMrCost] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      const combined = [];

      // 1. TechnicianTask
      const taskRes = await api.get('/technician-tasks');
      (taskRes.data || []).forEach((t) => {
        combined.push({
          _id: t._id,
          rowType: 'task',
          equipmentName: t.equipmentName,
          inventoryNumber: t.inventoryNumber,
          subject: t.partName || '—',
          status: t.status,
          createdAt: t.createdAt,
          _raw: t,
        });
      });

      // 2. MaintenanceRequest
      if (user?.role === 'super_technician') {
        // Супер-техник видит запросы без назначенного техника
        const mrRes = await fetch('/api/maintenance-requests/for-super-technician', {
          headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` },
        });
        if (mrRes.ok) {
          const mrData = await mrRes.json();
          mrData.forEach((mr) => {
            combined.push({
              _id: mr._id,
              rowType: 'mr',
              equipmentName: mr.equipment?.name || '—',
              inventoryNumber: mr.equipment?.inventoryNumber || '—',
              subject: 'Всё оборудование',
              status: mr.status,
              createdAt: mr.createdAt,
              _raw: mr,
            });
          });
        }
      } else if (user?.role === 'technician') {
        // Техник видит свои назначенные и одобренные запросы на ТО
        const mrRes = await fetch('/api/maintenance-requests/for-technician', {
          headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` },
        });
        if (mrRes.ok) {
          const mrData = await mrRes.json();
          // Показываем только одобренные и в процессе
          mrData.filter(mr => ['Одобрено', 'В процессе'].includes(mr.status)).forEach((mr) => {
            combined.push({
              _id: mr._id,
              rowType: 'mr',
              equipmentName: mr.equipment?.name || '—',
              inventoryNumber: mr.equipment?.inventoryNumber || '—',
              subject: 'Всё оборудование',
              status: mr.status,
              createdAt: mr.createdAt,
              _raw: mr,
            });
          });
        }
      }

      // Сортируем: сначала новые
      combined.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      setRows(combined);
      setError(null);
    } catch (err) {
      setError('Ошибка загрузки задач');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadTechnicians = async () => {
    try {
      const res = await api.get('/users/technicians/list');
      setTechnicians(res.data || []);
    } catch (err) {
      console.error('Ошибка загрузки техников:', err);
    }
  };

  useEffect(() => { loadData(); }, [user]);

  /* ── Действия TechnicianTask ── */
  const handleOpenAssignDialog = (row) => {
    setSelectedTask(row._raw);
    setSelectedTechnician('');
    setAssignDialogOpen(true);
    loadTechnicians();
  };

  const handleAssignTechnician = async () => {
    if (!selectedTask || !selectedTechnician) return;
    try {
      setPerformingAction(selectedTask._id);
      await api.put(`/technician-tasks/${selectedTask._id}/assign`, { technicianId: selectedTechnician });
      alert('✅ Техник назначен!');
      setAssignDialogOpen(false);
      await loadData();
    } catch (err) {
      alert('Ошибка: ' + (err.response?.data?.error || err.message));
    } finally {
      setPerformingAction(null);
    }
  };

  const handleStartTask = async (id) => {
    try {
      setPerformingAction(id);
      await api.post(`/technician-tasks/${id}/start`);
      alert('✅ Задача начата!');
      await loadData();
    } catch (err) {
      alert('Ошибка: ' + (err.response?.data?.error || err.message));
    } finally {
      setPerformingAction(null);
    }
  };

  const handleOpenFinishDialog = (row) => {
    setSelectedTask(row._raw);
    setFinishDialogOpen(true);
  };

  const handleFinishTask = async () => {
    if (!selectedTask) return;
    try {
      setPerformingAction(selectedTask._id);
      await api.post(`/technician-tasks/${selectedTask._id}/complete`, { maintenanceCost: 0 });
      alert('✅ ТО завершено!');
      setFinishDialogOpen(false);
      await loadData();
    } catch (err) {
      alert('Ошибка: ' + (err.response?.data?.error || err.message));
    } finally {
      setPerformingAction(null);
    }
  };

  const handleDeleteTask = async (id) => {
    if (!window.confirm('Удалить задачу?')) return;
    try {
      setPerformingAction(id);
      await api.delete(`/technician-tasks/${id}`);
      alert('✅ Задача удалена!');
      await loadData();
    } catch (err) {
      alert('Ошибка: ' + (err.response?.data?.error || err.message));
    } finally {
      setPerformingAction(null);
    }
  };

  /* ── Действия MaintenanceRequest ── */
  const handleOpenMRAssignDialog = (row) => {
    setSelectedMR(row._raw);
    setMrTechnicianId('');
    setMrCost('');
    setMrAssignDialog(true);
    loadTechnicians();
  };

  const handleMRAssign = async () => {
    if (!selectedMR || !mrTechnicianId || !mrCost) return;
    try {
      setPerformingAction(selectedMR._id);
      const resp = await fetch(`/api/maintenance-requests/${selectedMR._id}/assign`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ estimatedCost: parseFloat(mrCost), technicianId: mrTechnicianId }),
      });
      if (!resp.ok) {
        const e = await resp.json();
        throw new Error(e.error || 'Ошибка');
      }
      alert('✅ Техник и сумма назначены! Запрос отправлен менеджеру.');
      setMrAssignDialog(false);
      await loadData();
    } catch (err) {
      alert('Ошибка: ' + err.message);
    } finally {
      setPerformingAction(null);
    }
  };

  // Техник начинает выполнение запроса на ТО
  const handleStartMR = async (id) => {
    try {
      setPerformingAction(id);
      const resp = await fetch(`/api/maintenance-requests/${id}/start`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` },
      });
      if (!resp.ok) {
        const e = await resp.json();
        throw new Error(e.error || 'Ошибка');
      }
      alert('✅ ТО начато!');
      await loadData();
    } catch (err) {
      alert('Ошибка: ' + err.message);
    } finally {
      setPerformingAction(null);
    }
  };

  // Техник завершает выполнение запроса на ТО
  const [finishMRDialogOpen, setFinishMRDialogOpen] = useState(false);
  const [selectedMRForFinish, setSelectedMRForFinish] = useState(null);

  const handleOpenFinishMRDialog = (row) => {
    setSelectedMRForFinish(row._raw);
    setFinishMRDialogOpen(true);
  };

  const handleFinishMR = async () => {
    if (!selectedMRForFinish) return;
    try {
      setPerformingAction(selectedMRForFinish._id);
      const resp = await fetch(`/api/maintenance-requests/${selectedMRForFinish._id}/complete`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      });
      if (!resp.ok) {
        const e = await resp.json();
        throw new Error(e.error || 'Ошибка');
      }
      alert('✅ ТО завершено!');
      setFinishMRDialogOpen(false);
      setSelectedMRForFinish(null);
      await loadData();
    } catch (err) {
      alert('Ошибка: ' + err.message);
    } finally {
      setPerformingAction(null);
    }
  };

  /* ── Хелперы статусов ── */
  const getStatusLabel = (status) => ({
    pending: 'Ожидает',
    in_progress: 'В работе',
    completed: 'Завершено',
    'Ожидает одобрения': 'Ожидает одобрения',
    'Одобрено': 'Одобрено',
    'Отклонено': 'Отклонено',
    'В процессе': 'В процессе',
  }[status] || status);

  const getStatusColor = (status) => ({
    pending: 'warning',
    in_progress: 'info',
    completed: 'success',
    'Ожидает одобрения': 'warning',
    'Одобрено': 'success',
    'Отклонено': 'error',
    'В процессе': 'info',
  }[status] || 'default');

  /* ── Рендер действий для строки ── */
  const renderActions = (row) => {
    const { rowType, _id, status, _raw } = row;

    if (rowType === 'mr') {
      // Супер-техник назначает техника и сумму
      if (user?.role === 'super_technician') {
        return (
          <Button size="small" variant="contained" color="primary"
            startIcon={<AssignmentIcon />}
            onClick={() => handleOpenMRAssignDialog(row)}
            disabled={performingAction === _id}>
            Назначить
          </Button>
        );
      }
      // Техник выполняет то
      if (user?.role === 'technician') {
        if (status === 'Одобрено') {
          return (
            <Button size="small" variant="contained" color="primary"
              startIcon={<StartIcon />}
              onClick={() => handleStartMR(_id)}
              disabled={performingAction === _id}>
              Начать ТО
            </Button>
          );
        }
        if (status === 'В процессе') {
          return (
            <Button size="small" variant="contained" color="success"
              startIcon={<CompleteTaskIcon />}
              onClick={() => handleOpenFinishMRDialog(row)}
              disabled={performingAction === _id}>
              Завершить ТО
            </Button>
          );
        }
      }
      return null;
    }

    // TechnicianTask
    return (
      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
        {user?.role === 'super_technician' && (status === 'pending' || status === 'in_progress') && (
          <Button size="small" variant="contained" color="primary"
            startIcon={<AssignmentIcon />}
            onClick={() => handleOpenAssignDialog(row)}
            disabled={performingAction === _id}>
            Распределить
          </Button>
        )}
        {user?.role === 'technician' && status === 'pending' && (
          <Button size="small" variant="contained" color="primary"
            startIcon={<StartIcon />}
            onClick={() => handleStartTask(_id)}
            disabled={performingAction === _id}>
            Начать ТО
          </Button>
        )}
        {user?.role === 'technician' && status === 'in_progress' && (
          <Button size="small" variant="contained" color="success"
            startIcon={<CompleteTaskIcon />}
            onClick={() => handleOpenFinishDialog(row)}
            disabled={performingAction === _id}>
            Завершить ТО
          </Button>
        )}
        {(user?.role === 'admin' || (status === 'completed' && user?.role !== 'admin')) && (
          <Button size="small" color="error"
            startIcon={user?.role !== 'admin' ? <DeleteIcon /> : undefined}
            onClick={() => handleDeleteTask(_id)}
            disabled={performingAction === _id}>
            Удалить
          </Button>
        )}
      </Box>
    );
  };

  return (
    <Box p={3}>
      <Typography variant="h4" gutterBottom>
        Задачи на ТО
      </Typography>

      {user?.role === 'super_technician' && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Строки <strong>«Оборудование»</strong> — запросы на плановое ТО всего оборудования (назначьте техника и сумму).
          Строки <strong>«Деталь»</strong> — задачи на ТО конкретных деталей (распределите по техникам).
        </Alert>
      )}
      {user?.role === 'technician' && (
        <Alert severity="info" sx={{ mb: 2 }}>
          👋 Привет, {user.fullName}! Здесь ваши задачи на ТО.
        </Alert>
      )}

      {loading ? (
        <Box display="flex" justifyContent="center" py={4}><CircularProgress /></Box>
      ) : error ? (
        <Alert severity="error">{error}</Alert>
      ) : rows.length === 0 ? (
        <Paper sx={{ p: 4, textAlign: 'center' }}>
          <Typography color="textSecondary">✅ Задач нет!</Typography>
        </Paper>
      ) : (
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Тип</TableCell>
                <TableCell>Оборудование</TableCell>
                <TableCell>Инв. номер</TableCell>
                <TableCell>Объект ТО</TableCell>
                <TableCell>Статус</TableCell>
                <TableCell>Дата</TableCell>
                <TableCell align="right">Действия</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={`${row.rowType}-${row._id}`}
                  sx={{ bgcolor: row.rowType === 'mr' ? 'rgba(25,118,210,0.04)' : 'inherit' }}>
                  <TableCell>
                    <Chip
                      label={row.rowType === 'mr' ? 'Оборудование' : 'Деталь'}
                      color={row.rowType === 'mr' ? 'primary' : 'default'}
                      size="small"
                    />
                  </TableCell>
                  <TableCell><strong>{row.equipmentName}</strong></TableCell>
                  <TableCell>{row.inventoryNumber}</TableCell>
                  <TableCell>{row.subject}</TableCell>
                  <TableCell>
                    <Chip label={getStatusLabel(row.status)} color={getStatusColor(row.status)} size="small" />
                  </TableCell>
                  <TableCell>{new Date(row.createdAt).toLocaleDateString('ru-RU')}</TableCell>
                  <TableCell align="right">{renderActions(row)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Диалог: назначить техника и сумму (MaintenanceRequest) */}
      <Dialog open={mrAssignDialog} onClose={() => setMrAssignDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Назначить техника и сумму</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            {selectedMR && (
              <Alert severity="info">
                Оборудование: <strong>{selectedMR.equipment?.name}</strong>
              </Alert>
            )}
            <Alert severity="warning" sx={{ fontSize: '0.85rem' }}>
              После назначения запрос уйдёт менеджеру для одобрения бюджета
            </Alert>
            <FormControl fullWidth>
              <InputLabel>Техник</InputLabel>
              <Select value={mrTechnicianId} label="Техник"
                onChange={(e) => setMrTechnicianId(e.target.value)}>
                {technicians.map((t) => (
                  <MenuItem key={t._id} value={t._id}>{t.fullName}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField label="Сумма на ТО (₽)" type="number" value={mrCost}
              onChange={(e) => setMrCost(e.target.value)} inputProps={{ min: 1 }} fullWidth />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setMrAssignDialog(false)}>Отмена</Button>
          <Button onClick={handleMRAssign} variant="contained" color="primary"
            disabled={!mrTechnicianId || !mrCost || performingAction === selectedMR?._id}>
            Отправить менеджеру
          </Button>
        </DialogActions>
      </Dialog>

      {/* Диалог: завершение ТО оборудования (MaintenanceRequest) */}
      <Dialog open={finishMRDialogOpen} onClose={() => setFinishMRDialogOpen(false)}>
        <DialogTitle>Завершение ТО оборудования</DialogTitle>
        <DialogContent>
          {selectedMRForFinish && (
            <Box>
              <Typography variant="subtitle2" gutterBottom>
                Оборудование: <strong>{selectedMRForFinish.equipment?.name}</strong>
              </Typography>
              <Typography variant="body2" color="textSecondary">
                После завершения даты последнего и следующего ТО будут обновлены автоматически.
              </Typography>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFinishMRDialogOpen(false)}>Отмена</Button>
          <Button onClick={handleFinishMR} variant="contained" color="success"
            disabled={performingAction === selectedMRForFinish?._id}>
            {performingAction === selectedMRForFinish?._id ? <CircularProgress size={24} /> : 'Завершить ТО'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Диалог: завершение TechnicianTask */}
      <Dialog open={finishDialogOpen} onClose={() => setFinishDialogOpen(false)}>
        <DialogTitle>Завершение ТО</DialogTitle>
        <DialogContent>
          {selectedTask && (
            <Box>
              <Typography variant="subtitle2" gutterBottom>
                Оборудование: <strong>{selectedTask.equipmentName}</strong>
              </Typography>
              <Typography variant="subtitle2" gutterBottom>
                Часть: <strong>{selectedTask.partName}</strong>
              </Typography>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFinishDialogOpen(false)}>Отмена</Button>
          <Button onClick={handleFinishTask} variant="contained" color="success"
            disabled={performingAction === selectedTask?._id}>
            {performingAction === selectedTask?._id ? <CircularProgress size={24} /> : 'Завершить'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Диалог: назначить техника (TechnicianTask) */}
      <Dialog open={assignDialogOpen} onClose={() => setAssignDialogOpen(false)}>
        <DialogTitle>Распределить задачу</DialogTitle>
        <DialogContent>
          {selectedTask && (
            <Box>
              <Typography variant="subtitle2" gutterBottom>
                Оборудование: <strong>{selectedTask.equipmentName}</strong>
              </Typography>
              <Typography variant="subtitle2" gutterBottom>
                Часть: <strong>{selectedTask.partName}</strong>
              </Typography>
              <TextField fullWidth select label="Техник" value={selectedTechnician}
                onChange={(e) => setSelectedTechnician(e.target.value)}
                SelectProps={{ native: true }} sx={{ mt: 2 }}>
                <option value="">— Выберите техника —</option>
                {technicians.map((tech) => (
                  <option key={tech._id} value={tech._id}>{tech.fullName} ({tech.username})</option>
                ))}
              </TextField>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAssignDialogOpen(false)}>Отмена</Button>
          <Button onClick={handleAssignTechnician} variant="contained" color="primary"
            disabled={!selectedTechnician || performingAction === selectedTask?._id}>
            {performingAction === selectedTask?._id ? <CircularProgress size={24} /> : 'Назначить'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default TechnicianTasks;


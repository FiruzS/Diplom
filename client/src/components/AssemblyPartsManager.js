import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  Grid,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Chip,
  MenuItem,
  CircularProgress,
} from '@mui/material';
import { 
  Add as AddIcon, 
  Edit as EditIcon, 
  Delete as DeleteIcon, 
  Warning as WarningIcon,
  Build as BuildIcon
} from '@mui/icons-material';
import { getTechnicians } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

function AssemblyPartsManager({ equipmentId, parts, onAdd, onEdit, onDelete, onCompleteMaintenance }) {
  const { user } = useAuth();
  const isTechnician = user?.role === 'technician';
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPart, setEditingPart] = useState(null);
  const [technicians, setTechnicians] = useState([]);
  const [loadingTechnicians, setLoadingTechnicians] = useState(false);
  
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    quantity: 1,
    maintenanceInterval: 30,
    maintenanceCost: '',
    lastMaintenanceDate: '',
    lastMaintenanceBy: '',
  });

  // Загружаем список техников при монтировании компонента (для отображения в таблице и форме)
  useEffect(() => {
    loadTechnicians();
  }, []);

  const loadTechnicians = async () => {
    try {
      setLoadingTechnicians(true);
      const response = await getTechnicians();
      setTechnicians(response.data || []);
    } catch (error) {
      console.error('Ошибка загрузки техников:', error);
    } finally {
      setLoadingTechnicians(false);
    }
  };

  const handleAddClick = () => {
    setEditingPart(null);
    setFormData({
      name: '',
      description: '',
      quantity: 1,
      maintenanceInterval: 30,
      maintenanceCost: '',
      lastMaintenanceDate: '',
      lastMaintenanceBy: '',
    });
    setDialogOpen(true);
  };

  const handleEditClick = (part) => {
    setEditingPart(part);
    setFormData({
      name: part.name || '',
      description: part.description || '',
      quantity: part.quantity || 1,
      maintenanceInterval: part.maintenanceInterval || 30,
      maintenanceCost: part.maintenanceCost !== undefined ? part.maintenanceCost : '',
      lastMaintenanceDate: part.lastMaintenanceDate ? new Date(part.lastMaintenanceDate).toISOString().split('T')[0] : '',
      lastMaintenanceBy: part.lastMaintenanceBy || '',
    });
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    const missing = [];
    if (!formData.name?.trim()) missing.push('Название части');
    if (!formData.description?.trim()) missing.push('Описание');
    if (!formData.quantity || Number.isNaN(Number(formData.quantity))) missing.push('Количество');
    if (!formData.maintenanceInterval || Number.isNaN(Number(formData.maintenanceInterval))) missing.push('Периодичность ТО (дней)');
    if (!formData.lastMaintenanceDate) missing.push('Дата последнего ТО');
    if (!formData.lastMaintenanceBy) missing.push('Кто проводил ТО');

    if (missing.length > 0) {
      alert(`Заполните поля: ${missing.join(', ')}`);
      return;
    }

    if (Number(formData.quantity) <= 0) {
      alert('Поле "Количество" должно быть больше 0');
      return;
    }

    if (Number(formData.maintenanceInterval) <= 0) {
      alert('Поле "Периодичность ТО (дней)" должно быть больше 0');
      return;
    }

    if (formData.maintenanceCost && (Number(formData.maintenanceCost) < 0)) {
      alert('Поле "Стоимость ТО" не может быть отрицательным');
      return;
    }

    if (editingPart) {
      await onEdit(editingPart._id, formData);
    } else {
      await onAdd(formData);
    }
    setDialogOpen(false);
  };

  const formatDate = (dateString) => {
    if (!dateString) return '—';
    return new Date(dateString).toLocaleDateString('ru-RU');
  };

  // Проверка просрочено ли ТО
  const isMaintenanceOverdue = (part) => {
    if (!part.nextMaintenanceDate) return false;
    return new Date(part.nextMaintenanceDate) < new Date();
  };

  // Проверка требует ли ТО скоро
  const isMaintenanceSoon = (part) => {
    if (!part.nextMaintenanceDate) return false;
    const daysUntil = (new Date(part.nextMaintenanceDate) - new Date()) / (1000 * 60 * 60 * 24);
    return daysUntil >= 0 && daysUntil <= 7; // В течение 7 дней
  };

  return (
    <>
      <style>
        {`
          @keyframes flash-red {
            0%, 100% { background-color: #ffebee; }
            50% { background-color: #ffcdd2; }
          }
          .faulty-part-row {
            animation: flash-red 2s infinite;
            border: 2px solid #f44336 !important;
          }
        `}
      </style>
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
          <Typography variant="h6">
            Части оборудования с регламентом ТО
          </Typography>
          {!isTechnician && (
            <Button
              variant="contained"
              color="primary"
              startIcon={<AddIcon />}
              onClick={handleAddClick}
            >
              Добавить часть
            </Button>
          )}
        </Box>

        {parts && parts.length > 0 ? (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Название</TableCell>
                  <TableCell>Описание</TableCell>
                  <TableCell align="center">Кол-во</TableCell>
                  <TableCell align="center">Период ТО (дней)</TableCell>
                  <TableCell align="center">Стоимость ТО (₽)</TableCell>
                  <TableCell align="center">Последнее ТО</TableCell>
                  <TableCell align="center">Следующее ТО</TableCell>
                  <TableCell>Проводил</TableCell>
                  <TableCell align="center">Статус</TableCell>
                  {!isTechnician && <TableCell align="center">Действия</TableCell>}
                </TableRow>
              </TableHead>
              <TableBody>
                {parts.map((part) => {
                  const overdue = isMaintenanceOverdue(part);
                  const soon = isMaintenanceSoon(part);
                  const isFaulty = part.status === 'Сломана';
                  
                  return (
                    <TableRow 
                      key={part._id}
                      className={isFaulty ? 'faulty-part-row' : ''}
                      sx={{
                        bgcolor: isFaulty ? '#ffebee' : // Красный фон если сломана
                               part.status === 'ТО' ? '#fff9c4' :          // Жёлтый фон если ТО
                               overdue ? '#fff3e0' :          // Оранжевый если ТО просрочено
                               soon ? '#e8f5e9' :             // Зелёный если скоро ТО
                               'inherit'
                      }}
                    >
                      <TableCell>
                        <Box display="flex" alignItems="center" gap={1}>
                          {isFaulty && <WarningIcon color="error" fontSize="small" sx={{ animation: 'flash-red 1s infinite' }} />}
                          <Typography variant="body2" fontWeight={isFaulty ? 'bold' : 'normal'} color={isFaulty ? 'error' : 'inherit'}>
                            {part.name}
                          </Typography>
                        </Box>
                      </TableCell>
                      <TableCell>{part.description || '—'}</TableCell>
                      <TableCell align="center">{part.quantity}</TableCell>
                      <TableCell align="center">{part.maintenanceInterval || 30}</TableCell>
                      <TableCell align="center">{part.maintenanceCost !== undefined ? `${part.maintenanceCost}₽` : '—'}</TableCell>
                      <TableCell align="center">{formatDate(part.lastMaintenanceDate)}</TableCell>
                      <TableCell align="center">
                        <Typography 
                          variant="body2" 
                          fontWeight="bold"
                          color={overdue ? 'error' : soon ? 'success.main' : 'inherit'}
                        >
                          {formatDate(part.nextMaintenanceDate)}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        {part.lastMaintenanceBy ? (
                          typeof part.lastMaintenanceBy === 'object' ? (
                            // После populate lastMaintenanceBy - это объект User
                            part.lastMaintenanceBy.fullName || part.lastMaintenanceBy.username || '—'
                          ) : (
                            // До populate lastMaintenanceBy - это ID, ищем в списке техников
                            technicians.length > 0 ? (
                              technicians.find(t => t._id === part.lastMaintenanceBy)?.fullName || 
                              technicians.find(t => t.id === part.lastMaintenanceBy)?.fullName ||
                              part.lastMaintenanceBy
                            ) : (
                              <CircularProgress size={16} />
                            )
                          )
                        ) : (
                          '—'
                        )}
                      </TableCell>
                      <TableCell align="center">
                        {isFaulty ? (
                          <Chip 
                            label="Сломана ⚠️" 
                            color="error" 
                            size="small" 
                            sx={{ 
                              fontWeight: 'bold',
                              animation: 'flash-red 2s infinite',
                              bgcolor: '#f44336',
                              color: 'white',
                              '& .MuiChip-label': {
                                fontWeight: 'bold',
                                color: 'white !important'
                              }
                            }} 
                          />
                        ) : part.status === 'ТО' ? (
                          <Chip label="ТО" color="warning" size="small" />
                        ) : overdue ? (
                          <Chip label="Требуется ТО" color="warning" size="small" />
                        ) : soon ? (
                          <Chip label="Скоро ТО" color="success" size="small" />
                        ) : (
                          <Chip label="ОК" color="success" size="small" />
                        )}
                      </TableCell>
                      {!isTechnician && (
                        <TableCell align="center">
                          <Box display="flex" justifyContent="center" gap={1}>
                            <Button
                              size="small"
                              variant="outlined"
                              color="primary"
                              startIcon={<EditIcon />}
                              onClick={() => handleEditClick(part)}
                              sx={{ minWidth: 'auto', px: 1 }}
                            >
                              Редакт.
                            </Button>
                            <Button
                              size="small"
                              variant="outlined"
                              color="error"
                              startIcon={<DeleteIcon />}
                              onClick={() => {
                                if (window.confirm(`Удалить часть "${part.name}"?`)) {
                                  onDelete(part._id);
                                }
                              }}
                              sx={{ minWidth: 'auto', px: 1 }}
                            >
                              Удалить
                            </Button>
                          </Box>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        ) : (
          <Typography variant="body2" color="text.secondary" align="center" py={4}>
            Части оборудования не добавлены. Добавьте первую часть.
          </Typography>
        )}
      </Paper>

      {/* Диалог добавления/редактирования */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          {editingPart ? 'Редактирование части' : 'Добавление части оборудования'}
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Название части *"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Например: Шпиндель"
                required
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                type="number"
                label="Количество"
                value={formData.quantity}
                onChange={(e) => setFormData({ ...formData, quantity: parseInt(e.target.value) || 1 })}
                InputProps={{ inputProps: { min: 1 } }}
                required
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                multiline
                rows={2}
                label="Описание"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Дополнительная информация"
                required
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                type="number"
                label="Периодичность ТО (дней)"
                value={formData.maintenanceInterval}
                onChange={(e) => setFormData({ ...formData, maintenanceInterval: parseInt(e.target.value) || 30 })}
                InputProps={{ inputProps: { min: 1 } }}
                required
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                type="number"
                label="Стоимость ТО (₽)"
                value={formData.maintenanceCost}
                onChange={(e) => setFormData({ ...formData, maintenanceCost: e.target.value })}
                placeholder="0"
                InputProps={{ inputProps: { min: 0 } }}
                helperText="Стоимость одного ТО обслуживания"
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Дата последнего ТО"
                type="date"
                value={formData.lastMaintenanceDate}
                onChange={(e) => setFormData({ ...formData, lastMaintenanceDate: e.target.value })}
                InputLabelProps={{ shrink: true }}
                required
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                select
                label="Кто проводил ТО"
                value={formData.lastMaintenanceBy}
                onChange={(e) => setFormData({ ...formData, lastMaintenanceBy: e.target.value })}
                placeholder="Выберите техника"
                disabled={loadingTechnicians}
                required
              >
                {loadingTechnicians ? (
                  <MenuItem value="" disabled>
                    <CircularProgress size={24} />
                  </MenuItem>
                ) : (
                  technicians.map((technician) => (
                    <MenuItem key={technician._id || technician.id} value={technician._id || technician.id}>
                      {technician.fullName} ({technician.username})
                    </MenuItem>
                  ))
                )}
              </TextField>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)} color="inherit">
            Отмена
          </Button>
          <Button onClick={handleSubmit} variant="contained" color="primary">
            {editingPart ? 'Сохранить' : 'Добавить'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

export default AssemblyPartsManager;

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  TextField,
  Grid,
  Typography,
  Chip,
  IconButton,
  Menu,
  MenuItem,
  FormControl,
  InputLabel,
  Select,
  CircularProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Pagination,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Search as SearchIcon,
  MoreVert as MoreVertIcon,
  Report as ReportIcon,
} from '@mui/icons-material';
import { useAuth } from '../contexts/AuthContext';
import { getEquipment, deleteEquipment, getCategories, notifyTechnicianInspection } from '../services/api';

function EquipmentList() {
  const { user, hasPermission } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isSuperTechnician = user?.role === 'super_technician';
  const canCreateEquipment = hasPermission?.('create');
  const canUpdateEquipment = hasPermission?.('update');
  const canDeleteEquipment = hasPermission?.('delete');
  const canSeeActionsColumn = Boolean(canUpdateEquipment || canDeleteEquipment || isAdmin || isSuperTechnician);
  
  const [equipment, setEquipment] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [anchorEl, setAnchorEl] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [selectedEquipment, setSelectedEquipment] = useState(null);
  const [deleteDialog, setDeleteDialog] = useState(false);
  const [categories, setCategories] = useState([]);
  const navigate = useNavigate();

  const loadCategories = useCallback(async () => {
    try {
      const response = await getCategories();
      setCategories(response.data);
    } catch (err) {
      console.error('Ошибка загрузки категорий:', err);
    }
  }, []);

  const loadEquipment = useCallback(async () => {
    try {
      setLoading(true);
      const params = {
        page,
        limit: 20,
        ...(search && { search }),
        ...(statusFilter && { status: statusFilter }),
        ...(categoryFilter && { category: categoryFilter }),
      };
      const response = await getEquipment(params);
      setEquipment(response.data.equipment || []);
      setTotalPages(response.data.pagination?.pages || 1);
      setError(null);
    } catch (err) {
      setError('Ошибка загрузки оборудования');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, categoryFilter]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    loadEquipment();
  }, [loadEquipment]);

  const handleMenuOpen = (event, id) => {
    setAnchorEl(event.currentTarget);
    setSelectedId(id);
    
    // Найти полный объект оборудования по ID
    const equipmentItem = equipment.find(eq => eq._id === id);
    if (equipmentItem) {
      setSelectedEquipment(equipmentItem);
    }
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleEdit = () => {
    if (selectedId) {
      navigate(`/equipment/${selectedId}/edit`);
    }
    handleMenuClose();
  };

  const handleDeleteClick = (id) => {
    const targetId = id || selectedId;
    
    if (!targetId) {
      alert('Ошибка: не выбрано оборудование для удаления');
      return;
    }
    
    setDeleteDialog(true);
    handleMenuClose();
  };

  const handleDeleteConfirm = async () => {
    if (selectedId) {
      try {
        await deleteEquipment(selectedId);
        setDeleteDialog(false);
        setSelectedId(null);
        setSelectedEquipment(null);
        await loadEquipment();
        alert('✅ Оборудование успешно удалено');
      } catch (err) {
        const errorMessage = err.response?.data?.error || 'Ошибка удаления оборудования';
        const statusCode = err.response?.status;
        
        if (err.response?.data?.hasRepairRequest || err.response?.data?.hasMaintenanceRequest) {
          alert(
            `⚠️ Нельзя удалить оборудование!\n\n` +
            `У этого оборудования есть активные запросы:\n` +
            `${err.response?.data?.hasRepairRequest ? '• Запрос на ремонт\n' : ''}` +
            `${err.response?.data?.hasMaintenanceRequest ? '• Запрос на ТО\n' : ''}` +
            `\nСначала завершите или отклоните все активные запросы.`
          );
        } else if (statusCode === 401) {
          alert('Ошибка авторизации! Пожалуйста, войдите снова.');
        } else if (statusCode === 403) {
          alert('Недостаточно прав для удаления оборудования!');
        } else if (statusCode === 404) {
          alert('Оборудование не найдено!');
        } else {
          alert(`Ошибка удаления: ${errorMessage}`);
        }
        
        setError(errorMessage);
      } finally {
        setLoading(false);
      }
    }
  };

  // Функция для отправки уведомления технику о проверке оборудования
  const handleNotifyTechnicianInspection = async () => {
    if (selectedId) {
      try {
        setLoading(true);
        const response = await notifyTechnicianInspection(selectedId);
        alert(response.data?.message || 'Уведомление для техника успешно отправлено');
        
        // Обновляем список оборудования, чтобы отразить изменения статуса
        loadEquipment();
      } catch (err) {
        const errorMessage = err.response?.data?.error || 'Ошибка при отправке уведомления технику';
        setError(errorMessage);
        console.error('Ошибка:', errorMessage);
        alert(errorMessage);
      } finally {
        setLoading(false);
      }
      handleMenuClose();
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      'В работе': 'success',
      'На ремонте': 'error',
      'В резерве': 'info',
      'Списано': 'default',
      'Техническое обслуживание': 'warning',
    };
    return colors[status] || 'default';
  };

  if (loading && equipment.length === 0) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">Оборудование</Typography>
        {canCreateEquipment && (
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => navigate('/equipment/new')}
          >
            Добавить оборудование
          </Button>
        )}
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {/* Фильтры */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} md={4}>
          <TextField
            fullWidth
            label="Поиск"
            variant="outlined"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            InputProps={{
              startAdornment: <SearchIcon sx={{ mr: 1, color: 'text.secondary' }} />,
            }}
          />
        </Grid>
        <Grid item xs={12} md={4}>
          <FormControl fullWidth>
            <InputLabel>Статус</InputLabel>
            <Select
              value={statusFilter}
              label="Статус"
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <MenuItem value="">Все</MenuItem>
              <MenuItem value="В работе">В работе</MenuItem>
              <MenuItem value="На ремонте">На ремонте</MenuItem>
              <MenuItem value="В резерве">В резерве</MenuItem>
              <MenuItem value="Техническое обслуживание">Техническое обслуживание</MenuItem>
              <MenuItem value="Списано">Списано</MenuItem>
            </Select>
          </FormControl>
        </Grid>
        <Grid item xs={12} md={4}>
          <FormControl fullWidth>
            <InputLabel>Категория</InputLabel>
            <Select
              value={categoryFilter}
              label="Категория"
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
            >
              <MenuItem value="">Все</MenuItem>
              {categories.map((cat) => (
                <MenuItem key={cat._id} value={cat._id}>
                  {cat.icon} {cat.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>
      </Grid>

      {/* Таблица */}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Инвентарный номер</TableCell>
              <TableCell>Название</TableCell>
              <TableCell>Производитель</TableCell>
              <TableCell>Модель</TableCell>
              <TableCell>Местоположение</TableCell>
              <TableCell>Статус</TableCell>
              {canSeeActionsColumn && <TableCell align="right">Действия</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {equipment.map((eq) => (
              <TableRow
                key={eq._id}
                hover
                sx={{ cursor: 'pointer' }}
                onClick={() => navigate(`/equipment/${eq._id}`)}
              >
                <TableCell>{eq.inventoryNumber}</TableCell>
                <TableCell>{eq.name}</TableCell>
                <TableCell>{eq.manufacturer || '-'}</TableCell>
                <TableCell>{eq.model || '-'}</TableCell>
                <TableCell>{eq.location}</TableCell>
                <TableCell>
                  <Chip
                    label={eq.status}
                    color={getStatusColor(eq.status)}
                    size="small"
                  />
                </TableCell>
                {canSeeActionsColumn && (
                  <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                    <IconButton
                      size="small"
                      onClick={(e) => handleMenuOpen(e, eq._id)}
                    >
                      <MoreVertIcon />
                    </IconButton>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      {equipment.length === 0 && !loading && (
        <Box textAlign="center" py={4}>
          <Typography color="textSecondary">Оборудование не найдено</Typography>
        </Box>
      )}

      {/* Пагинация */}
      {totalPages > 1 && (
        <Box display="flex" justifyContent="center" mt={3}>
          <Pagination
            count={totalPages}
            page={page}
            onChange={(e, value) => setPage(value)}
            color="primary"
          />
        </Box>
      )}

      {/* Меню действий */}
      {canSeeActionsColumn && (
        <Menu
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={handleMenuClose}
        >
          {isSuperTechnician && (
            <MenuItem onClick={() => {
              navigate(`/equipment/${selectedId}`);
              handleMenuClose();
            }}>
              <ReportIcon sx={{ mr: 1 }} /> Просмотр деталей
            </MenuItem>
          )}
          {canUpdateEquipment && (
            <MenuItem onClick={handleEdit}>
              <EditIcon sx={{ mr: 1 }} /> Редактировать
            </MenuItem>
          )}

          {isAdmin && selectedEquipment?.status === 'На ремонте' && (
            <MenuItem onClick={handleNotifyTechnicianInspection}>
              <ReportIcon sx={{ mr: 1 }} /> Отправить супер-техникому
            </MenuItem>
          )}
          {canDeleteEquipment && (
            <MenuItem onClick={() => handleDeleteClick(selectedId)}>
              <DeleteIcon sx={{ mr: 1 }} /> Удалить
            </MenuItem>
          )}
        </Menu>
      )}

      {/* Диалог удаления */}
      {canDeleteEquipment && (
        <Dialog open={deleteDialog} onClose={() => setDeleteDialog(false)}>
          <DialogTitle>Подтверждение удаления</DialogTitle>
          <DialogContent>
            <DialogContentText>
              Вы уверены, что хотите удалить это оборудование? Это действие нельзя отменить.
            </DialogContentText>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDeleteDialog(false)}>Отмена</Button>
            <Button onClick={handleDeleteConfirm} color="error" variant="contained">
              Удалить
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </Box>
  );
}

export default EquipmentList;

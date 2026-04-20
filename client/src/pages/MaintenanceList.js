import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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
  Chip,
  CircularProgress,
  Alert,
  Tabs,
  Tab,
  Button,
  Badge,
  Card,
  CardContent,
  Grid,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
} from '@mui/material';
import {
  getMaintenance,
  getPendingMaintenance,
  checkMaintenance,
  updateEquipment,
  deleteMaintenance,
  createMaintenance,
} from '../services/api';
import {
  ViewInAr as ViewInArIcon,
  Build as BuildIcon,
  CheckCircle as CheckCircleIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material';
import { format } from 'date-fns';
import { useAuth } from '../contexts/AuthContext';

function MaintenanceList() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isTechnician = user?.role === 'technician';
  const [maintenance, setMaintenance] = useState([]);
  const [pendingData, setPendingData] = useState({
    overdue: [],
    upcoming: [],
    onRepair: [],
    stats: {}
  });
  const [rejectedRequests, setRejectedRequests] = useState([]);
  const [approvedRequests, setApprovedRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState(0);

  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    try {
      setLoading(true);
      
      // Загружаем все данные параллельно
      const [maintenanceRes, pendingRes] = await Promise.all([
        getMaintenance(),
        getPendingMaintenance()
      ]);
      
      console.log('Загрузка данных обслуживания:', {
        maintenance: maintenanceRes.data,
        pending: pendingRes.data
      });
      
      setMaintenance(maintenanceRes.data || []);
      
      // Обрабатываем ответ от getPendingMaintenance - он может вернуть массив или объект
      const pendingData = pendingRes.data;
      
      setError(null);
    } catch (err) {
      console.error('Ошибка загрузки данных обслуживания:', err);
      console.error('Детали ошибки:', err.response?.data);
      setError(err.response?.data?.error || err.message || 'Ошибка загрузки данных обслуживания');
    } finally {
      setLoading(false);
    }
  };

  const handleView3D = (equipmentId) => {
    navigate(`/equipment/${equipmentId}/3d`);
  };

  const handleCompleteMaintenance = async (equipmentId, equipmentName) => {
    console.log('🔧 НАЧАЛО завершения ТО оборудования:', equipmentId);
    
    try {
      setLoading(true);
      setError(null);
      
      // 1. Обновляем статус оборудования через специальный API для техника
      const token = localStorage.getItem('token');
      console.log('📤 ПОЛУЧЕН ТОКЕН:', token ? '✅' : '❌');
      
      const updateData = {
        status: 'В работе',
        lastMaintenanceDate: new Date().toISOString()
      };
      console.log('📤 ОТПРАВКА ДАННЫХ:', updateData);
      
      const response = await fetch(`http://localhost:5000/api/equipment/${equipmentId}/maintenance-complete`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(updateData)
      });
      
      console.log('📥 ОТВЕТ СЕРВЕРА:', response.status, response.statusText);
      
      if (!response.ok) {
        const errorData = await response.json();
        console.error('❌ ОШИБКА В ОТВЕТЕ:', errorData);
        throw new Error(errorData.error || 'Ошибка обновления статуса');
      }
      
      const updatedEquipment = await response.json();
      console.log('✅ ОБОРУДОВАНИЕ ОБНОВЛЕНО:', updatedEquipment);
      console.log('Новый статус:', updatedEquipment.status);
      
      // 2. Создаём запись об обслуживании
      const maintenanceData = {
        equipment: equipmentId,
        type: 'Техническое обслуживание',
        status: 'Завершено',
        startDate: new Date(),
        endDate: new Date(),
        description: `Техническое обслуживание выполнено. Оборудование: ${equipmentName}`,
        performedBy: user?.fullName || 'Техник',
        cost: 0
      };
      
      await createMaintenance(maintenanceData);
      console.log('✅ Запись обслуживания создана');
      
      // 3. Обновляем список
      console.log('🔄 ОБНОВЛЕНИЕ СПИСКА...');
      await loadAllData();
      setLoading(false);
      
      alert(`✅ ТО оборудования "${equipmentName}" завершено!\nСтатус изменён на "В работе".`);
      
    } catch (err) {
      console.error('❌ ОШИБКА ПРИ ЗАВЕРШЕНИИ ТО:', err);
      alert('❌ Ошибка: ' + (err.message || 'Не удалось завершить ТО'));
      setLoading(false);
    }
  };

  const handleDeleteOverdueTask = async (equipmentId) => {
    if (window.confirm('Вы уверены, что хотите удалить эту задачу на просроченное ТО? Это не удалит само оборудование, только задачу.')) {
      try {
        console.log('Удаление просроченной задачи:', equipmentId);
        // Используем специальный API для техника
        const token = localStorage.getItem('token');
        const response = await fetch(`http://localhost:5000/api/equipment/${equipmentId}/maintenance-complete`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            status: 'В работе',
            nextMaintenanceDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
          })
        });
        
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Ошибка обновления');
        }
        
        const data = await response.json();
        console.log('Оборудование обновлено:', data);
        await loadAllData();
      } catch (err) {
        console.error('Ошибка удаления:', err);
        setError(err.message || 'Ошибка при удалении просроченной задачи');
      }
    }
  };

  const handleCheckMaintenance = async () => {
    try {
      setLoading(true);
      await checkMaintenance();
      await loadAllData();
    } catch (err) {
      setError('Ошибка при проверке обслуживания');
    } finally {
      setLoading(false);
    }
  };

  const handleTabChange = (event, newValue) => {
    setActiveTab(newValue);
  };

  const getStatusColor = (status) => {
    const colors = {
      'Завершено': 'success',
      'В процессе': 'warning',
      'Запланировано': 'info',
      'Отмено': 'error',
    };
    return colors[status] || 'default';
  };

  const getConditionColor = (condition) => {
    const colors = {
      'Отличное': 'success',
      'Хорошее': 'info',
      'Удовлетворительное': 'warning',
      'Требует ремонта': 'error',
    };
    return colors[condition] || 'default';
  };

  if (loading && maintenance.length === 0) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  const renderStatsCards = () => (
    <Grid container spacing={2} sx={{ mb: 3 }}>
      <Grid item xs={12} sm={6} md={3}>
        <Card>
          <CardContent>
            <Typography color="error" variant="h6">
              {pendingData.stats?.overdue || 0}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Просрочено ТО
            </Typography>
          </CardContent>
        </Card>
      </Grid>
      <Grid item xs={12} sm={6} md={3}>
        <Card>
          <CardContent>
            <Typography color="warning.main" variant="h6">
              {pendingData.stats?.upcoming || 0}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Ближайшее ТО (7 дней)
            </Typography>
          </CardContent>
        </Card>
      </Grid>
      <Grid item xs={12} sm={6} md={3}>
        <Card>
          <CardContent>
            <Typography color="info.main" variant="h6">
              {pendingData.stats?.inMaintenance || 0}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              В обслуживании
            </Typography>
          </CardContent>
        </Card>
      </Grid>
      <Grid item xs={12} sm={6} md={3}>
        <Card>
          <CardContent>
            <Typography color="success.main" variant="h6">
              {pendingData.stats?.pendingTasks || 0}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Активные задачи
            </Typography>
          </CardContent>
        </Card>
      </Grid>
    </Grid>
  );

  const renderOverdueTable = () => {
    // Объединяем просроченное оборудование и оборудование в резерве
    const allOverdue = [...(pendingData.overdue || []), ...(pendingData.onReserve || [])];
    
    return (
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow sx={{ backgroundColor: '#ffebee' }}>
              <TableCell>Оборудование</TableCell>
              <TableCell>Инв. номер</TableCell>
              <TableCell>Категория</TableCell>
              <TableCell>Просрочено на / Статус</TableCell>
              <TableCell>Дата планового ТО</TableCell>
              <TableCell>Состояние</TableCell>
              <TableCell>Статус</TableCell>
              <TableCell>Действия</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {allOverdue.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} align="center">
                  <Typography color="success.main" sx={{ py: 2 }}>
                    ✓ Нет просроченного оборудования
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              allOverdue.map((eq) => (
                <TableRow key={eq._id} sx={{ backgroundColor: eq.status === 'В резерве' ? '#e3f2fd' : '#fff3e0' }}>
                  <TableCell>
                    <Typography fontWeight="bold" color={eq.status === 'В резерве' ? 'info' : 'error'}>
                      {eq.name}
                    </Typography>
                  </TableCell>
                  <TableCell>{eq.inventoryNumber}</TableCell>
                  <TableCell>{eq.category?.name || '-'}</TableCell>
                  <TableCell>
                    {eq.status === 'В резерве' ? (
                      <Chip
                        label="В резерве"
                        color="info"
                        size="small"
                      />
                    ) : (
                      <Chip
                        label={`${eq.daysOverdue} дн.`}
                        color="error"
                        size="small"
                      />
                    )}
                  </TableCell>
                  <TableCell>
                    {eq.nextMaintenanceDate
                      ? format(new Date(eq.nextMaintenanceDate), 'dd.MM.yyyy')
                      : '-'}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={eq.condition}
                      color={getConditionColor(eq.condition)}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={eq.status}
                      color={eq.status === 'Техническое обслуживание' ? 'warning' : eq.status === 'В резерве' ? 'info' : 'default'}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    <Box display="flex" gap={1}>
                      <Button
                        variant="outlined"
                        size="small"
                        startIcon={<ViewInArIcon />}
                        onClick={() => handleView3D(eq._id)}
                      >
                        3D
                      </Button>
                      {isTechnician && (
                        <>
                          <Button
                            variant="contained"
                            size="small"
                            color="success"
                            startIcon={<CheckCircleIcon />}
                            onClick={() => {
                              console.log('Клик ТО выполнено:', eq._id, eq.name);
                              handleCompleteMaintenance(eq._id, eq.name);
                            }}
                            disabled={loading}
                          >
                            {loading ? '...' : 'ТО выполнено'}
                          </Button>
                          <Button
                            variant="outlined"
                            size="small"
                            color="error"
                            startIcon={<DeleteIcon />}
                            onClick={() => handleDeleteOverdueTask(eq._id)}
                            disabled={loading}
                          >
                            Удалить
                          </Button>
                        </>
                      )}
                    </Box>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
    );
  };

  const renderUpcomingTable = () => (
    <TableContainer component={Paper}>
      <Table>
        <TableHead>
          <TableRow sx={{ backgroundColor: '#fff8e1' }}>
            <TableCell>Оборудование</TableCell>
            <TableCell>Инв. номер</TableCell>
            <TableCell>Категория</TableCell>
            <TableCell>Дата ТО</TableCell>
            <TableCell>До ТО</TableCell>
            <TableCell>Местоположение</TableCell>
            <TableCell>Действия</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {pendingData.upcoming.length === 0 ? (
            <TableRow>
              <TableCell colSpan={7} align="center">
                <Typography color="text.secondary" sx={{ py: 2 }}>
                  Нет запланированного обслуживания на ближайшие 7 дней
                </Typography>
              </TableCell>
            </TableRow>
          ) : (
            pendingData.upcoming.map((eq) => {
              const daysUntil = Math.ceil(
                (new Date(eq.nextMaintenanceDate) - new Date()) / (1000 * 60 * 60 * 24)
              );
              return (
                <TableRow key={eq._id}>
                  <TableCell>{eq.name}</TableCell>
                  <TableCell>{eq.inventoryNumber}</TableCell>
                  <TableCell>{eq.category?.name || '-'}</TableCell>
                  <TableCell>
                    {format(new Date(eq.nextMaintenanceDate), 'dd.MM.yyyy')}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={`${daysUntil} дн.`}
                      color={daysUntil <= 2 ? 'error' : 'warning'}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>{eq.location}</TableCell>
                  <TableCell>
                    <Box display="flex" gap={1}>
                      <Button
                        variant="outlined"
                        size="small"
                        startIcon={<ViewInArIcon />}
                        onClick={() => handleView3D(eq._id)}
                      >
                        3D
                      </Button>
                      {isTechnician && (
                        <Button
                          variant="contained"
                          size="small"
                          color="success"
                          startIcon={<CheckCircleIcon />}
                          onClick={() => {
                            console.log('Клик ТО выполнено (ближайшее):', eq._id, eq.name);
                            handleCompleteMaintenance(eq._id, eq.name);
                          }}
                          disabled={loading}
                        >
                          {loading ? '...' : 'ТО выполнено'}
                        </Button>
                      )}
                    </Box>
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h4">
          Обслуживание оборудования
        </Typography>
        <Button
          variant="contained"
          color="primary"
          onClick={handleCheckMaintenance}
          disabled={loading}
        >
          Проверить сейчас
        </Button>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {renderStatsCards()}

      <Tabs
        value={activeTab}
        onChange={handleTabChange}
        sx={{ mb: 2 }}
        indicatorColor="primary"
        textColor="primary"
      >
        <Tab
          label={
            <Badge
              badgeContent={pendingData.overdue.length + (pendingData.onReserve?.length || 0)}
              color="error"
              sx={{ '& .MuiBadge-badge': { right: -15 } }}
            >
              Просрочено ТО
            </Badge>
          }
        />
        <Tab
          label={
            <Badge
              badgeContent={pendingData.upcoming.length}
              color="warning"
              sx={{ '& .MuiBadge-badge': { right: -15 } }}
            >
              На обслуживании
            </Badge>
          }
        />
      </Tabs>

      {activeTab === 0 && renderOverdueTable()}

      {activeTab === 1 && renderUpcomingTable()}
    </Box>
  );
}

export default MaintenanceList;

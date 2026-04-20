import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Paper,
  Typography,
  Button,
  CircularProgress,
  Alert,
  Breadcrumbs,
  Link,
} from '@mui/material';
import {
  ArrowBack as ArrowBackIcon,
  Info as InfoIcon,
  Build as BuildIcon,
} from '@mui/icons-material';
import { getEquipmentById, getFaultyParts } from '../services/api';
import api from '../services/api';
import Equipment3DViewer from '../components/Equipment3DViewer';
import AssemblyPartsManager from '../components/AssemblyPartsManager';
import { useAuth } from '../contexts/AuthContext';

function Equipment3D() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, hasPermission } = useAuth();
  const [equipment, setEquipment] = useState(null);
  const [faultyParts, setFaultyParts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [repairing, setRepairing] = useState(false);

  // Проверяем может ли пользователь завершать ремонт (только technician)
  const canRepair = user?.role === 'technician';
  const canUpdateEquipment = hasPermission?.('update');

  const loadEquipment = useCallback(async () => {
    try {
      setLoading(true);
      console.log('🔄 ЗАГРУЗКА оборудования:', id);
      
      const [equipmentRes, faultyPartsRes] = await Promise.all([
        getEquipmentById(id),
        getFaultyParts(id)
      ]);
      
      console.log('✅ ДАННЫЕ ПОЛУЧЕНЫ:');
      console.log('  - Статус:', equipmentRes.data.status);
      console.log('  - Инвентарный номер:', equipmentRes.data.inventoryNumber);
      console.log('  - Название:', equipmentRes.data.name);
      
      setEquipment(equipmentRes.data);
      setFaultyParts(faultyPartsRes.data || []);
      setError(null);
      console.log('✅ СОСТОЯНИЕ ОБНОВЛЕНО');
      
    } catch (err) {
      console.error('❌ ОШИБКА ЗАГРУЗКИ:', err);
      setError('Ошибка загрузки данных оборудования');
    } finally {
      setLoading(false);
    }
  }, [id]);

  const handleCompleteRepair = async () => {
    try {
      setRepairing(true);
      const response = await api.post('/maintenance/repair/notify', {
        equipmentId: id,
        repairType: 'REPAIR_COMPLETED'
      });
      alert('Ремонт завершён: ' + response.data.message);
      // Перезагружаем данные
      await loadEquipment();
    } catch (err) {
      alert('Ошибка: ' + (err.response?.data?.error || err.message));
    } finally {
      setRepairing(false);
    }
  };

  const handleCompleteMaintenance = async () => {
    try {
      setRepairing(true);
      console.log('🔧 НАЧАЛО завершения ТО оборудования:', id);
      
      // Обновляем статус оборудования через специальный API для техника
      const token = localStorage.getItem('token');
      console.log('📤 ПОЛУЧЕН ТОКЕН:', token ? '✅' : '❌');
      
      const updateData = {
        status: 'В работе',
        lastMaintenanceDate: new Date()
      };
      console.log('📤 ОТПРАВКА ДАННЫХ:', updateData);
      console.log('URL:', `http://localhost:5000/api/equipment/${id}/maintenance-complete`);
      
      const response = await fetch(`http://localhost:5000/api/equipment/${id}/maintenance-complete`, {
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
      
      alert('✅ Техническое обслуживание завершено. Статус изменён на "В работе".');
      
      // Перезагружаем данные
      console.log('🔄 ПЕРЕЗАГРУЗКА ДАННЫХ...');
      await loadEquipment();
      console.log('✅ ДАННЫЕ ОБНОВЛЕНЫ');
      
    } catch (err) {
      console.error('❌ ОШИБКА ПРИ ЗАВЕРШЕНИИ ТО:', err);
      alert('❌ Ошибка: ' + (err.response?.data?.error || err.message));
    } finally {
      setRepairing(false);
    }
  };

  // Завершение ТО части (обновляет данные из ответа сервера)
  const handleCompletePartMaintenance = async (updatedParts) => {
    console.log('📥 handleCompletePartMaintenance вызван с данными:', updatedParts);
    if (updatedParts) {
      // Если данные получены из ответа сервера, обновляем напрямую
      console.log('🔄 Обновляем assemblyParts напрямую...');
      setEquipment(prev => {
        const newEquipment = {
          ...prev,
          assemblyParts: updatedParts
        };
        console.log('✅ Данные обновлены:', newEquipment.assemblyParts);
        return newEquipment;
      });
    } else {
      // Иначе загружаем заново
      console.log('🔄 Загружаем данные заново...');
      await loadEquipment();
    }
  };

  // Добавление части оборудования
  const handleAddPart = async (partData) => {
    try {
      const response = await api.post(`/equipment/${id}/assembly-parts`, partData);
      // Обновляем состояние локально
      setEquipment(prev => ({
        ...prev,
        assemblyParts: response.data.assemblyParts
      }));
      alert('Часть добавлена');
    } catch (err) {
      alert('Ошибка: ' + (err.response?.data?.error || err.message));
    }
  };

  // Редактирование части
  const handleEditPart = async (partId, partData) => {
    try {
      const response = await api.put(`/equipment/${id}/assembly-parts/${partId}`, partData);
      // Обновляем состояние локально
      setEquipment(prev => ({
        ...prev,
        assemblyParts: response.data.assemblyParts
      }));
      alert('Часть обновлена');
    } catch (err) {
      alert('Ошибка: ' + (err.response?.data?.error || err.message));
    }
  };

  // Удаление части
  const handleDeletePart = async (partId) => {
    try {
      const response = await api.delete(`/equipment/${id}/assembly-parts/${partId}`);
      // Обновляем состояние локально
      setEquipment(prev => ({
        ...prev,
        assemblyParts: response.data.assemblyParts
      }));
      alert('Часть удалена');
    } catch (err) {
      alert('Ошибка: ' + (err.response?.data?.error || err.message));
    }
  };

  useEffect(() => {
    loadEquipment();
    
    // Обработчик события завершения ТО
    const handleMaintenanceCompleted = (event) => {
      const { equipmentId, partId } = event.detail;
      console.log('📢 Получено событие maintenance-completed:', event.detail);
      
      // Если завершено ТО для текущего оборудования, обновляем данные
      if (equipmentId === id) {
        console.log('✅ Обновляем данные 3D модели...');
        loadEquipment();
      }
    };
    
    window.addEventListener('maintenance-completed', handleMaintenanceCompleted);
    
    return () => {
      window.removeEventListener('maintenance-completed', handleMaintenanceCompleted);
    };
  }, [loadEquipment]);

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return <Alert severity="error">{error}</Alert>;
  }

  if (!equipment) {
    return <Alert severity="warning">Оборудование не найдено</Alert>;
  }

  return (
    <Box>
      {/* Breadcrumbs */}
      <Breadcrumbs sx={{ mb: 2 }}>
        <Link
          component="button"
          variant="body1"
          onClick={() => navigate('/equipment')}
          sx={{ textDecoration: 'none', color: 'inherit', cursor: 'pointer', background: 'none', border: 'none', padding: 0 }}
        >
          Оборудование
        </Link>
        <Link
          component="button"
          variant="body1"
          onClick={() => navigate(`/equipment/${id}`)}
          sx={{ textDecoration: 'none', color: 'inherit', cursor: 'pointer', background: 'none', border: 'none', padding: 0 }}
        >
          {equipment.name}
        </Link>
        <Typography color="text.primary">3D Модель</Typography>
      </Breadcrumbs>

      {/* Header */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={2}>
          <Box>
            <Typography variant="h4" gutterBottom>
              3D Визуализация
            </Typography>
            <Typography variant="body1" color="text.secondary">
              {equipment.name} | Инв. №: {equipment.inventoryNumber}
            </Typography>
          </Box>
          <Box display="flex" gap={2}>
            <Button
              variant="outlined"
              startIcon={<ArrowBackIcon />}
              onClick={() => navigate(`/equipment/${id}`)}
            >
              К деталям
            </Button>
            {canRepair && faultyParts.length > 0 && (
              <Button
                variant="contained"
                color="success"
                startIcon={<BuildIcon />}
                onClick={handleCompleteRepair}
                disabled={repairing}
              >
                {repairing ? 'Завершение...' : 'Завершить ремонт'}
              </Button>
            )}
            {canRepair && equipment?.status === 'Техническое обслуживание' && (
              <Button
                variant="contained"
                color="info"
                startIcon={<BuildIcon />}
                onClick={handleCompleteMaintenance}
                disabled={repairing}
              >
                {repairing ? 'Завершение...' : 'Завершить ТО'}
              </Button>
            )}
            {canUpdateEquipment && (
              <Button
                variant="contained"
                startIcon={<InfoIcon />}
                onClick={() => navigate(`/equipment/${id}/edit`)}
              >
                Редактировать
              </Button>
            )}
          </Box>
        </Box>
      </Paper>

      {/* 3D Model */}
      <Equipment3DViewer 
        equipment={equipment} 
        faultyParts={faultyParts}
      />

      {/* Части оборудования с регламентом */}
      <Box sx={{ mt: 3 }}>
        <AssemblyPartsManager
          key={equipment.assemblyParts?.length || 0}
          equipmentId={id}
          parts={equipment.assemblyParts || []}
          onAdd={handleAddPart}
          onEdit={handleEditPart}
          onDelete={handleDeletePart}
          onCompleteMaintenance={handleCompletePartMaintenance}
        />
      </Box>

      {/* Equipment Info */}
      <Paper sx={{ p: 3, mt: 3 }}>
        <Typography variant="h6" gutterBottom>
          Информация об оборудовании
        </Typography>
        <Box display="grid" gridTemplateColumns={{ xs: '1fr', md: '1fr 1fr' }} gap={2}>
          <Box>
            <Typography variant="body2" color="text.secondary">
              Производитель
            </Typography>
            <Typography variant="body1">{equipment.manufacturer || '-'}</Typography>
          </Box>
          <Box>
            <Typography variant="body2" color="text.secondary">
              Модель
            </Typography>
            <Typography variant="body1">{equipment.model || '-'}</Typography>
          </Box>
          <Box>
            <Typography variant="body2" color="text.secondary">
              Статус
            </Typography>
            <Typography variant="body1">{equipment.status || '-'}</Typography>
          </Box>
          <Box>
            <Typography variant="body2" color="text.secondary">
              Местоположение
            </Typography>
            <Typography variant="body1">{equipment.location || '-'}</Typography>
          </Box>
        </Box>
      </Paper>
    </Box>
  );
}

export default Equipment3D;

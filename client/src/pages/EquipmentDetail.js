import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Paper,
  Typography,
  Grid,
  Chip,
  Button,
  CircularProgress,
  Alert,
  Divider,
  List,
  ListItem,
  ListItemText,
  Card,
  CardContent,
} from '@mui/material';
import {
  Edit as EditIcon,
  ArrowBack as ArrowBackIcon,
  ViewInAr as ViewInArIcon,
  Report as ReportIcon,
  Build as BuildIcon,
  CheckCircle as CheckCircleIcon,
  Warning as WarningIcon,
  Assignment as AssignmentIcon,
  Person as PersonIcon,
} from '@mui/icons-material';
import { format } from 'date-fns';
import { useAuth } from '../contexts/AuthContext';
import { getEquipmentById, notifyTechnicianInspection } from '../services/api';

function EquipmentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, hasPermission } = useAuth();
  const isAdmin = user?.role === 'admin';
  const canUpdateEquipment = hasPermission?.('update');
  
  const [equipment, setEquipment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Функция для отправки уведомления технику о проверке оборудования
  const handleNotifyTechnicianInspection = async () => {
    try {
      setLoading(true);
      const response = await notifyTechnicianInspection(id);
      alert(response.data?.message || 'Уведомление для техника успешно отправлено');
      // Обновляем данные оборудования
      loadEquipment();
    } catch (err) {
      const errorMessage = err.response?.data?.error || 'Ошибка при отправке уведомления технику';
      setError(errorMessage);
      console.error('Ошибка:', errorMessage);
      alert(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const loadEquipment = useCallback(async () => {
    try {
      setLoading(true);
      const response = await getEquipmentById(id);
      setEquipment(response.data);
      setError(null);
    } catch (err) {
      setError('Ошибка загрузки данных оборудования');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadEquipment();
  }, [loadEquipment]);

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

  const getConditionColor = (condition) => {
    const colors = {
      'Отличное': 'success',
      'Хорошее': 'info',
      'Удовлетворительное': 'warning',
      'Требует ремонта': 'error',
    };
    return colors[condition] || 'default';
  };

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
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Button
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate('/equipment')}
        >
          Назад к списку
        </Button>
        <Box display="flex" gap={2}>
          
          {isAdmin && equipment.status === 'На ремонте' && (
            <Button
              variant="outlined"
              startIcon={<ReportIcon />}
              onClick={handleNotifyTechnicianInspection}
              color="warning"
            >
              Отправить супер-техникому
            </Button>
          )}
          <Button
            variant="outlined"
            startIcon={<ViewInArIcon />}
            onClick={() => navigate(`/equipment/${id}/3d`)}
          >
            3D Модель
          </Button>
          {canUpdateEquipment && (
            <Button
              variant="contained"
              startIcon={<EditIcon />}
              onClick={() => navigate(`/equipment/${id}/edit`)}
            >
              Редактировать
            </Button>
          )}
        </Box>
      </Box>

      <Paper sx={{ p: 3 }}>
        <Box display="flex" justifyContent="space-between" alignItems="start" mb={3}>
          <Box>
            <Typography variant="h4" gutterBottom>
              {equipment.name}
            </Typography>
            <Typography variant="body1" color="text.secondary">
              Инвентарный номер: {equipment.inventoryNumber}
            </Typography>
          </Box>
          <Box>
            <Chip
              label={equipment.status}
              color={getStatusColor(equipment.status)}
              sx={{ mb: 1, display: 'block' }}
            />
            <Chip
              label={equipment.condition}
              color={getConditionColor(equipment.condition)}
            />
          </Box>
        </Box>

        <Divider sx={{ my: 3 }} />

        <Grid container spacing={3}>
          <Grid item xs={12} md={6}>
            <Typography variant="h6" gutterBottom>
              Основная информация
            </Typography>
            <List>
              <ListItem>
                <ListItemText
                  primary="Категория"
                  secondary={equipment.category?.name || '-'}
                />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Производитель"
                  secondary={equipment.manufacturer || '-'}
                />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Модель"
                  secondary={equipment.model || '-'}
                />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Серийный номер"
                  secondary={equipment.serialNumber || '-'}
                />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Местоположение"
                  secondary={equipment.location || '-'}
                />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Подразделение"
                  secondary={equipment.department || '-'}
                />
              </ListItem>
            </List>
          </Grid>

          <Grid item xs={12} md={6}>
            <Typography variant="h6" gutterBottom>
              Финансовая информация
            </Typography>
            <List>
              <ListItem>
                <ListItemText
                  primary="Дата приобретения"
                  secondary={
                    equipment.purchaseDate
                      ? format(new Date(equipment.purchaseDate), 'dd.MM.yyyy')
                      : '-'
                  }
                />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Стоимость приобретения"
                  secondary={
                    equipment.purchasePrice
                      ? `${equipment.purchasePrice.toLocaleString('ru-RU')} ₽`
                      : '-'
                  }
                />
              </ListItem>
            </List>

            <Typography variant="h6" gutterBottom sx={{ mt: 3 }}>
              Обслуживание
            </Typography>
            <List>
              <ListItem>
                <ListItemText
                  primary="Последнее обслуживание"
                  secondary={
                    equipment.lastMaintenanceDate
                      ? format(new Date(equipment.lastMaintenanceDate), 'dd.MM.yyyy')
                      : 'Не проводилось'
                  }
                />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Следующее обслуживание"
                  secondary={
                    equipment.nextMaintenanceDate
                      ? format(new Date(equipment.nextMaintenanceDate), 'dd.MM.yyyy')
                      : 'Не запланировано'
                  }
                />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Интервал обслуживания"
                  secondary={`${equipment.maintenanceInterval || 30} дней`}
                />
              </ListItem>
            </List>
          </Grid>

          {equipment.description && (
            <Grid item xs={12}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Описание
                  </Typography>
                  <Typography variant="body1">{equipment.description}</Typography>
                </CardContent>
              </Card>
            </Grid>
          )}

          {equipment.specifications && Object.keys(equipment.specifications).length > 0 && (
            <Grid item xs={12}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Технические характеристики
                  </Typography>
                  <List>
                    {Object.entries(equipment.specifications).map(([key, value]) => (
                      <ListItem key={key}>
                        <ListItemText
                          primary={key}
                          secondary={value}
                        />
                      </ListItem>
                    ))}
                  </List>
                </CardContent>
              </Card>
            </Grid>
          )}

          {(equipment.technicalPassport ||
            (equipment.logs && equipment.logs.length > 0)) && (
            <Grid item xs={12}>
              <Grid container spacing={3}>
                {equipment.technicalPassport && (
                  <Grid item xs={12} md={6}>
                    <Card>
                      <CardContent>
                        <Typography variant="h6" gutterBottom>
                          Паспорт оборудования
                        </Typography>

                        {equipment.technicalPassport.maintenanceRegulation && (
                          <>
                            <Typography variant="subtitle2" color="text.secondary">
                              Регламент обслуживания
                            </Typography>
                            <Typography variant="body2" sx={{ mb: 2 }}>
                              {equipment.technicalPassport.maintenanceRegulation}
                            </Typography>
                          </>
                        )}

                        {equipment.technicalPassport.technicalCharacteristics &&
                          Object.keys(
                            equipment.technicalPassport.technicalCharacteristics
                          ).length > 0 && (
                            <>
                              <Typography variant="subtitle2" color="text.secondary">
                                Тех. характеристики (паспорт)
                              </Typography>
                              <List dense>
                                {Object.entries(
                                  equipment.technicalPassport.technicalCharacteristics
                                ).map(([key, value]) => (
                                  <ListItem key={key}>
                                    <ListItemText primary={key} secondary={value} />
                                  </ListItem>
                                ))}
                              </List>
                            </>
                          )}

                        {(equipment.technicalPassport.model3dUrl ||
                          equipment.technicalPassport.photoUrl) && (
                          <>
                            <Divider sx={{ my: 2 }} />
                            {equipment.technicalPassport.model3dUrl && (
                              <Typography variant="body2" sx={{ mb: 1 }}>
                                3D модель:{' '}
                                <a
                                  href={equipment.technicalPassport.model3dUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  открыть в новой вкладке
                                </a>
                              </Typography>
                            )}
                            {equipment.technicalPassport.photoUrl && (
                              <Box
                                component="img"
                                src={equipment.technicalPassport.photoUrl}
                                alt={equipment.name}
                                sx={{
                                  maxWidth: '100%',
                                  maxHeight: 240,
                                  objectFit: 'contain',
                                  borderRadius: 1,
                                  border: '1px solid #eee',
                                }}
                              />
                            )}
                          </>
                        )}
                      </CardContent>
                    </Card>
                  </Grid>
                )}

                {equipment.logs && equipment.logs.length > 0 && (
                  <Grid item xs={12} md={6}>
                    <Card>
                      <CardContent>
                        <Typography variant="h6" gutterBottom>
                          Журнал событий
                        </Typography>
                        <List dense>
                          {equipment.logs
                            .slice()
                            .sort(
                              (a, b) =>
                                new Date(b.timestamp || b.createdAt) -
                                new Date(a.timestamp || a.createdAt)
                            )
                            .slice(0, 20)
                            .map((log, index) => {
                              // Определяем иконку для типа события
                              const getEventIcon = (eventType) => {
                                switch(eventType) {
                                  case 'PART_MAINTENANCE_COMPLETED':
                                    return <CheckCircleIcon color="success" fontSize="small" />;
                                  case 'PART_MAINTENANCE_STARTED':
                                    return <BuildIcon color="info" fontSize="small" />;
                                  case 'PART_MAINTENANCE_NEEDED':
                                    return <WarningIcon color="warning" fontSize="small" />;
                                  case 'MAINTENANCE_REQUIRED':
                                    return <AssignmentIcon color="warning" fontSize="small" />;
                                  case 'REPAIR_COMPLETED':
                                    return <CheckCircleIcon color="success" fontSize="small" />;
                                  case 'PART_REPAIRED':
                                    return <BuildIcon color="info" fontSize="small" />;
                                  default:
                                    return <ReportIcon fontSize="small" color="action" />;
                                }
                              };

                              // Перевод типа события на русский
                              const getEventTypeName = (eventType) => {
                                switch(eventType) {
                                  case 'PART_MAINTENANCE_COMPLETED':
                                    return 'ТО завершено';
                                  case 'PART_MAINTENANCE_STARTED':
                                    return 'ТО начато';
                                  case 'PART_MAINTENANCE_NEEDED':
                                    return 'Требуется ТО части';
                                  case 'MAINTENANCE_REQUIRED':
                                    return 'Требуется ТО оборудования';
                                  case 'REPAIR_COMPLETED':
                                    return 'Ремонт завершён';
                                  case 'PART_REPAIRED':
                                    return 'Часть отремонтирована';
                                  default:
                                    return eventType;
                                }
                              };

                              // Извлекаем имя техника из сообщения если есть
                              const extractTechnicianName = (message) => {
                                if (!message) return null;
                                const match = message.match(/Техник\s+([А-Яа-яЁё]+\s+[А-Яа-яЁё]+)/i);
                                if (match) return match[1];
                                
                                const match2 = message.match(/([А-Яа-яЁё]+\s+[А-Яа-яЁё\.]+)\s+(начал|завершил)/i);
                                if (match2) return match2[1];
                                
                                return null;
                              };

                              const technicianName = extractTechnicianName(log.message);

                              return (
                                <ListItem
                                  key={`${log._id || index}`}
                                  alignItems="flex-start"
                                  sx={{
                                    bgcolor: index % 2 === 0 ? 'background.paper' : 'background.default',
                                    borderRadius: 1,
                                    mb: 0.5
                                  }}
                                >
                                  <ListItemText
                                    primary={
                                      <Box
                                        display="flex"
                                        justifyContent="space-between"
                                        alignItems="center"
                                        mb={0.5}
                                      >
                                        <Box display="flex" alignItems="center" gap={1}>
                                          {getEventIcon(log.eventType)}
                                          <Typography variant="body2" fontWeight="bold">
                                            {format(
                                              new Date(log.timestamp || log.createdAt),
                                              'dd.MM.yyyy HH:mm'
                                            )}
                                          </Typography>
                                        </Box>
                                        <Box>
                                          <Chip
                                            label={log.level || 'info'}
                                            size="small"
                                            sx={{ mr: 1 }}
                                            color={
                                              log.level === 'error'
                                                ? 'error'
                                                : log.level === 'warning'
                                                ? 'warning'
                                                : 'default'
                                            }
                                          />
                                          {log.statusAfter && (
                                            <Chip
                                              label={log.statusAfter}
                                              size="small"
                                              variant="outlined"
                                            />
                                          )}
                                        </Box>
                                      </Box>
                                    }
                                    secondary={
                                      <>
                                        <Typography
                                          variant="caption"
                                          color="primary.main"
                                          display="block"
                                          fontWeight="bold"
                                          mb={0.5}
                                        >
                                          {getEventTypeName(log.eventType)}
                                        </Typography>
                                        {log.message && (
                                          <Typography variant="body2" sx={{ mb: 0.5 }}>
                                            {log.message}
                                          </Typography>
                                        )}
                                        {technicianName && (
                                          <Box display="flex" alignItems="center" gap={0.5} mt={0.5}>
                                            <PersonIcon fontSize="small" color="action" />
                                            <Typography variant="caption" color="text.secondary">
                                              Техник: {technicianName}
                                            </Typography>
                                          </Box>
                                        )}
                                      </>
                                    }
                                  />
                                </ListItem>
                              );
                            })}
                        </List>
                      </CardContent>
                    </Card>
                  </Grid>
                )}
              </Grid>
            </Grid>
          )}
        </Grid>
      </Paper>
    </Box>
  );
}

export default EquipmentDetail;

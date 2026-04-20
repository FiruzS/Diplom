import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  CircularProgress,
  Alert,
  Chip,
  IconButton,
} from '@mui/material';
import { Delete as DeleteIcon, Upload as UploadIcon } from '@mui/icons-material';
import FileUpload from '../components/FileUpload';
import { getEquipmentById, createEquipment, updateEquipment, getCategories } from '../services/api';

function EquipmentForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(isEdit);
  const [error, setError] = useState(null);
  const [categories, setCategories] = useState([]);
  const [formData, setFormData] = useState({
    inventoryNumber: '',
    name: '',
    category: '',
    manufacturer: '',
    model: '',
    serialNumber: '',
    purchaseDate: '',
    purchasePrice: '',
    location: 'Склад',
    department: 'Производство',
    status: 'В работе',
    condition: 'Хорошее',
    description: '',
    maintenanceInterval: 30,
    passportMaintenanceRegulation: '',
    passportModel3dUrl: '',
    passportTechnicalCharacteristics: '',
    model3DFile: '',
  });
  const [selected3DFile, setSelected3DFile] = useState(null);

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
      setLoadingData(true);
      const response = await getEquipmentById(id);
      const eq = response.data;
      setFormData({
        inventoryNumber: eq.inventoryNumber || '',
        name: eq.name || '',
        category: eq.category?._id || eq.category || '',
        manufacturer: eq.manufacturer || '',
        model: eq.model || '',
        serialNumber: eq.serialNumber || '',
        purchaseDate: eq.purchaseDate ? new Date(eq.purchaseDate).toISOString().split('T')[0] : '',
        purchasePrice: eq.purchasePrice || '',
        location: eq.location || 'Склад',
        department: eq.department || 'Производство',
        status: eq.status || 'В работе',
        condition: eq.condition || 'Хорошее',
        description: eq.description || '',
        maintenanceInterval: eq.maintenanceInterval || 30,
        passportMaintenanceRegulation: eq.technicalPassport?.maintenanceRegulation || '',
        passportModel3dUrl: eq.technicalPassport?.model3dUrl || '',
        passportTechnicalCharacteristics: eq.technicalPassport?.technicalCharacteristics
          ? Object.entries(eq.technicalPassport.technicalCharacteristics)
              .map(([key, value]) => `${key}: ${value}`)
              .join('\n')
          : '',
        model3DFile: eq.model3DFile || '',
      });
    } catch (err) {
      setError('Ошибка загрузки данных оборудования');
      console.error(err);
    } finally {
      setLoadingData(false);
    }
  }, [id]);

  useEffect(() => {
    loadCategories();
    if (isEdit) {
      loadEquipment();
    }
  }, [isEdit, id, loadCategories, loadEquipment]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleFileSelect = (fileData) => {
    setSelected3DFile(fileData);
    // Сохраняем имя файла для отправки на сервер
    setFormData((prev) => ({
      ...prev,
      model3DFile: `uploads/${fileData.name}`,
    }));
  };

  const handleRemoveFile = () => {
    setSelected3DFile(null);
    setFormData((prev) => ({
      ...prev,
      model3DFile: '',
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const passportTechChars = {};
      if (formData.passportTechnicalCharacteristics) {
        formData.passportTechnicalCharacteristics
          .split('\n')
          .map((line) => line.trim())
          .filter((line) => line.length > 0)
          .forEach((line) => {
            const [key, ...rest] = line.split(':');
            const value = rest.join(':').trim();
            if (key && value) {
              passportTechChars[key.trim()] = value;
            }
          });
      }

      const technicalPassport =
        formData.passportMaintenanceRegulation ||
        formData.passportModel3dUrl ||
        Object.keys(passportTechChars).length > 0
          ? {
              maintenanceRegulation: formData.passportMaintenanceRegulation || undefined,
              model3dUrl: formData.passportModel3dUrl || undefined,
              technicalCharacteristics:
                Object.keys(passportTechChars).length > 0 ? passportTechChars : undefined,
            }
          : undefined;

      const data = {
        ...formData,
        purchaseDate: formData.purchaseDate || undefined,
        purchasePrice: formData.purchasePrice ? parseFloat(formData.purchasePrice) : undefined,
        maintenanceInterval: parseInt(formData.maintenanceInterval) || 30,
        technicalPassport,
        // Не сохраняем model3DFile здесь - он сохранится после загрузки файла
      };

      let equipmentId = id;
      
      if (isEdit) {
        await updateEquipment(id, data);
      } else {
        // Сначала создаём оборудование
        const created = await createEquipment(data);
        equipmentId = created._id;
      }

      // Если выбран 3D файл, загружаем его на сервер
      if (selected3DFile && selected3DFile.file) {
        const formDataUpload = new FormData();
        formDataUpload.append('model', selected3DFile.file);

        const uploadResponse = await fetch(`http://localhost:5000/api/equipment/${equipmentId}/upload-model`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
          },
          body: formDataUpload,
        });

        if (!uploadResponse.ok) {
          const errorData = await uploadResponse.json();
          throw new Error(errorData.error || 'Ошибка загрузки файла');
        }

        const uploadResult = await uploadResponse.json();
        console.log('Файл успешно загружен:', uploadResult.path);
      }

      navigate('/equipment');
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Ошибка сохранения оборудования');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loadingData) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        {isEdit ? 'Редактирование оборудования' : 'Добавление оборудования'}
      </Typography>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Paper sx={{ p: 3, mt: 2 }}>
        <form onSubmit={handleSubmit}>
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                required
                label="Инвентарный номер"
                name="inventoryNumber"
                value={formData.inventoryNumber}
                onChange={handleChange}
                disabled={isEdit}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                required
                label="Название"
                name="name"
                value={formData.name}
                onChange={handleChange}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth required>
                <InputLabel>Категория</InputLabel>
                <Select
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  label="Категория"
                >
                  {categories.map((cat) => (
                    <MenuItem key={cat._id} value={cat._id}>
                      {cat.icon} {cat.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Производитель"
                name="manufacturer"
                value={formData.manufacturer}
                onChange={handleChange}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Модель"
                name="model"
                value={formData.model}
                onChange={handleChange}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Серийный номер"
                name="serialNumber"
                value={formData.serialNumber}
                onChange={handleChange}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                type="date"
                label="Дата приобретения"
                name="purchaseDate"
                value={formData.purchaseDate}
                onChange={handleChange}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                type="number"
                label="Стоимость приобретения (₽)"
                name="purchasePrice"
                value={formData.purchasePrice}
                onChange={handleChange}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Местоположение"
                name="location"
                value={formData.location}
                onChange={handleChange}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Подразделение"
                name="department"
                value={formData.department}
                onChange={handleChange}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth>
                <InputLabel>Статус</InputLabel>
                <Select
                  name="status"
                  value={formData.status}
                  onChange={handleChange}
                  label="Статус"
                >
                  <MenuItem value="В работе">В работе</MenuItem>
                  <MenuItem value="На ремонте">На ремонте</MenuItem>
                  <MenuItem value="В резерве">В резерве</MenuItem>
                  <MenuItem value="Техническое обслуживание">Техническое обслуживание</MenuItem>
                  <MenuItem value="Списано">Списано</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth>
                <InputLabel>Состояние</InputLabel>
                <Select
                  name="condition"
                  value={formData.condition}
                  onChange={handleChange}
                  label="Состояние"
                >
                  <MenuItem value="Отличное">Отличное</MenuItem>
                  <MenuItem value="Хорошее">Хорошее</MenuItem>
                  <MenuItem value="Удовлетворительное">Удовлетворительное</MenuItem>
                  <MenuItem value="Требует ремонта">Требует ремонта</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                type="number"
                label="Интервал обслуживания (дней)"
                name="maintenanceInterval"
                value={formData.maintenanceInterval}
                onChange={handleChange}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                multiline
                rows={4}
                label="Регламент обслуживания"
                name="passportMaintenanceRegulation"
                value={formData.passportMaintenanceRegulation}
                onChange={handleChange}
                helperText="Опишите регламент технического обслуживания оборудования"
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                multiline
                rows={4}
                label="Описание"
                name="description"
                value={formData.description}
                onChange={handleChange}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                multiline
                rows={4}
                label="Тех. характеристики (паспорт) — по одной в строке, формат: Ключ: Значение"
                name="passportTechnicalCharacteristics"
                value={formData.passportTechnicalCharacteristics}
                onChange={handleChange}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              {/* Загрузка 3D модели */}
              <Typography variant="subtitle2" gutterBottom>
                3D модель оборудования (GLB/GLTF/STL/STEP)
              </Typography>
              
              {selected3DFile ? (
                <Paper variant="outlined" sx={{ p: 2, mb: 2, bgcolor: 'primary.light' }}>
                  <Box display="flex" justifyContent="space-between" alignItems="center">
                    <Box display="flex" alignItems="center" gap={2}>
                      <UploadIcon color="primary" />
                      <Box>
                        <Typography variant="body1" fontWeight="bold">
                          {selected3DFile.name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {(selected3DFile.size / (1024 * 1024)).toFixed(2)} МБ
                        </Typography>
                      </Box>
                    </Box>
                    <IconButton onClick={handleRemoveFile} color="error" size="small">
                      <DeleteIcon />
                    </IconButton>
                  </Box>
                </Paper>
              ) : (
                <FileUpload
                  onFileSelect={handleFileSelect}
                  acceptedFormats={['.glb', '.gltf', '.stl', '.stp', '.step']}
                  maxFileSize={50}
                />
              )}
              
              <Typography variant="subtitle2" gutterBottom sx={{ mt: 2 }}>
                Расписание ТО для частей оборудования
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                Добавьте периодичность обслуживания для каждой части
              </Typography>
            </Grid>
            <Grid item xs={12}>
              <Box display="flex" gap={2} justifyContent="flex-end">
                <Button
                  variant="outlined"
                  onClick={() => navigate('/equipment')}
                  disabled={loading}
                >
                  Отмена
                </Button>
                <Button
                  type="submit"
                  variant="contained"
                  disabled={loading}
                >
                  {loading ? <CircularProgress size={24} /> : isEdit ? 'Сохранить' : 'Создать'}
                </Button>
              </Box>
            </Grid>
          </Grid>
        </form>
      </Paper>
    </Box>
  );
}

export default EquipmentForm;

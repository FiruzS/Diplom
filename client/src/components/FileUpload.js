import React from 'react';
import { Box, Button, Typography, Paper } from '@mui/material';
import { CloudUpload as UploadIcon } from '@mui/icons-material';

function FileUpload({ onFileSelect, acceptedFormats = ['.glb', '.gltf', '.stl', '.stp', '.step'], maxFileSize = 50 }) {
  const handleFileChange = (event) => {
    const file = event.target.files[0];
    
    if (!file) return;
    
    // Проверка размера файла (в МБ)
    const fileSizeMB = file.size / (1024 * 1024);
    if (fileSizeMB > maxFileSize) {
      alert(`Файл слишком большой. Максимальный размер: ${maxFileSize} МБ`);
      event.target.value = '';
      return;
    }
    
    // Проверка формата
    const fileExtension = file.name.split('.').pop().toLowerCase();
    if (!acceptedFormats.includes('.' + fileExtension)) {
      alert(`Неподдерживаемый формат файла. Допустимые форматы: ${acceptedFormats.join(', ')}`);
      event.target.value = '';
      return;
    }
    
    // Создаем URL для файла
    const fileUrl = URL.createObjectURL(file);
    
    // Передаем информацию о файле
    onFileSelect({
      file,
      url: fileUrl,
      name: file.name,
      size: file.size
    });
    
    // Очищаем input
    event.target.value = '';
  };

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 3,
        textAlign: 'center',
        border: '2px dashed',
        borderColor: 'primary.main',
        bgcolor: 'rgba(0, 0, 0, 0.02)',
        '&:hover': {
          borderColor: 'primary.dark',
          bgcolor: 'rgba(0, 0, 0, 0.04)',
        },
        cursor: 'pointer',
        transition: 'all 0.2s',
      }}
    >
      <input
        accept={acceptedFormats.join(',')}
        style={{ display: 'none' }}
        id="file-upload"
        type="file"
        onChange={handleFileChange}
      />
      <label htmlFor="file-upload">
        <Box sx={{ py: 2 }}>
          <UploadIcon sx={{ fontSize: 48, color: 'primary.main', mb: 1 }} />
          <Typography variant="h6" gutterBottom>
            Перетащите файл сюда или нажмите для выбора
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Поддерживаемые форматы: {acceptedFormats.join(', ')}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Максимальный размер файла: {maxFileSize} МБ
          </Typography>
        </Box>
        <Button variant="contained" component="span" startIcon={<UploadIcon />}>
          Выбрать файл
        </Button>
      </label>
    </Paper>
  );
}

export default FileUpload;

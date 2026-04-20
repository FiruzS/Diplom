import React, { useState, useRef } from 'react';
import { Canvas, useLoader } from '@react-three/fiber';
import { OrbitControls, Stage } from '@react-three/drei';
import * as THREE from 'three';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';
import { Box, Typography, Paper, Button, List, ListItem, ListItemText, Divider, IconButton, TextField, Grid, Chip, Alert } from '@mui/material';
import { ViewInAr as ViewInArIcon, Add as AddIcon, Delete as DeleteIcon, Edit as EditIcon, Warning as WarningIcon, Build as BuildIcon, CheckCircle as CheckCircleIcon } from '@mui/icons-material';

// Компонент для загрузки STL модели
function STLModel({ url, selectedPart, setSelectedPart }) {
  const geometry = useLoader(STLLoader, url);
  const groupRef = useRef();
  const material = new THREE.MeshStandardMaterial({ 
    color: '#80858c',
    roughness: 0.5,
    metalness: 0.5
  });
  
  return (
    <mesh 
      ref={groupRef}
      geometry={geometry} 
      material={material}
      scale={2}
      onClick={(e) => {
        e.stopPropagation();
        if (e.object.name) {
          setSelectedPart(e.object.name);
        }
      }}
    />
  );
}

// Компонент для загрузки GLB/GLTF модели
function GLTFModel({ url, selectedPart, setSelectedPart }) {
  const { scene } = useLoader(GLTFLoader, url);
  const groupRef = useRef();
  
  return (
    <primitive 
      object={scene} 
      ref={groupRef}
      scale={2}
      onClick={(e) => {
        e.stopPropagation();
        if (e.object.name) {
          setSelectedPart(e.object.name);
        }
      }}
    />
  );
}

// Компонент-заглушка для STEP файлов
function STEPPlaceholder() {
  return (
    <group>
      <ambientLight intensity={0.5} />
      <pointLight position={[10, 10, 10]} intensity={1} />
      <mesh>
        <boxGeometry args={[2, 2, 2]} />
        <meshStandardMaterial color="#ff0000" />
      </mesh>
    </group>
  );
}

// Главный компонент Model с автоматическим определением типа файла
function Model({ url, selectedPart, setSelectedPart }) {
  // Определяем тип файла по расширению
  const fileExtension = url.split('.').pop().toLowerCase();
  
  // Выбираем соответствующий компонент
  if (fileExtension === 'stl') {
    return <STLModel url={url} selectedPart={selectedPart} setSelectedPart={setSelectedPart} />;
  } else if (['glb', 'gltf'].includes(fileExtension)) {
    return <GLTFModel url={url} selectedPart={selectedPart} setSelectedPart={setSelectedPart} />;
  } else if (['stp', 'step'].includes(fileExtension)) {
    return <STEPPlaceholder />;
  } else {
    // По умолчанию пробуем GLTFLoader
    return <GLTFModel url={url} selectedPart={selectedPart} setSelectedPart={setSelectedPart} />;
  }
}

// Компонент для отображения 3D модели из файла
function ModelViewer({ modelUrl, assemblyParts }) {
  const [selectedPart, setSelectedPart] = useState(null);

  return (
    <Paper elevation={3} sx={{ p: 2, height: '100%' }}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h5" component="h2">
          <ViewInArIcon sx={{ mr: 1, verticalAlign: 'middle' }} />
          3D Модель Оборудования
        </Typography>
        {selectedPart && (
          <Typography variant="body2" color="primary">
            Выбрано: {selectedPart}
          </Typography>
        )}
      </Box>

      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        🖱️ Левая кнопка - вращение | 🔍 Колесо мыши - масштаб (быстро) | 🖱️ Правая кнопка - перемещение
      </Typography>

      {/* 3D Canvas */}
      <Box 
        sx={{ 
          height: 500, 
          width: '100%', 
          bgcolor: '#191920', 
          borderRadius: 1,
          overflow: 'hidden',
          mb: 3
        }}
      >
        {modelUrl ? (
          <Canvas 
            camera={{ 
              position: [8, 8, 8], // Камера дальше от объекта
              fov: 45,             // Поле зрения
              near: 0.1,           // Ближняя граница отсечения
              far: 1000            // Дальняя граница отсечения
            }} 
            gl={{ 
              antialias: true,     // Сглаживание
              alpha: true
            }}
            dpr={[1, 2]}           // Плотность пикселей для чёткости
          >
            <color attach="background" args={['#191920']} />
            <Stage 
              environment="city" 
              intensity={0.8}      // Ярче освещение
              contactShadow={true} // Тени
              adjustCamera={false} // Не корректировать камеру автоматически
            >
              <Model url={modelUrl} selectedPart={selectedPart} setSelectedPart={setSelectedPart} />
            </Stage>
            <OrbitControls 
              enablePan={true}           // Перемещение правой кнопкой
              enableZoom={true}          // Масштаб колесом
              enableRotate={true}        // Вращение левой кнопкой
              minDistance={1.5}          // Минимальное приближение (ещё меньше!)
              maxDistance={100}          // Максимальное удаление (увеличено)
              zoomSpeed={2.0}            // Скорость зума x2.0 (ещё быстрее!)
              rotateSpeed={1.2}          // Скорость вращения
              panSpeed={1.0}             // Скорость перемещения
              dampingFactor={0.1}        // Плавность инерции
              autoRotate={!selectedPart} // Авто-вращение если ничего не выбрано
              autoRotateSpeed={0.5}      // Скорость авто-вращения
              makeDefault={true}         // Сделать контролами по умолчанию
            />
            {/* Дополнительный свет для лучшей видимости */}
            <ambientLight intensity={0.5} />
            <directionalLight 
              position={[5, 5, 5]} 
              intensity={1} 
              castShadow
            />
          </Canvas>
        ) : (
          <Box 
            display="flex" 
            justifyContent="center" 
            alignItems="center" 
            height="100%"
            sx={{ color: '#666' }}
          >
            <Typography variant="h6" align="center">
              3D модель не загружена. Загрузите файл в формате GLB, GLTF, STL или STEP в настройках оборудования.
            </Typography>
          </Box>
        )}
      </Box>
      {/* Список деталей с их статусами */}
      {assemblyParts && assemblyParts.length > 0 && (
        <Box sx={{ mt: 2 }}>
          <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <BuildIcon /> Статус деталей
          </Typography>
          
          {/* Предупреждение о сломанных деталях */}
          {assemblyParts.some(p => p.status === 'Сломана') && (
            <Alert 
              severity="error" 
              sx={{ 
                mb: 2, 
                animation: 'pulse 1.5s infinite',
                '@keyframes pulse': {
                  '0%, 100%': { opacity: 1 },
                  '50%': { opacity: 0.7 }
                }
              }}
            >
              <strong>⚠️ ВНИМАНИЕ!</strong> Обнаружены сломанные детали. Оборудование требует ремонта!
            </Alert>
          )}
          
          <Grid container spacing={1}>
            {assemblyParts.map((part, index) => {
              const isFaulty = part.status === 'Сломана';
              const needsMaintenance = part.status === 'ТО';
              
              return (
                <Grid item xs={12} sm={6} md={4} key={part._id || index}>
                  <Paper
                    elevation={isFaulty ? 6 : 1}
                    sx={{
                      p: 1.5,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1,
                      bgcolor: isFaulty ? '#ffebee' : needsMaintenance ? '#fff3e0' : '#f5f5f5',
                      border: isFaulty ? '2px solid #f44336' : needsMaintenance ? '2px solid #ff9800' : '1px solid #e0e0e0',
                      animation: isFaulty ? 'flash-border 1s infinite' : 'none',
                      '@keyframes flash-border': {
                        '0%, 100%': { borderColor: '#f44336' },
                        '50%': { borderColor: '#ff1744' }
                      },
                      transition: 'all 0.3s ease'
                    }}
                  >
                    {/* Иконка статуса */}
                    {isFaulty ? (
                      <WarningIcon 
                        color="error" 
                        sx={{ 
                          fontSize: 28,
                          animation: 'shake 0.5s infinite',
                          '@keyframes shake': {
                            '0%, 100%': { transform: 'rotate(0deg)' },
                            '25%': { transform: 'rotate(-10deg)' },
                            '75%': { transform: 'rotate(10deg)' }
                          }
                        }} 
                      />
                    ) : needsMaintenance ? (
                      <BuildIcon color="warning" sx={{ fontSize: 28 }} />
                    ) : (
                      <CheckCircleIcon color="success" sx={{ fontSize: 28 }} />
                    )}
                    
                    {/* Название и статус */}
                    <Box sx={{ flexGrow: 1 }}>
                      <Typography 
                        variant="body1" 
                        fontWeight={isFaulty ? 'bold' : 'medium'}
                        color={isFaulty ? 'error' : 'textPrimary'}
                      >
                        {part.name}
                      </Typography>
                      <Chip
                        label={part.status || 'ОК'}
                        size="small"
                        color={isFaulty ? 'error' : needsMaintenance ? 'warning' : 'success'}
                        sx={{ 
                          fontWeight: 'bold',
                          mt: 0.5
                        }}
                      />
                    </Box>
                  </Paper>
                </Grid>
              );
            })}
          </Grid>
        </Box>
      )}
    </Paper>
  );
}

export default ModelViewer;

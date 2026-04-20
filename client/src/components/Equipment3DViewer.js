import React from 'react';
import ModelViewer from './ModelViewer';

// Главный компонент
function Equipment3DViewer({ equipment, faultyParts = [] }) {
  // Получаем URL модели и преобразуем относительный путь в абсолютный URL
  let modelUrl = equipment?.technicalPassport?.model3dUrl || equipment?.model3DFile;
  
  // Если это относительный путь (начинается с uploads/), добавляем базовый URL сервера
  if (modelUrl && modelUrl.startsWith('uploads/')) {
    modelUrl = `http://localhost:5000/${modelUrl}`;
  }
  
  const assemblyParts = equipment?.assemblyParts || [];

  return (
    <ModelViewer 
      modelUrl={modelUrl}
      assemblyParts={assemblyParts}
    />
  );
}

export default Equipment3DViewer;

const mongoose = require('mongoose');
const Equipment = require('../models/Equipment');

async function deletePartsDirectly() {
  try {
    await mongoose.connect('mongodb://localhost:27017/equipment_db');
    console.log('✅ Подключено к MongoDB\n');

    const Equipment = mongoose.model('Equipment');

    // Находим EQ-001 и удаляем "Станина"
    console.log('🔍 Поиск EQ-001 (Токарный станок ЧПУ)...');
    const eq001 = await Equipment.findOne({ inventoryNumber: 'EQ-001' });
    
    if (eq001) {
      // Используем прямой запрос к MongoDB для обхода валидации
      await Equipment.updateOne(
        { _id: eq001._id },
        { $pull: { assemblyParts: { name: 'Станина' } } }
      );
      
      console.log('   ✅ Часть "Станина" удалена из EQ-001\n');
    } else {
      console.log('   ❌ EQ-001 не найден\n');
    }

    // Находим EQ-002 и удаляем "Консоль"
    console.log('🔍 Поиск EQ-002 (Фрезерный станок)...');
    const eq002 = await Equipment.findOne({ inventoryNumber: 'EQ-002' });
    
    if (eq002) {
      // Используем прямой запрос к MongoDB для обхода валидации
      await Equipment.updateOne(
        { _id: eq002._id },
        { $pull: { assemblyParts: { name: 'Консоль' } } }
      );
      
      console.log('   ✅ Часть "Консоль" удалена из EQ-002\n');
    } else {
      console.log('   ❌ EQ-002 не найден\n');
    }

    console.log('===========================================');
    console.log('🎉 ГОТОВО! Две просроченные задачи удалены.');
    console.log('===========================================\n');

    await mongoose.connection.close();
    console.log('👋 Соединение закрыто');
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

deletePartsDirectly();

const mongoose = require('mongoose');
const Equipment = require('../models/Equipment');
const User = require('../models/User');

async function forceClearLastMaintenanceBy() {
  try {
    await mongoose.connect('mongodb://localhost:27017/equipment_db');
    console.log('✅ Подключено к MongoDB\n');

    // Находим всех техников для возможной замены
    const technicians = await User.find({ role: 'technician' });
    console.log(`📋 Найдено техников: ${technicians.length}`);
    
    if (technicians.length > 0) {
      console.log('Техники:');
      technicians.forEach(t => console.log(`   - ${t.fullName} (${t.username}) ID: ${t._id}`));
    }
    console.log('');

    const equipmentList = await Equipment.find({ 'assemblyParts.0': { $exists: true } });
    let updatedCount = 0;
    let clearedCount = 0;

    console.log('=== ПРИНУДИТЕЛЬНАЯ ОЧИСТКА lastMaintenanceBy ===\n');

    for (const equipment of equipmentList) {
      let needsUpdate = false;
      
      for (let i = 0; i < equipment.assemblyParts.length; i++) {
        const part = equipment.assemblyParts[i];
        
        if (part.lastMaintenanceBy && typeof part.lastMaintenanceBy === 'string') {
          console.log(`⚠️  Найдено строковое значение:`);
          console.log(`   Оборудование: ${equipment.name} (${equipment.inventoryNumber})`);
          console.log(`   Часть: ${part.name}`);
          console.log(`   Значение: "${part.lastMaintenanceBy}"`);
          
          // Пытаемся найти техника по имени
          const technician = await User.findOne({
            $or: [
              { fullName: part.lastMaintenanceBy },
              { username: part.lastMaintenanceBy }
            ]
          });
          
          if (technician) {
            console.log(`   ✅ Найден техник: ${technician.fullName} (ID: ${technician._id})`);
            part.lastMaintenanceBy = technician._id;
          } else {
            console.log(`   ❌ Техник не найден. Очищаем поле.`);
            part.lastMaintenanceBy = undefined;
            clearedCount++;
          }
          
          needsUpdate = true;
          console.log('');
        }
      }
      
      if (needsUpdate) {
        try {
          await equipment.save();
          updatedCount++;
          console.log(`   ✅ Сохранено\n`);
        } catch (saveError) {
          console.error(`   ❌ Ошибка сохранения: ${saveError.message}`);
          console.error(`   Пробуем сохранить без lastMaintenanceBy...\n`);
          
          // Если не сохраняется, очищаем все проблемные поля
          for (let i = 0; i < equipment.assemblyParts.length; i++) {
            equipment.assemblyParts[i].lastMaintenanceBy = undefined;
          }
          await equipment.save();
          updatedCount++;
          clearedCount += equipment.assemblyParts.length;
        }
      }
    }

    console.log('===========================================');
    console.log('🎉 ОЧИСТКА ЗАВЕРШЕНА!');
    console.log('===========================================');
    console.log(`✅ Обновлён записей оборудования: ${updatedCount}`);
    console.log(`✅ Очищено/Заменено полей: ${clearedCount}`);
    console.log('===========================================\n');

    await mongoose.connection.close();
    console.log('👋 Соединение закрыто');
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

forceClearLastMaintenanceBy();

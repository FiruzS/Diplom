const mongoose = require('mongoose');
const Equipment = require('../models/Equipment');

async function clearOldMaintenanceData() {
  try {
    await mongoose.connect('mongodb://localhost:27017/equipment_db');
    console.log('✅ Подключено к MongoDB\n');

    // Находим всё оборудование с частями
    const equipmentList = await Equipment.find({ 'assemblyParts.0': { $exists: true } });
    
    let updatedCount = 0;
    let totalCleared = 0;

    console.log('📋 Найдено оборудования с частями:', equipmentList.length);
    console.log('\n=== ОЧИСТКА ДАННЫХ В ЧАСТЯХ ===\n');

    for (const equipment of equipmentList) {
      let needsUpdate = false;
      
      for (let i = 0; i < equipment.assemblyParts.length; i++) {
        const part = equipment.assemblyParts[i];
        
        // Проверяем есть ли старые данные которые нужно очистить
        if (part.lastMaintenanceBy && typeof part.lastMaintenanceBy === 'string') {
          console.log(`⚠️  Найдено устаревшее поле lastMaintenanceBy (строка):`);
          console.log(`   Оборудование: ${equipment.name} (${equipment.inventoryNumber})`);
          console.log(`   Часть: ${part.name}`);
          console.log(`   Значение: ${part.lastMaintenanceBy}`);
          
          // Очищаем строковое значение
          part.lastMaintenanceBy = undefined;
          needsUpdate = true;
          totalCleared++;
        }
      }
      
      if (needsUpdate) {
        await equipment.save();
        updatedCount++;
        console.log(`   ✅ Обновлено\n`);
      }
    }

    console.log('===========================================');
    console.log('🎉 ОЧИСТКА ЗАВЕРШЕНА!');
    console.log('===========================================');
    console.log(`✅ Обновлён записей оборудования: ${updatedCount}`);
    console.log(`✅ Очищено полей lastMaintenanceBy: ${totalCleared}`);
    console.log('===========================================\n');

    await mongoose.connection.close();
    console.log('👋 Соединение закрыто');
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    process.exit(1);
  }
}

clearOldMaintenanceData();

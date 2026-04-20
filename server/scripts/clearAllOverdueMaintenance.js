const mongoose = require('mongoose');
const Equipment = require('../models/Equipment');

async function clearAllOverdueMaintenance() {
  try {
    await mongoose.connect('mongodb://localhost:27017/equipment_db');
    console.log('✅ Подключено к MongoDB\n');

    const today = new Date();
    
    // Находим всё оборудование с частями
    const equipmentList = await Equipment.find({ 
      'assemblyParts.0': { $exists: true } 
    });
    
    let totalRemoved = 0;
    let updatedEquipments = 0;

    console.log('=== ОЧИСТКА ВСЕХ ПРОСРОЧЕННЫХ ТО ===\n');
    console.log(`📋 Найдено оборудования с частями: ${equipmentList.length}\n`);

    for (const equipment of equipmentList) {
      const originalCount = equipment.assemblyParts.length;
      
      // Фильтруем части - оставляем только те у которых ТО НЕ просрочено
      equipment.assemblyParts = equipment.assemblyParts.filter(part => {
        if (part.nextMaintenanceDate && new Date(part.nextMaintenanceDate) < today) {
          console.log(`❌ Удалена просроченная часть:`);
          console.log(`   Оборудование: ${equipment.name} (${equipment.inventoryNumber})`);
          console.log(`   Часть: ${part.name}`);
          console.log(`   Следующее ТО: ${new Date(part.nextMaintenanceDate).toLocaleDateString('ru-RU')}`);
          
          const daysOverdue = Math.floor((today - new Date(part.nextMaintenanceDate)) / (1000 * 60 * 60 * 24));
          console.log(`   Просрочено на дней: ${daysOverdue}\n`);
          
          return false; // Удаляем эту часть
        }
        return true; // Оставляем эту часть
      });
      
      const removedCount = originalCount - equipment.assemblyParts.length;
      totalRemoved += removedCount;
      
      if (removedCount > 0) {
        // Сохраняем изменения используя прямой запрос для обхода валидации
        await Equipment.updateOne(
          { _id: equipment._id },
          { $set: { assemblyParts: equipment.assemblyParts } }
        );
        
        updatedEquipments++;
        console.log(`   ✅ Обновлено оборудование ${equipment.inventoryNumber}\n`);
      }
    }

    console.log('===========================================');
    console.log('🎉 ОЧИСТКА ЗАВЕРШЕНА!');
    console.log('===========================================');
    console.log(`✅ Удалено просроченных частей: ${totalRemoved}`);
    console.log(`✅ Обновлено записей оборудования: ${updatedEquipments}`);
    console.log('===========================================');
    console.log('\n⚠️  ВНИМАНИЕ: Все просроченные ТО удалены!');
    console.log('Теперь в системе нет частей с просроченным обслуживанием.\n');

    await mongoose.connection.close();
    console.log('👋 Соединение закрыто');
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

clearAllOverdueMaintenance();

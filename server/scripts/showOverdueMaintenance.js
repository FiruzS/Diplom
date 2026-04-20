const mongoose = require('mongoose');
const Equipment = require('../models/Equipment');

async function showOverdueMaintenance() {
  try {
    await mongoose.connect('mongodb://localhost:27017/equipment_db');
    console.log('✅ Подключено к MongoDB\n');

    const today = new Date();
    
    // Находим все части с просроченным ТО
    const equipmentList = await Equipment.find({ 
      'assemblyParts.0': { $exists: true } 
    });
    
    let overdueCount = 0;

    console.log('=== ПРОСРОЧЕННЫЕ ЗАДАЧИ НА ТО ===\n');

    for (const equipment of equipmentList) {
      for (let i = 0; i < equipment.assemblyParts.length; i++) {
        const part = equipment.assemblyParts[i];
        
        // Проверяем просрочено ли ТО
        if (part.nextMaintenanceDate && new Date(part.nextMaintenanceDate) < today) {
          const daysOverdue = Math.floor((today - new Date(part.nextMaintenanceDate)) / (1000 * 60 * 60 * 24));
          
          console.log(`${overdueCount + 1}. Оборудование: ${equipment.name}`);
          console.log(`   Инв. номер: ${equipment.inventoryNumber}`);
          console.log(`   Часть: ${part.name}`);
          console.log(`   Статус: ${part.status || 'ОК'}`);
          console.log(`   Последнее ТО: ${part.lastMaintenanceDate ? new Date(part.lastMaintenanceDate).toLocaleDateString('ru-RU') : 'никогда'}`);
          console.log(`   Следующее ТО: ${new Date(part.nextMaintenanceDate).toLocaleDateString('ru-RU')}`);
          console.log(`   Просрочено на дней: ${daysOverdue}`);
          console.log('');
          
          overdueCount++;
        }
      }
    }

    console.log('===========================================');
    console.log(`📊 Всего найдено просроченных задач: ${overdueCount}`);
    console.log('===========================================\n');

    await mongoose.connection.close();
    console.log('👋 Соединение закрыто');
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    process.exit(1);
  }
}

showOverdueMaintenance();

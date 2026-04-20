const mongoose = require('mongoose');
require('dotenv').config();

const Equipment = require('../models/Equipment');

async function fillMaintenanceData() {
  try {
    // Подключение к MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/equipment_db');
    
    console.log('🔧 Обновление данных о ТО для частей оборудования...\n');
    
    // Получаем всё оборудование с частями
    const equipmentList = await Equipment.find({ 'assemblyParts.0': { $exists: true } });
    
    console.log(`Найдено ${equipmentList.length} единиц оборудования с частями\n`);
    
    let totalUpdated = 0;
    
    for (const equipment of equipmentList) {
      console.log(`\n📍 ${equipment.name} (${equipment.inventoryNumber})`);
      
      let partsUpdated = 0;
      
      // Проходим по каждой части
      for (let i = 0; i < equipment.assemblyParts.length; i++) {
        const part = equipment.assemblyParts[i];
        
        // Генерируем реалистичные данные
        const daysAgo = Math.floor(Math.random() * 60) + 10; // От 10 до 70 дней назад
        const lastMaintenanceDate = new Date();
        lastMaintenanceDate.setDate(lastMaintenanceDate.getDate() - daysAgo);
        
        const nextMaintenanceDate = new Date();
        nextMaintenanceDate.setDate(nextMaintenanceDate.getDate() + (30 - daysAgo));
        
        // Выбираем случайного сотрудника из списка
        const technicians = ['admin', 'technician', 'Петров П.П.', 'Иванов И.И.', 'Сидоров С.С.'];
        const randomTech = technicians[Math.floor(Math.random() * technicians.length)];
        
        // Обновляем часть
        equipment.assemblyParts[i].lastMaintenanceDate = lastMaintenanceDate;
        equipment.assemblyParts[i].lastMaintenanceBy = randomTech;
        equipment.assemblyParts[i].nextMaintenanceDate = nextMaintenanceDate;
        equipment.assemblyParts[i].maintenanceInterval = 30; // Стандартный интервал 30 дней
        
        partsUpdated++;
        totalUpdated++;
        
        console.log(`   ✅ ${part.name}:`);
        console.log(`      Последнее ТО: ${lastMaintenanceDate.toLocaleDateString('ru-RU')} (${randomTech})`);
        console.log(`      Следующее ТО: ${nextMaintenanceDate.toLocaleDateString('ru-RU')}`);
      }
      
      await equipment.save();
      console.log(`   📝 Обновлено ${partsUpdated} частей`);
    }
    
    console.log('\n' + '='.repeat(60));
    console.log('✅ Готово!');
    console.log(`📊 Всего обновлено частей: ${totalUpdated}`);
    console.log('='.repeat(60));
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Ошибка:', error);
    process.exit(1);
  }
}

fillMaintenanceData();

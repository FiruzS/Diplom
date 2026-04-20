const mongoose = require('mongoose');
const Equipment = require('../models/Equipment');

// Подключение к MongoDB
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/equipment_db';

async function clearAllEquipmentLogsAndReset() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Подключено к базе данных');

    const allEquipment = await Equipment.find({});
    console.log(`📊 Найдено оборудования: ${allEquipment.length}`);

    let updatedCount = 0;
    let totalLogsCleared = 0;

    for (const equipment of allEquipment) {
      const logsCount = equipment.logs ? equipment.logs.length : 0;
      
      if (logsCount > 0) {
        equipment.logs = [];
        await equipment.save();
        updatedCount++;
        totalLogsCleared += logsCount;
        console.log(`🗑️ "${equipment.name}" (${equipment.inventoryNumber}): удалено ${logsCount} записей`);
      }
    }

    console.log('\n===========================================');
    console.log('✅ ОЧИСТКА ЗАВЕРШЕНА');
    console.log('===========================================');
    console.log(`📊 Всего оборудования: ${allEquipment.length}`);
    console.log(`🔄 Обновлено: ${updatedCount}`);
    console.log(`🗑️ Удалено записей: ${totalLogsCleared}`);
    console.log('===========================================\n');
    
    console.log('💡 ТЕПЕРЬ:');
    console.log('1. Остановите сервер (Ctrl+C)');
    console.log('2. Очистите кэш React:');
    console.log('   cd client');
    console.log('   npm run clean-cache (если есть) или rm -rf node_modules/.cache');
    console.log('3. Перезапустите сервер:');
    console.log('   npm run dev');
    console.log('4. Откройте браузер в режиме инкогнито');
    console.log('===========================================\n');

  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    throw error;
  } finally {
    await mongoose.connection.close();
    console.log('🔌 Соединение закрыто');
  }
}

if (require.main === module) {
  clearAllEquipmentLogsAndReset()
    .then(() => {
      console.log('✅ Скрипт завершён успешно');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Ошибка:', error.message);
      process.exit(1);
    });
}

module.exports = clearAllEquipmentLogsAndReset;

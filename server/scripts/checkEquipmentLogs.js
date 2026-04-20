const mongoose = require('mongoose');
const Equipment = require('../models/Equipment');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/equipment_db';

async function checkEquipmentLogs() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Подключено к базе данных\n');

    const all = await Equipment.find({}).select('name inventoryNumber logs');
    
    console.log('=== ОБОРУДОВАНИЕ В БАЗЕ ===\n');
    
    if (all.length === 0) {
      console.log('❌ Оборудование НЕ НАЙДЕНО!\n');
    } else {
      all.forEach((eq, i) => {
        console.log(`${i+1}. ${eq.name} (${eq.inventoryNumber})`);
        console.log(`   Записей в журнале: ${eq.logs ? eq.logs.length : 0}`);
        
        if (eq.logs && eq.logs.length > 0) {
          console.log(`   Типы событий:`);
          eq.logs.slice(0, 5).forEach((log, j) => {
            console.log(`     ${j+1}. ${log.eventType || 'unknown'} - ${new Date(log.timestamp).toLocaleString('ru-RU')}`);
          });
          if (eq.logs.length > 5) {
            console.log(`     ... ещё ${eq.logs.length - 5} записей`);
          }
        }
        console.log('');
      });
    }

    await mongoose.connection.close();
    console.log('🔌 Соединение закрыто');
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    throw error;
  }
}

if (require.main === module) {
  checkEquipmentLogs()
    .then(() => {
      console.log('✅ Проверка завершена');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Ошибка:', error.message);
      process.exit(1);
    });
}

module.exports = checkEquipmentLogs;

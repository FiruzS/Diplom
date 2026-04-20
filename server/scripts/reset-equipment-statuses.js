const mongoose = require('mongoose');
const Equipment = require('../models/Equipment');

async function resetStatuses() {
  try {
    await mongoose.connect('mongodb://localhost:27017/equipment_db');
    console.log('✅ Подключено к MongoDB');
    
    const result = await Equipment.updateMany(
      { status: { $in: ['На ремонте', 'Техническое обслуживание'] } },
      { 
        $set: { status: 'В работе' },
        $push: {
          logs: {
            timestamp: new Date(),
            level: 'info',
            source: 'system',
            eventType: 'status_reset',
            message: 'Статус сброшен на "В работе" вручную через скрипт',
            statusAfter: 'В работе'
          }
        }
      }
    );
    
    console.log(`✅ Сброшено ${result.modifiedCount} статусов оборудования на "В работе"`);
    console.log('\n💡 Статусы изменены:');
    console.log('   - "На ремонте" → "В работе"');
    console.log('   - "Техническое обслуживание" → "В работе"');
    console.log('\n📝 Журнал событий обновлён\n');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    process.exit(1);
  }
}

resetStatuses();

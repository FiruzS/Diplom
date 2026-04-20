const mongoose = require('mongoose');
require('dotenv').config();

const Equipment = require('./models/Equipment');

async function checkEquipmentStatus() {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/diplom_1');
    console.log('✅ Подключено к базе данных\n');

    // Получаем всё оборудование
    const allEquipment = await Equipment.find({});
    
    console.log('=== ВСЁ ОБОРУДОВАНИЕ ===');
    console.log(`Всего: ${allEquipment.length}\n`);

    const repairEquipment = allEquipment.filter(eq => eq.status === 'На ремонте');
    
    if (repairEquipment.length > 0) {
      console.log('=== ОБОРУДОВАНИЕ В СТАТУСЕ "НА РЕМОНТЕ" ===\n');
      
      for (const eq of repairEquipment) {
        console.log(`Название: ${eq.name}`);
        console.log(`Инвентарный номер: ${eq.inventoryNumber}`);
        console.log(`ID: ${eq._id}`);
        console.log(`Статус: ${eq.status}`);
        console.log('---');
      }
    } else {
      console.log('Нет оборудования со статусом "На ремонте"');
    }

    await mongoose.disconnect();
    console.log('\n✅ Проверка завершена');
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    process.exit(1);
  }
}

checkEquipmentStatus();

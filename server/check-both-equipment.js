const mongoose = require('mongoose');
require('dotenv').config();

const RepairRequest = require('./models/RepairRequest');
const Equipment = require('./models/Equipment');

async function checkBothEquipment() {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/diplom_1');
    console.log('✅ Подключено к базе данных\n');

    // Проверяем оба оборудования из ошибки
    const equipmentIds = [
      '69c2e172cad53d56f3b2c2ee',  // первая ошибка (500)
      '69c2e172cad53d56f3b2c2e9'   // вторая ошибка (400)
    ];

    for (const eqId of equipmentIds) {
      console.log(`=== ПРОВЕРКА ОБОРУДОВАНИЯ: ${eqId} ===`);
      
      const equipment = await Equipment.findById(eqId);
      if (!equipment) {
        console.log(`❌ Оборудование НЕ НАЙДЕНО в базе`);
        console.log(`   Это оборудование было удалено из базы данных!\n`);
        continue;
      }
      
      console.log(`✅ Оборудование НАЙДЕНО:`);
      console.log(`   Название: ${equipment.name}`);
      console.log(`   Инвентарный номер: ${equipment.inventoryNumber}`);
      console.log(`   Статус: ${equipment.status}\n`);

      // Проверяем запросы для этого оборудования
      const allRequests = await RepairRequest.find({
        equipment: eqId
      }).sort({ createdAt: -1 });

      console.log(`Всего запросов: ${allRequests.length}`);

      if (allRequests.length > 0) {
        allRequests.forEach((req, index) => {
          console.log(`\n${index + 1}. ID: ${req._id}`);
          console.log(`   Статус: ${req.status}`);
          console.log(`   Стоимость: ${req.estimatedCost || '-'} ₽`);
          
          if (['Ожидает одобрения', 'Одобрено'].includes(req.status)) {
            console.log(`   ⚠️  БЛОКИРУЕТ отправку!`);
          }
        });
      } else {
        console.log('Нет запросов на ремонт\n');
      }
      
      console.log('---\n');
    }

    // Теперь проверим какое оборудование ЕСТЬ в базе
    console.log('\n=== ВСЁ ОБОРУДОВАНИЕ В БАЗЕ ===');
    const allEquipment = await Equipment.find({});
    console.log(`Всего оборудования в базе: ${allEquipment.length}\n`);
    
    allEquipment.forEach((eq, index) => {
      console.log(`${index + 1}. ${eq.name} (${eq.inventoryNumber})`);
      console.log(`   ID: ${eq._id}`);
      console.log(`   Статус: ${eq.status}\n`);
    });

    await mongoose.disconnect();
    console.log('✅ Проверка завершена');
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

checkBothEquipment();

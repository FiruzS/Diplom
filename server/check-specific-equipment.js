const mongoose = require('mongoose');
require('dotenv').config();

const RepairRequest = require('./models/RepairRequest');
const Equipment = require('./models/Equipment');

async function checkSpecificEquipment() {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/diplom_1');
    console.log('✅ Подключено к базе данных\n');

    const equipmentId = '69c2e172cad53d56f3b2c2ee';
    
    // Проверяем оборудование
    const equipment = await Equipment.findById(equipmentId);
    if (!equipment) {
      console.log(`❌ Оборудование с ID ${equipmentId} не найдено`);
      process.exit(1);
    }
    
    console.log('=== ОБОРУДОВАНИЕ ===');
    console.log(`ID: ${equipment._id}`);
    console.log(`Название: ${equipment.name}`);
    console.log(`Инвентарный номер: ${equipment.inventoryNumber}`);
    console.log(`Статус: ${equipment.status}\n`);

    // Проверяем ВСЕ запросы для этого оборудования
    const allRequests = await RepairRequest.find({
      equipment: equipmentId
    }).sort({ createdAt: -1 });

    console.log('=== ВСЕ ЗАПРОСЫ ДЛЯ ЭТОГО ОБОРУДОВАНИЯ ===');
    console.log(`Всего найдено: ${allRequests.length}\n`);

    if (allRequests.length === 0) {
      console.log('Нет запросов на ремонт для этого оборудования\n');
    } else {
      allRequests.forEach((req, index) => {
        console.log(`${index + 1}. ID: ${req._id}`);
        console.log(`   Статус: ${req.status}`);
        console.log(`   Тип: ${req.type}`);
        console.log(`   Стоимость: ${req.estimatedCost || '-'} ₽`);
        console.log(`   Часть: ${req.partName || 'Всё оборудование'}`);
        console.log(`   Дата создания: ${new Date(req.createdAt).toLocaleString()}`);
        
        // Проверяем блокирует ли этот запрос
        if (['Ожидает одобрения', 'Одобрено'].includes(req.status)) {
          console.log(`   ⚠️  БЛОКИРУЕТ отправку супер-технику!`);
        }
        console.log('');
      });
    }

    // Отдельно проверяем блокирующие запросы
    const blockingRequest = await RepairRequest.findOne({
      equipment: equipmentId,
      status: { $in: ['Ожидает одобрения', 'Одобрено'] }
    });

    if (blockingRequest) {
      console.log('=== ❗ БЛОКИРУЮЩИЙ ЗАПРОС НАЙДЕН ===');
      console.log(`ID: ${blockingRequest._id}`);
      console.log(`Статус: ${blockingRequest.status}`);
      console.log(`Стоимость: ${blockingRequest.estimatedCost || '-'} ₽`);
      console.log('\nЭтот запрос блокирует кнопку "Отправить супер-техникому"!\n');
      
      console.log('Что делать:');
      console.log('1. Дождаться пока менеджер одобрит или отклонит запрос');
      console.log('2. ИЛИ удалить этот запрос через API:');
      console.log(`   DELETE /api/repair-requests/${blockingRequest._id}`);
      console.log('3. ИЛИ запустить скрипт delete-blocking-requests.js\n');
    } else {
      console.log('✅ Нет блокирующих запросов');
      console.log('Кнопка должна работать!\n');
    }

    await mongoose.disconnect();
    console.log('✅ Проверка завершена');
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

checkSpecificEquipment();

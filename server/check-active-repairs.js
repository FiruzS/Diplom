const mongoose = require('mongoose');
require('dotenv').config();

const RepairRequest = require('./models/RepairRequest');
const Equipment = require('./models/Equipment');

async function checkRequests() {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/diplom_1');
    console.log('✅ Подключено к базе данных\n');

    // Проверяем все активные запросы на ремонт
    const activeStatuses = ['Ожидает проверки', 'На проверке', 'Ожидает одобрения', 'Одобрено', 'Назначен'];
    
    const requests = await RepairRequest.find({ 
      status: { $in: activeStatuses } 
    }).populate('equipment', 'name inventoryNumber status');

    console.log('=== АКТИВНЫЕ ЗАПРОСЫ НА РЕМОНТ ===');
    console.log(`Всего найдено: ${requests.length}\n`);

    if (requests.length === 0) {
      console.log('Нет активных запросов на ремонт');
    } else {
      requests.forEach((req, index) => {
        console.log(`${index + 1}. ID: ${req._id}`);
        console.log(`   Оборудование: ${req.equipment?.name} (${req.equipment?.inventoryNumber})`);
        console.log(`   Статус оборудования: ${req.equipment?.status}`);
        console.log(`   Статус запроса: ${req.status}`);
        console.log(`   Стоимость: ${req.estimatedCost || '-'} ₽`);
        console.log(`   Часть: ${req.partName || 'Всё оборудование'}`);
        console.log(`   Дата создания: ${new Date(req.createdAt).toLocaleString()}`);
        console.log('');
      });
    }

    // Отдельно проверяем запросы которые блокируют отправку
    const blockingRequests = await RepairRequest.find({ 
      status: { $in: ['Ожидает одобрения', 'Одобрено'] } 
    }).populate('equipment', 'name inventoryNumber');

    console.log('\n=== БЛОКИРУЮЩИЕ ЗАПРОСЫ (ожидают одобрения или одобрены) ===');
    console.log(`Найдено: ${blockingRequests.length}\n`);

    blockingRequests.forEach((req, index) => {
      console.log(`${index + 1}. ID: ${req._id}`);
      console.log(`   Оборудование: ${req.equipment?.name} (${req.equipment?.inventoryNumber})`);
      console.log(`   Статус: ${req.status}`);
      console.log(`   Стоимость: ${req.estimatedCost || '-'} ₽`);
      console.log('');
    });

    // Проверяем всё оборудование со статусом "На ремонте"
    const repairEquipment = await Equipment.find({ status: 'На ремонте' });
    
    console.log('\n=== ОБОРУДОВАНИЕ В СТАТУСЕ "НА РЕМОНТЕ" ===');
    console.log(`Найдено: ${repairEquipment.length}\n`);

    repairEquipment.forEach((eq, index) => {
      console.log(`${index + 1}. ${eq.name} (${eq.inventoryNumber})`);
      console.log(`   ID: ${eq._id}`);
      console.log('');
    });

    await mongoose.disconnect();
    console.log('✅ Проверка завершена');
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    process.exit(1);
  }
}

checkRequests();

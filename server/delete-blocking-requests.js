const mongoose = require('mongoose');
require('dotenv').config();

const RepairRequest = require('./models/RepairRequest');
const Equipment = require('./models/Equipment');

async function deleteBlockingRequests() {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/diplom_1');
    console.log('✅ Подключено к базе данных\n');

    // Находим все запросы которые блокируют отправку супер-технику
    const blockingRequests = await RepairRequest.find({
      status: { $in: ['Ожидает одобрения', 'Одобрено'] }
    }).populate('equipment', 'name inventoryNumber status');

    if (blockingRequests.length === 0) {
      console.log('✅ Нет блокирующих запросов на ремонт');
      console.log('Кнопка "Отправить супер-техникому" должна работать корректно\n');
    } else {
      console.log('=== БЛОКИРУЮЩИЕ ЗАПРОСЫ ===');
      console.log(`Найдено: ${blockingRequests.length}\n`);

      for (const request of blockingRequests) {
        console.log(`ID: ${request._id}`);
        console.log(`Оборудование: ${request.equipment?.name} (${request.equipment?.inventoryNumber})`);
        console.log(`Статус оборудования: ${request.equipment?.status}`);
        console.log(`Статус запроса: ${request.status}`);
        console.log(`Стоимость: ${request.estimatedCost || '-'} ₽`);
        
        // Удаляем запрос
        await RepairRequest.findByIdAndDelete(request._id);
        console.log('❌ УДАЛЕН\n');
        
        // Возвращаем оборудование в "В работе" если оно было "На ремонте"
        if (request.equipment && request.equipment.status === 'На ремонте') {
          await Equipment.findByIdAndUpdate(request.equipment._id, {
            status: 'В работе'
          });
          console.log(`   Оборудование возвращено в статус "В работе"\n`);
        }
      }

      console.log('===========================================');
      console.log('✅ Все блокирующие запросы удалены');
      console.log('Теперь кнопка "Отправить супер-техникому" должна работать');
      console.log('===========================================\n');
    }

    await mongoose.disconnect();
    console.log('✅ Очистка завершена');
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

deleteBlockingRequests();

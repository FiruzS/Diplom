const mongoose = require('mongoose');
require('dotenv').config();

const Equipment = require('./models/Equipment');
const Category = require('./models/Category');
const RepairRequest = require('./models/RepairRequest');
const Notification = require('./models/Notification');

async function createTestEquipment() {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/diplom_1');
    console.log('✅ Подключено к базе данных\n');

    // Создаем или находим тестовую категорию
    let category = await Category.findOne({ name: 'Тестовое оборудование' });
    if (!category) {
      category = new Category({ 
        name: 'Тестовое оборудование',
        description: 'Категория для тестирования'
      });
      await category.save();
      console.log('✅ Создана категория:', category.name);
    } else {
      console.log('ℹ️ Найдена категория:', category.name);
    }

    // Создаем тестовое оборудование со статусом "На ремонте"
    const testEquipment = new Equipment({
      name: 'Тестовое оборудование для проверки',
      inventoryNumber: 'TEST-001',
      status: 'На ремонте',
      condition: 'Отличное',
      category: category._id
    });

    await testEquipment.save();
    console.log('\n✅ Создано тестовое оборудование:');
    console.log(`   ID: ${testEquipment._id}`);
    console.log(`   Название: ${testEquipment.name}`);
    console.log(`   Инвентарный номер: ${testEquipment.inventoryNumber}`);
    console.log(`   Статус: ${testEquipment.status}\n`);

    // Проверяем есть ли уже запрос на ремонт который блокирует
    const existingRequest = await RepairRequest.findOne({
      equipment: testEquipment._id,
      status: { $in: ['Ожидает одобрения', 'Одобрено'] }
    });

    if (existingRequest) {
      console.log('⚠️ Найден СУЩЕСТВУЮЩИЙ запрос на ремонт (БЛОКИРУЕТ!):');
      console.log(`   ID: ${existingRequest._id}`);
      console.log(`   Статус: ${existingRequest.status}`);
      console.log('   ❗ Этот запрос БЛОКИРУЕТ отправку супер-технику!\n');
    } else {
      console.log('✅ Нет блокирующих запросов - кнопка будет работать!\n');
    }

    // Проверяем есть ли запрос на проверку
    const existingRepairRequest = await RepairRequest.findOne({
      equipment: testEquipment._id,
      status: { $in: ['Ожидает проверки', 'На проверке'] }
    });

    if (existingRepairRequest) {
      console.log('ℹ️ Найден запрос на проверку:');
      console.log(`   ID: ${existingRepairRequest._id}`);
      console.log(`   Статус: ${existingRepairRequest.status}\n`);
    } else {
      console.log('ℹ️ Нет запроса на проверку\n');
    }

    console.log('===========================================');
    console.log('ТЕПЕРЬ МОЖНО ПРОВЕРИТЬ РАБОТУ КНОПКИ:');
    console.log('1. Найдите это оборудование в списке (TEST-001)');
    console.log('2. Откройте детальную информацию');
    console.log('3. Нажмите кнопку "Отправить супер-техникому"');
    console.log('4. Если ошибка persists - смотрите логи сервера');
    console.log('===========================================\n');

    await mongoose.disconnect();
    console.log('✅ Тест завершен');
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

createTestEquipment();

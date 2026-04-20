// Простой тест для проверки видимости запросов на ТО
const mongoose = require('mongoose');
require('dotenv').config();

const MaintenanceRequest = require('./models/MaintenanceRequest');
const Equipment = require('./models/Equipment');
const User = require('./models/User');
const Category = require('./models/Category');

async function testVisibility() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/equipment_management');
    console.log('✅ Подключено к базе данных\n');

    // Очищаем старые тестовые данные
    await MaintenanceRequest.deleteMany({ description: { $regex: /ТЕСТ-ВИЗ/ } });
    
    const now = new Date();
    const fiveDaysLater = new Date(now);
    fiveDaysLater.setDate(fiveDaysLater.getDate() + 5);

    // Находим техника
    let technician = await User.findOne({ username: 'technician1' });
    if (!technician) {
      technician = new User({
        username: 'technician1',
        email: 'technician1@test.com',
        password: 'password123',
        role: 'technician',
        fullName: 'Тестовый Техник'
      });
      await technician.save();
    }

    // Находим или создаем категорию
    let category = await Category.findOne({ name: 'Тестовая категория' });
    if (!category) {
      category = new Category({
        name: 'Тестовая категория',
        description: 'Категория для тестирования'
      });
      await category.save();
    }

    // Находим или создаем оборудование
    let equipment = await Equipment.findOne({ inventoryNumber: 'ТЕСТ-ВИЗ-001' });
    if (!equipment) {
      equipment = new Equipment({
        inventoryNumber: 'ТЕСТ-ВИЗ-001',
        name: 'Тестовое оборудование',
        category: category._id,
        status: 'В работе',
        nextMaintenanceDate: fiveDaysLater
      });
      await equipment.save();
    }

    console.log('📋 Создаем 3 запроса с разными параметрами:\n');

    // Запрос 1: Статус "Ожидает одобрения" - НЕ должен быть виден
    const request1 = new MaintenanceRequest({
      equipment: equipment._id,
      type: 'Техническое обслуживание',
      status: 'Ожидает одобрения',
      estimatedCost: 3000,
      description: 'ТЕСТ-ВИЗ: Статус "Ожидает одобрения"',
      assignedTo: technician._id,
      visibleToTechnicianAt: now // Время наступило, но статус не тот
    });
    await request1.save();
    console.log('1. Создан запрос №1 (статус: Ожидает одобрения)');

    // Запрос 2: Статус "Одобрено", visibleToTechnicianAt в будущем - НЕ должен быть виден
    const request2 = new MaintenanceRequest({
      equipment: equipment._id,
      type: 'Техническое обслуживание',
      status: 'Одобрено',
      estimatedCost: 4000,
      description: 'ТЕСТ-ВИЗ: Видимость в будущем',
      assignedTo: technician._id,
      visibleToTechnicianAt: new Date(now.getTime() + 24 * 60 * 60 * 1000) // Через 1 день
    });
    await request2.save();
    console.log('2. Создан запрос №2 (статус: Одобрено, видимость: через 1 день)');

    // Запрос 3: Статус "Одобрено", visibleToTechnicianAt в прошлом - ДОЛЖЕН быть виден
    const request3 = new MaintenanceRequest({
      equipment: equipment._id,
      type: 'Техническое обслуживание',
      status: 'Одобрено',
      estimatedCost: 5000,
      description: 'ТЕСТ-ВИЗ: Видимость в прошлом',
      assignedTo: technician._id,
      visibleToTechnicianAt: new Date(now.getTime() - 24 * 60 * 60 * 1000) // Вчера
    });
    await request3.save();
    console.log('3. Создан запрос №3 (статус: Одобрено, видимость: вчера)');

    console.log('\n🔍 Проверяем видимость для техника...\n');

    // Запрос как это видит техник
    const visibleRequests = await MaintenanceRequest.find({
      assignedTo: technician._id,
      status: { $in: ['Одобрено', 'В процессе'] },
      visibleToTechnicianAt: { $exists: true, $lte: now }
    })
      .populate('equipment', 'name')
      .sort({ createdAt: -1 });

    console.log('='.repeat(60));
    console.log(`Создано запросов: 3`);
    console.log(`Видно для техника: ${visibleRequests.length}`);
    console.log('='.repeat(60));

    if (visibleRequests.length > 0) {
      console.log('\nВидимые запросы:');
      visibleRequests.forEach((req, i) => {
        console.log(`  ${i + 1}. ${req.description}`);
        console.log(`     Статус: ${req.status}`);
        console.log(`     Видимость: ${req.visibleToTechnicianAt.toLocaleString()}`);
      });
    } else {
      console.log('\n❌ Ни один запрос не виден');
    }

    console.log('\n' + '='.repeat(60));
    console.log('✅ ОЖИДАЕМЫЙ РЕЗУЛЬТАТ: Видно только 1 запрос (№3)');
    console.log('='.repeat(60));

    if (visibleRequests.length === 1 && 
        visibleRequests[0].description.includes('Видимость в прошлом')) {
      console.log('\n✅ ТЕСТ ПРОЙДЕН! Логика работает правильно.');
      console.log('   - Запрос со статусом "Ожидает одобрения" скрыт ✅');
      console.log('   - Запрос с будущей видимостью скрыт ✅');
      console.log('   - Запрос с прошедшей видимостью виден ✅');
    } else {
      console.log('\n❌ ТЕСТ НЕ ПРОЙДЕН! Что-то не так с фильтрацией.');
      console.log(`   Получено запросов: ${visibleRequests.length} (ожидалось: 1)`);
    }

    // Очищаем тестовые данные
    await MaintenanceRequest.deleteMany({ description: { $regex: /ТЕСТ-ВИЗ/ } });
    console.log('\n🗑️  Тестовые данные удалены');

    await mongoose.disconnect();
    console.log('\n✅ Тест завершен\n');
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

testVisibility();

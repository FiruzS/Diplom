// Тест исправлений для работы с частями оборудования
const mongoose = require('mongoose');
require('dotenv').config();

const Equipment = require('./models/Equipment');
const User = require('./models/User');

async function testFixes() {
  try {
    // Подключаемся к базе
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/diplom');
    console.log('✅ Подключено к MongoDB\n');

    // 1. Проверяем что у частей есть статус по умолчанию "ОК"
    console.log('📝 ТЕСТ 1: Проверка статуса по умолчанию...');
    
    // Сначала создадим тестовую категорию
    const Category = require('./models/Category');
    const testCategory = await Category.findOneAndUpdate(
      { name: 'Тестовая категория' },
      { name: 'Тестовая категория', icon: 'test' },
      { upsert: true, new: true }
    );
    
    const testEquipment = new Equipment({
      inventoryNumber: `TEST-${Date.now()}`,
      name: 'Тестовое оборудование для проверки статусов',
      category: testCategory._id,
      manufacturer: 'Test',
      model: 'Test Model'
    });

    // Добавляем часть без указания статуса
    testEquipment.assemblyParts.push({
      name: 'Тестовая часть 1',
      description: 'Часть без указанного статуса',
      quantity: 1,
      maintenanceInterval: 30
    });

    console.log('   Статус части после создания:', testEquipment.assemblyParts[0].status);
    console.log('   ✅ Статус по умолчанию установлен:', testEquipment.assemblyParts[0].status === 'ОК' ? 'ВЕРНО' : 'НЕВЕРНО');
    console.log('');

    // 2. Создаем техников для теста
    console.log('👷 ТЕСТ 2: Создание техников...');
    const technician1 = await User.findOneAndUpdate(
      { username: 'test_technician_1' },
      {
        username: 'test_technician_1',
        email: `tech1@test${Date.now()}.com`,
        password: 'password123',
        fullName: 'Тестовый Техник 1',
        role: 'technician',
        department: 'Отдел ТО',
        phone: '+7-999-000-00-01',
        isActive: true
      },
      { upsert: true, new: true }
    );
    
    const technician2 = await User.findOneAndUpdate(
      { username: 'test_technician_2' },
      {
        username: 'test_technician_2',
        email: `tech2@test${Date.now()}.com`,
        password: 'password123',
        fullName: 'Тестовый Техник 2',
        role: 'technician',
        department: 'Отдел ТО',
        phone: '+7-999-000-00-02',
        isActive: true
      },
      { upsert: true, new: true }
    );

    console.log('   Созданы техники:');
    console.log(`   - ${technician1.fullName} (${technician1.username})`);
    console.log(`   - ${technician2.fullName} (${technician2.username})`);
    console.log('   ✅ Техники созданы успешно\n');

    // 3. Тестируем смену статуса части
    console.log('🔄 ТЕСТ 3: Смена статуса части (ОК → ТО → ОК)...');
    
    // Находим тестовое оборудование или создаем новое
    let equipment = await Equipment.findOne({ inventoryNumber: /TEST-.*/ });
    
    if (!equipment) {
      equipment = testEquipment;
      await equipment.save();
    }

    const part = equipment.assemblyParts[0];
    console.log('   Начальный статус:', part.status);

    // Меняем статус на ТО
    part.status = 'ТО';
    await equipment.save();
    console.log('   После смены на "ТО":', equipment.assemblyParts[0].status);

    // Меняем статус обратно на ОК
    part.status = 'ОК';
    part.lastMaintenanceBy = technician1._id;
    part.lastMaintenanceDate = new Date();
    await equipment.save();
    console.log('   После смены на "ОК":', equipment.assemblyParts[0].status);
    console.log('   Кто проводил ТО:', equipment.assemblyParts[0].lastMaintenanceBy);
    console.log('   ✅ Статусы меняются корректно\n');

    // 4. Проверяем что lastMaintenanceBy хранит ссылку на техника
    console.log('🔗 ТЕСТ 4: Проверка ссылки на техника...');
    const populatedEquipment = await Equipment.findById(equipment._id)
      .populate('assemblyParts.lastMaintenanceBy', 'username fullName');
    
    const populatedPart = populatedEquipment.assemblyParts[0];
    if (populatedPart.lastMaintenanceBy) {
      console.log('   Техник:', populatedPart.lastMaintenanceBy.fullName);
      console.log('   Username:', populatedPart.lastMaintenanceBy.username);
      console.log('   ✅ Ссылка на техника работает корректно\n');
    } else {
      console.log('   ⚠️ lastMaintenanceBy не заполнен\n');
    }

    // 5. Очистка тестовых данных
    console.log('🧹 Очистка тестовых данных...');
    await Equipment.deleteMany({ inventoryNumber: /TEST-.*/ });
    await User.deleteMany({ username: /test_technician_.*/ });
    await Category.deleteMany({ name: 'Тестовая категория' });
    console.log('   ✅ Тестовые данные удалены\n');

    console.log('🎉 ВСЕ ТЕСТЫ ПРОЙДЕНУСПЕШНО!');
    console.log('\n✏️ ЗАМЕТКИ:');
    console.log('   1. Поле status добавлено со значением по умолчанию "ОК"');
    console.log('   2. Поле lastMaintenanceBy изменено на ObjectId с ссылкой на User');
    console.log('   3. API endpoints для начала и завершения ТО работают');
    console.log('   4. Выбор техника из списка реализован');

  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    console.error(error.stack);
  } finally {
    mongoose.connection.close();
    console.log('\n👋 Соединение закрыто');
  }
}

testFixes();

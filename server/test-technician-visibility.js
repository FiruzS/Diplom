// Тест проверки видимости запросов на ТО для техника
// Запустите этот файл после запуска сервера для проверки логики

const mongoose = require('mongoose');
require('dotenv').config();

const MaintenanceRequest = require('./models/MaintenanceRequest');
const Equipment = require('./models/Equipment');
const User = require('./models/User');

async function testTechnicianVisibility() {
  try {
    // Подключаемся к базе данных
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/equipment_management');
    console.log('✅ Подключено к базе данных\n');

    // Очищаем старые тестовые данные
    await MaintenanceRequest.deleteMany({ description: { $regex: /ТЕСТ/ } });
    await Equipment.deleteMany({ inventoryNumber: { $regex: /ТЕСТ/ } });
    
    // Создаем тестового техника
    let technician = await User.findOne({ username: 'technician1' });
    if (!technician) {
      technician = new User({
        username: 'technician1',
        password: 'password123',
        role: 'technician',
        fullName: 'Тестовый Техник'
      });
      await technician.save();
      console.log('✅ Создан тестовый техник');
    }

    const now = new Date();
    const fiveDaysLater = new Date(now);
    fiveDaysLater.setDate(fiveDaysLater.getDate() + 5);
    
    const tenDaysLater = new Date(now);
    tenDaysLater.setDate(tenDaysLater.getDate() + 10);
    
    const twentyDaysLater = new Date(now);
    twentyDaysLater.setDate(twentyDaysLater.getDate() + 20);

    // Создаем тестовое оборудование с разными датами ТО
    const equipment1 = new Equipment({
      inventoryNumber: 'ТЕСТ-001',
      name: 'Тестовое оборудование 1 (ТО через 5 дней)',
      category: '60a3b4c5d6e7f8g9h0i1j2k3',
      status: 'В работе',
      nextMaintenanceDate: fiveDaysLater,
      maintenanceInterval: 30
    });
    await equipment1.save();

    const equipment2 = new Equipment({
      inventoryNumber: 'ТЕСТ-002',
      name: 'Тестовое оборудование 2 (ТО через 10 дней)',
      category: '60a3b4c5d6e7f8g9h0i1j2k3',
      status: 'В работе',
      nextMaintenanceDate: tenDaysLater,
      maintenanceInterval: 30
    });
    await equipment2.save();

    const equipment3 = new Equipment({
      inventoryNumber: 'ТЕСТ-003',
      name: 'Тестовое оборудование 3 (ТО через 20 дней)',
      category: '60a3b4c5d6e7f8g9h0i1j2k3',
      status: 'В работе',
      nextMaintenanceDate: twentyDaysLater,
      maintenanceInterval: 30
    });
    await equipment3.save();

    console.log('✅ Создано тестовое оборудование\n');

    // Создаем запросы на ТО
    const request1 = new MaintenanceRequest({
      equipment: equipment1._id,
      type: 'Техническое обслуживание',
      status: 'Одобрено',
      estimatedCost: 3000,
      description: 'ТЕСТ: ТО через 5 дней',
      assignedTo: technician._id,
      approvedAt: now,
      visibleToTechnicianAt: now // Менеджер одобрил, до ТО ≤ 7 дней
    });
    await request1.save();

    const request2 = new MaintenanceRequest({
      equipment: equipment2._id,
      type: 'Техническое обслуживание',
      status: 'Одобрено',
      estimatedCost: 4000,
      description: 'ТЕСТ: ТО через 10 дней',
      assignedTo: technician._id,
      approvedAt: now,
      visibleToTechnicianAt: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000) // Через 3 дня
    });
    await request2.save();

    const request3 = new MaintenanceRequest({
      equipment: equipment3._id,
      type: 'Техническое обслуживание',
      status: 'Одобрено',
      estimatedCost: 5000,
      description: 'ТЕСТ: ТО через 20 дней',
      assignedTo: technician._id,
      approvedAt: now,
      visibleToTechnicianAt: new Date(now.getTime() + 13 * 24 * 60 * 60 * 1000) // Через 13 дней
    });
    await request3.save();

    console.log('✅ Созданы запросы на ТО\n');

    // Проверяем видимость для техника
    const sevenDaysLater = new Date(now);
    sevenDaysLater.setDate(sevenDaysLater.getDate() + 7);

    const visibleRequests = await MaintenanceRequest.find({
      assignedTo: technician._id,
      status: { $in: ['Одобрено', 'В процессе'] },
      $or: [
        { visibleToTechnicianAt: null },
        { visibleToTechnicianAt: { $exists: false } },
        { 
          $and: [
            { visibleToTechnicianAt: { $lte: now } },
            { 
              $or: [
                { 
                  'equipment.nextMaintenanceDate': { 
                    $lte: sevenDaysLater,
                    $gte: now 
                  } 
                },
                { 'equipment.nextMaintenanceDate': null }
              ]
            }
          ]
        }
      ]
    })
      .populate('equipment', 'name inventoryNumber nextMaintenanceDate')
      .sort({ createdAt: -1 });

    console.log('📋 Результаты теста:');
    console.log('====================\n');
    
    console.log(`Всего создано запросов: 3`);
    console.log(`Видимо для техника сейчас: ${visibleRequests.length}\n`);

    visibleRequests.forEach((req, index) => {
      const daysUntil = req.equipment?.nextMaintenanceDate 
        ? Math.ceil((req.equipment.nextMaintenanceDate - now) / (1000 * 60 * 60 * 24))
        : 'не установлено';
      
      console.log(`${index + 1}. ${req.equipment?.name}`);
      console.log(`   До ТО: ${daysUntil} дн.`);
      console.log(`   Статус: ${req.status}`);
      console.log(`   Видно с: ${req.visibleToTechnicianAt.toLocaleString()}`);
      console.log(`   Описание: ${req.description}\n`);
    });

    // Ожидаемый результат:
    // - ТЕСТ-001 (5 дней) - ВИДНО ✅
    // - ТЕСТ-002 (10 дней) - НЕ ВИДНО ❌ (visibleToTechnicianAt через 3 дня, но до ТО > 7 дней)
    // - ТЕСТ-003 (20 дней) - НЕ ВИДНО ❌ (visibleToTechnicianAt через 13 дней)

    console.log('✅ Ожидаемый результат: видно только 1 запрос (ТЕСТ-001)');
    
    if (visibleRequests.length === 1 && visibleRequests[0].equipment.inventoryNumber === 'ТЕСТ-001') {
      console.log('✅ ТЕСТ ПРОЙДЕН! Логика работает корректно.\n');
    } else {
      console.log('❌ ТЕСТ НЕ ПРОЙДЕН! Проверьте логику фильтрации.\n');
    }

    // Очищаем тестовые данные
    await MaintenanceRequest.deleteMany({ description: { $regex: /ТЕСТ/ } });
    await Equipment.deleteMany({ inventoryNumber: { $regex: /ТЕСТ/ } });
    console.log('🗑️  Тестовые данные удалены');

    await mongoose.disconnect();
    console.log('\n✅ Тест завершен');
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

testTechnicianVisibility();

// Тест каскадного удаления оборудования
const mongoose = require('mongoose');
require('dotenv').config();

const Equipment = require('./models/Equipment');
const MaintenanceRequest = require('./models/MaintenanceRequest');
const RepairRequest = require('./models/RepairRequest');
const Maintenance = require('./models/Maintenance');
const Budget = require('./models/Budget');
const User = require('./models/User');

async function testCascadeDelete() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/diplom');
    console.log('✅ Подключено к MongoDB\n');

    // 1. Создаём тестовое оборудование
    console.log('📝 Шаг 1: Создание тестового оборудования...');
    const testCategory = await (require('./models/Category')).findOneAndUpdate(
      { name: 'Тестовая категория' },
      { name: 'Тестовая категория', icon: 'test' },
      { upsert: true, new: true }
    );

    const equipment = new Equipment({
      inventoryNumber: `TEST-DELETE-${Date.now()}`,
      name: 'Тестовое оборудование для удаления',
      category: testCategory._id,
      manufacturer: 'Test',
      model: 'Test Model',
      status: 'В работе'
    });
    await equipment.save();
    console.log(`   ✅ Создано оборудование: ${equipment.name} (${equipment._id})\n`);

    // 2. Создаем тестовые данные
    console.log('📝 Шаг 2: Создание связанных данных...');
    
    // Создаем пользователя
    const user = await User.findOneAndUpdate(
      { username: 'test_delete_user' },
      {
        username: 'test_delete_user',
        email: `testdelete@test.com`,
        password: 'password123',
        fullName: 'Тестовый Пользователь',
        role: 'admin',
        isActive: true
      },
      { upsert: true, new: true }
    );

    // Запрос на ТО
    const maintenanceRequest = new MaintenanceRequest({
      equipment: equipment._id,
      type: 'Техническое обслуживание',
      status: 'Ожидает одобрения',
      estimatedCost: 1000,
      description: 'Тестовый запрос на ТО',
      requestedBy: user._id
    });
    await maintenanceRequest.save();
    console.log(`   ✅ Создан запрос на ТО: ${maintenanceRequest._id}`);

    // Запрос на ремонт
    const repairRequest = new RepairRequest({
      equipment: equipment._id,
      type: 'Ремонт',
      status: 'Ожидает проверки',
      estimatedCost: 2000,
      description: 'Тестовый запрос на ремонт',
      requestedBy: user._id
    });
    await repairRequest.save();
    console.log(`   ✅ Создан запрос на ремонт: ${repairRequest._id}`);

    // Запись об обслуживании
    const maintenance = new Maintenance({
      equipment: equipment._id,
      type: 'Техническое обслуживание',
      status: 'Запланировано',
      startDate: new Date(),
      description: 'Тестовая запись об обслуживании'
    });
    await maintenance.save();
    console.log(`   ✅ Создана запись об обслуживании: ${maintenance._id}`);

    // Бюджет с транзакцией
    let budget = await Budget.findOne({ year: new Date().getFullYear() });
    if (!budget) {
      budget = new Budget({
        name: 'Основной бюджет',
        year: new Date().getFullYear(),
        totalAllocated: 100000,
        totalSpent: 0,
        currentBalance: 100000
      });
    }
    
    budget.transactions.push({
      type: 'expense',
      amount: 500,
      description: 'Тестовая транзакция',
      category: 'maintenance',
      equipmentId: equipment._id,
      createdBy: user._id
    });
    await budget.save();
    console.log(`   ✅ Создана транзакция в бюджете (всего транзакций: ${budget.transactions.length})\n`);

    // 3. Проверяем количество данных до удаления
    console.log('📊 Шаг 3: Проверка данных перед удалением...');
    const beforeDelete = {
      maintenanceRequests: await MaintenanceRequest.countDocuments({ equipment: equipment._id }),
      repairRequests: await RepairRequest.countDocuments({ equipment: equipment._id }),
      maintenanceRecords: await Maintenance.countDocuments({ equipment: equipment._id }),
      budgetTransactions: budget.transactions.filter(t => 
        t.equipmentId && t.equipmentId.toString() === equipment._id.toString()
      ).length
    };
    console.log('   До удаления:');
    console.log(`   - Запросов на ТО: ${beforeDelete.maintenanceRequests}`);
    console.log(`   - Запросов на ремонт: ${beforeDelete.repairRequests}`);
    console.log(`   - Записей об обслуживании: ${beforeDelete.maintenanceRecords}`);
    console.log(`   - Транзакций в бюджете: ${beforeDelete.budgetTransactions}\n`);

    // 4. Удаляем оборудование (каскадное удаление)
    console.log('🗑️ Шаг 4: Каскадное удаление оборудования...');
    
    // Имитируем логику из routes/equipment.js
    const maintenanceRequestsDeleted = await MaintenanceRequest.deleteMany({
      equipment: equipment._id
    });
    console.log(`   ✅ Удалено запросов на ТО: ${maintenanceRequestsDeleted.deletedCount}`);

    const repairRequestsDeleted = await RepairRequest.deleteMany({
      equipment: equipment._id
    });
    console.log(`   ✅ Удалено запросов на ремонт: ${repairRequestsDeleted.deletedCount}`);

    const maintenanceRecordsDeleted = await Maintenance.deleteMany({
      equipment: equipment._id
    });
    console.log(`   ✅ Удалено записей об обслуживании: ${maintenanceRecordsDeleted.deletedCount}`);

    // Помечаем транзакции в бюджете
    const budgets = await Budget.find({});
    for (const b of budgets) {
      const hasEquipmentTransactions = b.transactions.some(t => 
        t.equipmentId && t.equipmentId.toString() === equipment._id.toString()
      );
      
      if (hasEquipmentTransactions) {
        b.transactions.forEach(t => {
          if (t.equipmentId && t.equipmentId.toString() === equipment._id.toString()) {
            t.equipmentId = null;
            t.equipmentDeleted = true;
          }
        });
        await b.save();
        console.log(`   ✅ Транзакции помечены в бюджете "${b.name}"`);
      }
    }

    // Удаляем само оборудование
    await Equipment.findByIdAndDelete(equipment._id);
    console.log(`   ✅ Оборудование удалено: ${equipment.inventoryNumber}\n`);

    // 5. Проверяем результат
    console.log('📊 Шаг 5: Проверка результата...');
    const afterDelete = {
      maintenanceRequests: await MaintenanceRequest.countDocuments({ equipment: equipment._id }),
      repairRequests: await RepairRequest.countDocuments({ equipment: equipment._id }),
      maintenanceRecords: await Maintenance.countDocuments({ equipment: equipment._id }),
      equipment: await Equipment.findById(equipment._id)
    };

    // Проверяем транзакции
    const updatedBudget = await Budget.findOne({ year: new Date().getFullYear() });
    const markedTransactions = updatedBudget.transactions.filter(t => 
      t.equipmentDeleted === true
    ).length;

    console.log('   После удаления:');
    console.log(`   - Запросов на ТО: ${afterDelete.maintenanceRequests}`);
    console.log(`   - Запросов на ремонт: ${afterDelete.repairRequests}`);
    console.log(`   - Записей об обслуживании: ${afterDelete.maintenanceRecords}`);
    console.log(`   - Оборудование найдено: ${afterDelete.equipment ? 'ДА' : 'НЕТ'}`);
    console.log(`   - Помечено транзакций: ${markedTransactions}\n`);

    // 6. Финальная проверка
    console.log('='.repeat(60));
    if (
      afterDelete.maintenanceRequests === 0 &&
      afterDelete.repairRequests === 0 &&
      afterDelete.maintenanceRecords === 0 &&
      !afterDelete.equipment
    ) {
      console.log('✅ КАСКАДНОЕ УДАЛЕНИЕ ПРОШЛО УСПЕШНО!');
    } else {
      console.log('❌ ОШИБКА! Не все данные удалены!');
    }
    console.log('='.repeat(60));

    // Очистка
    await User.deleteOne({ username: 'test_delete_user' });
    await Category.deleteOne({ name: 'Тестовая категория' });
    console.log('\n🧹 Тестовые данные очищены\n');

  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    console.error(error.stack);
  } finally {
    mongoose.connection.close();
    console.log('👋 Соединение закрыто');
  }
}

testCascadeDelete();

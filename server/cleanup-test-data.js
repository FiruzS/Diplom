const mongoose = require('mongoose');
require('dotenv').config();

async function cleanup() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Подключено к базе данных\n');

    const MaintenanceRequest = require('./models/MaintenanceRequest');
    const RepairRequest = require('./models/RepairRequest');
    const Equipment = require('./models/Equipment');
    const User = require('./models/User');
    const Category = require('./models/Category');

    console.log('🗑️  Начинаем очистку тестовых данных...\n');

    // Удаляем тестовые запросы на ТО
    const maintResult = await MaintenanceRequest.deleteMany({ 
      description: { $regex: /ТЕСТ/ } 
    });
    console.log(`   - Удалено запросов на ТО: ${maintResult.deletedCount}`);

    // Удаляем тестовые запросы на ремонт
    const repairResult = await RepairRequest.deleteMany({ 
      description: { $regex: /ТЕСТ/ } 
    });
    console.log(`   - Удалено запросов на ремонт: ${repairResult.deletedCount}`);

    // Удаляем тестовое оборудование
    const equipResult = await Equipment.deleteMany({ 
      inventoryNumber: { $regex: /ТЕСТ/ } 
    });
    console.log(`   - Удалено оборудования: ${equipResult.deletedCount}`);

    // Удаляем тестового пользователя technician1
    const userResult = await User.deleteOne({ 
      username: "technician1",
      email: "technician1@test.com"
    });
    console.log(`   - Удалено пользователей: ${userResult.deletedCount}`);

    // Проверяем, осталась ли тестовая категория
    const categoryResult = await Category.deleteMany({
      name: { $regex: /Тестовая/ }
    });
    console.log(`   - Удалено категорий: ${categoryResult.deletedCount}`);

    console.log('\n✅ Очистка завершена!\n');
    
    // Проверка
    console.log('📋 Проверка остаточных данных:');
    const remainingEquip = await Equipment.countDocuments({ 
      inventoryNumber: { $regex: /ТЕСТ/ } 
    });
    const remainingMaint = await MaintenanceRequest.countDocuments({ 
      description: { $regex: /ТЕСТ/ } 
    });
    const remainingRepair = await RepairRequest.countDocuments({ 
      description: { $regex: /ТЕСТ/ } 
    });
    
    console.log(`   - Оборудование с 'ТЕСТ': ${remainingEquip}`);
    console.log(`   - Запросов ТО с 'ТЕСТ': ${remainingMaint}`);
    console.log(`   - Запросов ремонта с 'ТЕСТ': ${remainingRepair}`);
    
    if (remainingEquip === 0 && remainingMaint === 0 && remainingRepair === 0) {
      console.log('\n✨ Все тестовые данные успешно удалены!\n');
    } else {
      console.log('\n⚠️  Остались тестовые данные! Проверьте вручную.\n');
    }

    await mongoose.disconnect();
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

cleanup();

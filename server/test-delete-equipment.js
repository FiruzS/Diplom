const mongoose = require('mongoose');
require('dotenv').config();

async function testDelete() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Подключено к базе данных\n');

    const Equipment = require('./models/Equipment');
    const RepairRequest = require('./models/RepairRequest');
    const MaintenanceRequest = require('./models/MaintenanceRequest');

    // Находим тестовое оборудование
    const equipment = await Equipment.findOne({ inventoryNumber: /ТЕСТ/ });
    
    if (!equipment) {
      console.log('❌ Тестовое оборудование не найдено');
      await mongoose.disconnect();
      return;
    }

    console.log('📋 Тестовое оборудование:');
    console.log(`   ID: ${equipment._id}`);
    console.log(`   Инвентарный номер: ${equipment.inventoryNumber}`);
    console.log(`   Название: ${equipment.name}`);
    console.log(`   Статус: ${equipment.status}\n`);

    // Проверяем активные запросы
    const activeRepairRequest = await RepairRequest.findOne({
      equipment: equipment._id,
      status: { $in: ['Ожидает проверки', 'На проверке', 'Требует одобрения', 'Ожидает одобрения', 'Одобрено', 'В процессе'] }
    });
    
    const activeMaintenanceRequest = await MaintenanceRequest.findOne({
      equipment: equipment._id,
      status: { $in: ['Ожидает одобрения', 'Одобрено', 'В процессе'] }
    });

    console.log('🔍 Проверка активных запросов:');
    console.log(`   Запросы на ремонт: ${activeRepairRequest ? '❌ ЕСТЬ активные' : '✅ Нет активных'}`);
    console.log(`   Запросы на ТО: ${activeMaintenanceRequest ? '❌ ЕСТЬ активные' : '✅ Нет активных'}\n`);

    if (activeRepairRequest || activeMaintenanceRequest) {
      console.log('⚠️  Нельзя удалить оборудование с активными запросами!\n');
      
      // Удаляем активные запросы для теста
      if (activeRepairRequest) {
        await RepairRequest.findByIdAndDelete(activeRepairRequest._id);
        console.log(`🗑️  Удален запрос на ремонт: ${activeRepairRequest._id}`);
      }
      
      if (activeMaintenanceRequest) {
        await MaintenanceRequest.findByIdAndDelete(activeMaintenanceRequest._id);
        console.log(`🗑️  Удален запрос на ТО: ${activeMaintenanceRequest._id}`);
      }
      
      console.log('\n✅ Активные запросы удалены\n');
    }

    // Пытаемся удалить оборудование
    console.log('🗑️  Пытаемся удалить оборудование...');
    await Equipment.findByIdAndDelete(equipment._id);
    console.log('✅ Оборудование успешно удалено!\n');

    // Проверяем, что удалилось
    const checkDeleted = await Equipment.findById(equipment._id);
    console.log('📋 Результат:', checkDeleted ? '❌ НЕ удалено' : '✅ Удалено');

    await mongoose.disconnect();
    console.log('\n✅ Тест завершен\n');
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

testDelete();

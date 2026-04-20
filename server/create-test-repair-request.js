const mongoose = require('mongoose');
require('dotenv').config();

async function createTestRepairRequest() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');
    
    const Equipment = require('./models/Equipment');
    const RepairRequest = require('./models/RepairRequest');
    
    // Найдём оборудование со статусом "На ремонте"
    let equipment = await Equipment.findOne({ status: 'На ремонте' });
    
    if (!equipment) {
      // Если нет оборудования "На ремонте", возьмём любое и поставим статус
      equipment = await Equipment.findOne({});
      if (!equipment) {
        console.log('❌ Нет оборудования в базе!');
        process.exit(1);
      }
      equipment.status = 'На ремонте';
      await equipment.save();
      console.log(`✅ Оборудование "${equipment.name}" переведено в статус "На ремонте"`);
    }
    
    console.log(`Оборудование: ${equipment.name} (${equipment.inventoryNumber})`);
    
    // Удалим старый запрос если есть
    const existingRequest = await RepairRequest.findOne({
      equipment: equipment._id,
      status: { $in: ['Ожидает проверки', 'На проверке', 'Ожидает одобрения', 'Одобрено'] }
    });
    
    if (existingRequest) {
      // Обновим статус на "На проверке"
      existingRequest.status = 'На проверке';
      await existingRequest.save();
      console.log(`✅ Существующий запрос обновлён на статус "На проверке"`);
      console.log(`   ID запроса: ${existingRequest._id}`);
    } else {
      // Создадим новый запрос
      const request = new RepairRequest({
        equipment: equipment._id,
        type: 'Ремонт',
        status: 'На проверке',
        partName: 'Всё оборудование',
        description: `Тестовый запрос на ремонт: ${equipment.name}`,
        requestedBy: null
      });
      await request.save();
      console.log(`✅ Создан новый запрос со статусом "На проверке"`);
      console.log(`   ID запроса: ${request._id}`);
    }
    
    // Проверим что всё работает
    console.log('\n=== ПРОВЕРКА ===');
    const validRequests = await RepairRequest.find({
      status: { $in: ['Ожидает проверки', 'На проверке', 'Одобрено'] },
      equipment: { $ne: null }
    }).populate('equipment', 'name inventoryNumber');
    
    const filtered = validRequests.filter(r => r.equipment !== null);
    
    console.log(`Запросов для супер-техника: ${filtered.length}`);
    filtered.forEach(r => {
      console.log(`  - ${r.equipment?.name}: ${r.status}`);
    });
    
    console.log('\n✅ Теперь перезагрузите страницу в браузере!');
    console.log('   (Если запрос всё ещё не виден - перезагрузите сервер)');
    
    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

createTestRepairRequest();

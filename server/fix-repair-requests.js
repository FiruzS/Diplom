const mongoose = require('mongoose');
require('dotenv').config();

async function fixRepairRequests() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');
    
    require('./models/Equipment');
    const RepairRequest = require('./models/RepairRequest');
    
    // 1. Удаляем запросы с несуществующим оборудованием
    console.log('\n=== УДАЛЕНИЕ УСТАРЕВШИХ ЗАПРОСОВ ===');
    const allRequests = await RepairRequest.find({}).populate('equipment');
    let deletedCount = 0;
    
    for (const req of allRequests) {
      if (!req.equipment) {
        await RepairRequest.findByIdAndDelete(req._id);
        console.log(`Удален запрос ${req._id} (оборудование удалено)`);
        deletedCount++;
      }
    }
    console.log(`Удалено устаревших запросов: ${deletedCount}`);
    
    // 2. Проверяем оставшиеся запросы для супер-техника
    console.log('\n=== ТЕКУЩИЕ ЗАПРОСЫ ДЛЯ СУПЕР-ТЕХНИКА ===');
    const validRequests = await RepairRequest.find({
      status: { $in: ['Ожидает проверки', 'На проверке', 'Одобрено'] }
    }).populate('equipment', 'name inventoryNumber');
    
    console.log(`Найдено: ${validRequests.length}`);
    validRequests.forEach(r => {
      console.log(`  - ID: ${r._id}`);
      console.log(`    Статус: ${r.status}`);
      console.log(`    Оборудование: ${r.equipment?.name || 'N/A'}`);
    });
    
    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

fixRepairRequests();

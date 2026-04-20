const mongoose = require('mongoose');
require('dotenv').config();

async function checkRepairRequests() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');
    
    // Загружаем модели
    require('./models/Equipment');
    const RepairRequest = require('./models/RepairRequest');
    
    // Все запросы
    const allRequests = await RepairRequest.find({}).populate('equipment', 'name inventoryNumber');
    console.log('\n=== ВСЕ ЗАПРОСЫ НА РЕМОНТ ===');
    console.log('Всего:', allRequests.length);
    
    // Запросы для супер-техника (статусы: Ожидает проверки, На проверке, Одобрено)
    const forSuperTech = await RepairRequest.find({ 
      status: { $in: ['Ожидает проверки', 'На проверке', 'Одобрено'] } 
    }).populate('equipment', 'name inventoryNumber');
    
    console.log('\n=== ЗАПРОСЫ ДЛЯ СУПЕР-ТЕХНИКА ===');
    console.log('Найдено:', forSuperTech.length);
    
    forSuperTech.forEach(r => {
      console.log('---');
      console.log('ID:', r._id);
      console.log('Статус:', r.status);
      console.log('Оборудование ID:', r.equipment?._id || r.equipment);
      console.log('Оборудование имя:', r.equipment?.name || 'N/A (оборудование удалено?)');
      console.log('Часть:', r.partName || 'Всё оборудование');
    });
    
    // Проверим, существует ли оборудование для этих запросов
    console.log('\n=== ПРОВЕРКА ОБОРУДОВАНИЯ ===');
    const Equipment = require('./models/Equipment');
    for (const r of forSuperTech) {
      const equipmentId = r.equipment?._id || r.equipment;
      if (equipmentId) {
        const eq = await Equipment.findById(equipmentId);
        console.log(`Запрос ${r._id}: Оборудование ${eq ? 'существует' : 'НЕ НАЙДЕНО'}`);
      }
    }
    
    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

checkRepairRequests();

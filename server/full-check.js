const mongoose = require('mongoose');
const RepairRequest = require('./models/RepairRequest');
const Equipment = require('./models/Equipment');
const User = require('./models/User');

async function test() {
  await mongoose.connect('mongodb://localhost:27017/equipment_db');
  
  console.log('\n=== ВСЕ ЗАПРОСЫ В БАЗЕ ===');
  const allRequests = await RepairRequest.find({})
    .sort({ createdAt: -1 })
    .limit(10);
    
  for (const r of allRequests) {
    const equip = await Equipment.findById(r.equipment);
    const user = r.requestedBy ? await User.findById(r.requestedBy) : null;
    console.log(`ID: ${r._id} | Статус: "${r.status}" | Стоимость: ${r.estimatedCost} | Оборудование: ${equip?.name || 'N/A'} | Техник: ${user?.fullName || 'N/A'}`);
  }
  
  console.log('\n=== ЗАПРОСЫ "ОЖИДАЕТ ОДОБРЕНИЯ" ===');
  const waitingApproval = await RepairRequest.find({ status: 'Ожидает одобрения' })
    .populate('equipment', 'name inventoryNumber')
    .populate('requestedBy', 'fullName');
    
  console.log('Найдено:', waitingApproval.length, 'запросов');
  waitingApproval.forEach(r => {
    console.log(`ID: ${r._id} | Оборудование: ${r.equipment?.name} | Стоимость: ${r.estimatedCost} ₽ | Техник: ${r.requestedBy?.fullName}`);
  });
  
  console.log('\n=== ПРОВЕРКА КОНКРЕТНОГО ЗАПРОСА (69a6e24d6dc9e21040f245ea) ===');
  const specificRequest = await RepairRequest.findById('69a6e24d6dc9e21040f245ea')
    .populate('equipment', 'name inventoryNumber')
    .populate('requestedBy', 'fullName');
    
  if (specificRequest) {
    console.log('Найден:');
    console.log('  ID:', specificRequest._id);
    console.log('  Статус:', specificRequest.status);
    console.log('  Стоимость:', specificRequest.estimatedCost, '₽');
    console.log('  Оборудование:', specificRequest.equipment?.name);
    console.log('  Техник:', specificRequest.requestedBy?.fullName);
  } else {
    console.log('НЕ НАЙДЕН!');
  }
  
  process.exit(0);
}

test().catch(err => {
  console.error('Ошибка:', err);
  process.exit(1);
});

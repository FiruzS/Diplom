const mongoose = require('mongoose');
const RepairRequest = require('./models/RepairRequest');

async function test() {
  await mongoose.connect('mongodb://localhost:27017/equipment_db');
  
  // Проверяем все запросы
  const allRequests = await RepairRequest.find({}).sort({ createdAt: -1 }).limit(10);
  console.log('\n=== ВСЕ ПОСЛЕДНИЕ ЗАПРОСЫ ===');
  allRequests.forEach(r => {
    console.log(`ID: ${r._id} | Статус: "${r.status}" | Стоимость: ${r.estimatedCost} | Оборудование: ${r.equipment}`);
  });
  
  // Проверяем конкретно запрос "Ожидает одобрения"
  const waitingApproval = await RepairRequest.find({ status: 'Ожидает одобрения' })
    .populate('equipment', 'name inventoryNumber')
    .populate('requestedBy', 'fullName');
    
  console.log('\n=== ЗАПРОСЫ "ОЖИДАЕТ ОДОБРЕНИЯ" ===');
  console.log('Найдено:', waitingApproval.length);
  waitingApproval.forEach(r => {
    console.log(`ID: ${r._id} | Статус: "${r.status}" | Оборудование: ${r.equipment?.name} | Стоимость: ${r.estimatedCost} | Техник: ${r.requestedBy?.fullName}`);
  });
  
  process.exit(0);
}

test().catch(err => {
  console.error('Ошибка:', err);
  process.exit(1);
});

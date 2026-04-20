const mongoose = require('mongoose');
const MaintenanceRequest = require('./models/MaintenanceRequest');

mongoose.connect('mongodb://localhost:27017/diploma').then(async () => {
  console.log('✅ Подключено к MongoDB');
  
  const requests = await MaintenanceRequest.find()
    .populate('equipment', 'name inventoryNumber')
    .populate('assignedTo', 'fullName');
  
  console.log('\n📋 ВСЕГО ЗАПРОСОВ:', requests.length);
  console.log('='.repeat(80));
  
  requests.forEach(r => {
    console.log(`ID: ${r._id}`);
    console.log(`  Сумма: ${r.estimatedCost} ₽`);
    console.log(`  Статус: ${r.status}`);
    console.log(`  Оборудование: ${r.equipment?.inventoryNumber || 'N/A'}`);
    console.log(`  Техник: ${r.assignedTo ? r.assignedTo.fullName : 'НЕ НАЗНАЧЕН'}`);
    console.log('-'.repeat(80));
  });
  
  process.exit(0);
});

const mongoose = require('mongoose');
const MaintenanceRequest = require('./models/MaintenanceRequest');

mongoose.connect('mongodb://localhost:27017/diploma').then(async () => {
  const all = await MaintenanceRequest.find()
    .populate('assignedTo', 'fullName role')
    .sort({createdAt: -1});
    
  console.log('\n=== ВСЕ ЗАПРОСЫ НА ОБСЛУЖИВАНИЕ ===\n');
  all.forEach((r, i) => {
    console.log(`${i+1}. ID: ${r._id}`);
    console.log(`   Статус: ${r.status}`);
    console.log(`   Техник: ${r.assignedTo ? r.assignedTo.fullName + ' (' + r.assignedTo.role + ')' : '❌ НЕ НАЗНАЧЕН'}`);
    console.log(`   Сумма: ${r.estimatedCost} ₽`);
    console.log('');
  });
  
  process.exit(0);
});

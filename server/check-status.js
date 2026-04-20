const mongoose = require('mongoose');
const RepairRequest = require('./models/RepairRequest');

async function test() {
  await mongoose.connect('mongodb://localhost:27017/equipment_db');
  
  const request = await RepairRequest.findById('69a6e24d6dc9e21040f245ea');
  console.log('\n=== ПРОВЕРКА СТАТУСА ===');
  console.log('ID:', request._id.toString());
  console.log('Статус (bytes):', Buffer.from(request.status).toString('hex'));
  console.log('Статус (текст):', request.status);
  console.log('Длина статуса:', request.status.length);
  
  // Проверяем все возможные статусы
  const statuses = [
    'Ожидает одобрения',
    'Ожидает одобрения ',  // с пробелом
    ' ожидает одобрения',  // с пробелом в начале
    'Ожидает  одобрения'   // с двумя пробелами
  ];
  
  for (const status of statuses) {
    const count = await RepairRequest.countDocuments({ status });
    console.log(`Статус "${status}" (длина: ${status.length}): найдено ${count} запросов`);
  }
  
  process.exit(0);
}

test().catch(err => {
  console.error('Ошибка:', err);
  process.exit(1);
});

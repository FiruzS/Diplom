const mongoose = require('mongoose');

mongoose.connect('mongodb://localhost:27017/equipment_db')
  .then(() => console.log('✅ Подключено к MongoDB'))
  .catch(err => {
    console.error('❌ Ошибка подключения к MongoDB:', err.message);
    process.exit(1);
  });

async function checkEquipment() {
  try {
    const Equipment = require('./models/Equipment');
    
    // Проверяем EQ-002
    const equipment = await Equipment.findOne({ inventoryNumber: 'EQ-002' });
    
    if (!equipment) {
      console.log('❌ Оборудование EQ-002 не найдено!');
      mongoose.disconnect();
      process.exit(1);
    }
    
    console.log('\n=== ПРОВЕРКА ОБОРУДОВАНИЯ EQ-002 ===\n');
    console.log('Название:', equipment.name);
    console.log('Статус:', equipment.status);
    console.log('Инвентарный номер:', equipment.inventoryNumber);
    
    console.log('\n--- assemblyParts ---');
    if (equipment.assemblyParts && equipment.assemblyParts.length > 0) {
      equipment.assemblyParts.forEach((part, index) => {
        console.log(`\nДеталь ${index + 1}:`);
        console.log('  ID:', part._id.toString());
        console.log('  Название:', part.name);
        console.log('  Статус:', part.status || 'не указан');
        console.log('  isFaulty:', part.isFaulty || false);
        console.log('  faultySince:', part.faultySince || 'не указано');
      });
    } else {
      console.log('Нет деталей');
    }
    
    console.log('\n--- faultyParts (список поломок) ---');
    if (equipment.faultyParts && equipment.faultyParts.length > 0) {
      equipment.faultyParts.forEach((fp, index) => {
        console.log(`\nПоломка ${index + 1}:`);
        console.log('  partId:', fp.partId);
        console.log('  partName:', fp.partName);
        console.log('  isActive:', fp.isActive);
        console.log('  reportedAt:', fp.reportedAt);
      });
    } else {
      console.log('Нет активных поломок');
    }
    
    mongoose.disconnect();
    console.log('\n✅ Проверка завершена\n');
    
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    console.error(error.stack);
    mongoose.disconnect();
    process.exit(1);
  }
}

checkEquipment();

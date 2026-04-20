const mongoose = require('mongoose');
const Equipment = require('../models/Equipment');

async function clearOverdueMaintenanceForEq001Eq002() {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/equipment_db';
  const inventoryNumbers = ['EQ-001', 'EQ-002'];

  try {
    await mongoose.connect(uri);
    console.log('✅ Подключено к MongoDB');

    const before = await Equipment.find(
      { inventoryNumber: { $in: inventoryNumbers } },
      { inventoryNumber: 1, name: 1, nextMaintenanceDate: 1, status: 1 }
    ).lean();

    if (before.length === 0) {
      console.log('ℹ️ Оборудование не найдено:', inventoryNumbers.join(', '));
      return;
    }

    console.log('\n=== ДО ===');
    before.forEach((e) => {
      console.log(
        `- ${e.inventoryNumber} | ${e.name} | status=${e.status} | nextMaintenanceDate=${e.nextMaintenanceDate ?? 'null'}`
      );
    });

    const result = await Equipment.updateMany(
      { inventoryNumber: { $in: inventoryNumbers } },
      { $set: { nextMaintenanceDate: null } }
    );

    console.log(`\n✅ Обновлено документов: ${result.modifiedCount || 0}`);

    const after = await Equipment.find(
      { inventoryNumber: { $in: inventoryNumbers } },
      { inventoryNumber: 1, name: 1, nextMaintenanceDate: 1, status: 1 }
    ).lean();

    console.log('\n=== ПОСЛЕ ===');
    after.forEach((e) => {
      console.log(
        `- ${e.inventoryNumber} | ${e.name} | status=${e.status} | nextMaintenanceDate=${e.nextMaintenanceDate ?? 'null'}`
      );
    });
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close().catch(() => {});
    console.log('\n👋 Соединение закрыто');
  }
}

clearOverdueMaintenanceForEq001Eq002();


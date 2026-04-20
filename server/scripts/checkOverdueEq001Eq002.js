const mongoose = require('mongoose');
const Equipment = require('../models/Equipment');

async function check() {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/equipment_db';
  const now = new Date();

  try {
    await mongoose.connect(uri);
    const overdue = await Equipment.find(
      { nextMaintenanceDate: { $lt: now }, status: 'В работе' },
      { inventoryNumber: 1, name: 1, nextMaintenanceDate: 1 }
    ).lean();

    const hit = overdue.filter((e) => ['EQ-001', 'EQ-002'].includes(e.inventoryNumber));
    console.log('overdue count:', overdue.length);
    console.log('EQ-001/EQ-002 in overdue:', hit.length);
    if (hit.length) {
      console.log(hit.map((e) => `${e.inventoryNumber} | ${e.name}`).join('\n'));
    }
  } catch (e) {
    console.error('❌ Ошибка проверки:', e.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close().catch(() => {});
  }
}

check();


const mongoose = require('mongoose');
const Maintenance = require('../models/Maintenance');
require('dotenv').config();

async function clearMaintenance() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/equipment_db');
    console.log('✅ Подключено к MongoDB');
    
    const result = await Maintenance.deleteMany({});
    console.log(`✅ Удалено ${result.deletedCount} записей обслуживания`);
    
    await mongoose.disconnect();
    console.log('✅ Отключено от MongoDB');
    process.exit(0);
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    process.exit(1);
  }
}

clearMaintenance();

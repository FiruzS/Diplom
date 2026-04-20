const mongoose = require('mongoose');
const Equipment = require('../models/Equipment');

async function deleteTwoOverdueTasks() {
  try {
    await mongoose.connect('mongodb://localhost:27017/equipment_db');
    console.log('✅ Подключено к MongoDB\n');

    // Находим токарный станок EQ-001
    const lathe = await Equipment.findOne({ inventoryNumber: 'EQ-001' });
    
    if (!lathe) {
      console.log('❌ Токарный станок EQ-001 не найден!');
      return;
    }

    // Находим фрезерный станок EQ-002
    const milling = await Equipment.findOne({ inventoryNumber: 'EQ-002' });
    
    if (!milling) {
      console.log('❌ Фрезерный станок EQ-002 не найден!');
      return;
    }

    console.log('=== УДАЛЕНИЕ ДВУХ ПРОСРОЧЕННЫХ ЗАДАЧ ===\n');

    // Удаляем часть "Станина" из EQ-001
    const part1Index = lathe.assemblyParts.findIndex(p => p.name === 'Станина');
    if (part1Index !== -1) {
      const partName = lathe.assemblyParts[part1Index].name;
      lathe.assemblyParts.splice(part1Index, 1);
      await lathe.save();
      console.log(`✅ Удалена часть "${partName}" из оборудования EQ-001 (Токарный станок ЧПУ)`);
    } else {
      console.log('⚠️  Часть "Станина" не найдена в EQ-001');
    }

    // Удаляем часть "Консоль" из EQ-002
    const part2Index = milling.assemblyParts.findIndex(p => p.name === 'Консоль');
    if (part2Index !== -1) {
      const partName = milling.assemblyParts[part2Index].name;
      milling.assemblyParts.splice(part2Index, 1);
      await milling.save();
      console.log(`✅ Удалена часть "${partName}" из оборудования EQ-002 (Фрезерный станок)`);
    } else {
      console.log('⚠️  Часть "Консоль" не найдена в EQ-002');
    }

    console.log('\n===========================================');
    console.log('🎉 ГОТОВО! Две просроченные задачи удалены.');
    console.log('===========================================\n');

    await mongoose.connection.close();
    console.log('👋 Соединение закрыто');
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    process.exit(1);
  }
}

deleteTwoOverdueTasks();

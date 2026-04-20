// Миграция: конвертация lastMaintenanceBy из String в ObjectId
const mongoose = require('mongoose');
require('dotenv').config();

const Equipment = require('../models/Equipment');
const User = require('../models/User');

async function migrateLastMaintenanceBy() {
  try {
    // Подключаемся к базе
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/diplom');
    console.log('✅ Подключено к MongoDB\n');

    console.log('📝 Поиск оборудования с частями где lastMaintenanceBy строка...\n');

    // Находим все оборудования с assemblyParts
    const equipmentList = await Equipment.find({
      'assemblyParts.0': { $exists: true }
    });

    console.log(`Найдено оборудований с частями: ${equipmentList.length}`);

    let updatedCount = 0;
    let errorCount = 0;

    for (const equipment of equipmentList) {
      let needsUpdate = false;

      // Проверяем каждую часть
      for (let i = 0; i < equipment.assemblyParts.length; i++) {
        const part = equipment.assemblyParts[i];
        
        // Если lastMaintenanceBy это строка, пытаемся найти пользователя
        if (typeof part.lastMaintenanceBy === 'string' && part.lastMaintenanceBy.trim()) {
          console.log(`\n📋 Оборудование: ${equipment.name} (${equipment.inventoryNumber})`);
          console.log(`   Часть #${i + 1}: ${part.name}`);
          console.log(`   Текущее значение: "${part.lastMaintenanceBy}"`);

          // Пытаемся найти пользователя по username или fullName
          const user = await User.findOne({
            $or: [
              { username: part.lastMaintenanceBy },
              { fullName: part.lastMaintenanceBy }
            ]
          });

          if (user) {
            console.log(`   ✅ Найден пользователь: ${user.fullName} (${user.username})`);
            part.lastMaintenanceBy = user._id;
            needsUpdate = true;
          } else {
            console.log(`   ⚠️ Пользователь не найден, очищаем поле`);
            part.lastMaintenanceBy = undefined;
            needsUpdate = true;
          }
        }
      }

      // Сохраняем если были изменения
      if (needsUpdate) {
        try {
          await equipment.save();
          updatedCount++;
          console.log(`   ✅ Обновлено\n`);
        } catch (err) {
          errorCount++;
          console.error(`   ❌ Ошибка сохранения: ${err.message}\n`);
        }
      }
    }

    console.log('\n' + '='.repeat(60));
    console.log('🎉 МИГРАЦИЯ ЗАВЕРШЕНА!');
    console.log('='.repeat(60));
    console.log(`✅ Обновлено оборудований: ${updatedCount}`);
    console.log(`❌ Ошибок: ${errorCount}`);
    console.log('='.repeat(60));

  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    console.error(error.stack);
  } finally {
    mongoose.connection.close();
    console.log('\n👋 Соединение закрыто');
  }
}

migrateLastMaintenanceBy();

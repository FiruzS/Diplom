const mongoose = require('mongoose');
const Category = require('../models/Category');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/equipment_db';

async function checkCategories() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Подключено к базе данных\n');

    const allCategories = await Category.find({}).sort({ name: 1 });
    
    console.log('=== ВСЕ КАТЕГОРИИ В БАЗЕ ===\n');
    
    if (allCategories.length === 0) {
      console.log('❌ Категории НЕ НАЙДЕНЫ!\n');
      console.log('💡 Нужно добавить категории через скрипт seed.js\n');
    } else {
      console.log(`📊 Найдено категорий: ${allCategories.length}\n`);
      allCategories.forEach((cat, i) => {
        console.log(`${i+1}. ${cat.name}`);
        if (cat.icon) {
          console.log(`   Иконка: ${cat.icon}`);
        }
        if (cat.description) {
          console.log(`   Описание: ${cat.description}`);
        }
        console.log('');
      });
    }

    await mongoose.connection.close();
    console.log('🔌 Соединение закрыто');
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    throw error;
  }
}

if (require.main === module) {
  checkCategories()
    .then(() => {
      console.log('✅ Проверка завершена');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Ошибка:', error.message);
      process.exit(1);
    });
}

module.exports = checkCategories;

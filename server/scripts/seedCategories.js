// Скрипт для добавления новых категорий оборудования
const mongoose = require('mongoose');
require('dotenv').config();

const Category = require('../models/Category');

async function seedCategories() {
  try {
    // Подключаемся к базе
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/diplom');
    console.log('✅ Подключено к MongoDB\n');

    const categories = [
      // Станки
      { name: 'Станки', description: 'Металлообрабатывающие станки', icon: '🏭' },
      
      // Транспорт
      { name: 'Транспорт', description: 'Автомобили, погрузчики, тележки', icon: '🚗' },
      
      // Компьютеры и оргтехника
      { name: 'Компьютеры и оргтехника', description: 'ПК, ноутбуки, принтеры, сканеры', icon: '💻' },
      
      // Электрооборудование
      { name: 'Электрооборудование', description: 'Генераторы, трансформаторы, ИБП', icon: '⚡' },
      
      // Инструменты
      { name: 'Инструменты', description: 'Электроинструменты, пневмоинструменты', icon: '🔧' },
      
      // Вентиляция и кондиционирование
      { name: 'Вентиляция и кондиционирование', description: 'Кондиционеры, вентиляционные установки', icon: '❄️' },
      
      // Подъёмное оборудование
      { name: 'Подъёмное оборудование', description: 'Краны, лебёдки, подъёмники', icon: '🏗️' },
      
      // Насосное оборудование
      { name: 'Насосное оборудование', description: 'Насосы, компрессоры', icon: '💧' },
      
      // Измерительные приборы
      { name: 'Измерительные приборы', description: 'Датчики, измерительные приборы', icon: '📊' },
      
      // Производственные линии
      { name: 'Производственные линии', description: 'Автоматизированные производственные линии', icon: '🏭' },
      
      // Робототехника
      { name: 'Робототехника', description: 'Промышленные роботы и манипуляторы', icon: '🤖' },
      
      // Складское оборудование
      { name: 'Складское оборудование', description: 'Стеллажи, подъёмные столы', icon: '📦' },
      
      // Упаковочное оборудование
      { name: 'Упаковочное оборудование', description: 'Упаковочные машины и линии', icon: '📦' },
      
      // Лабораторное оборудование
      { name: 'Лабораторное оборудование', description: 'Испытательное и лабораторное оборудование', icon: '🔬' },
      
      // Оборудование для контроля качества
      { name: 'Оборудование для контроля качества', description: 'Дефектоскопы, тестеры', icon: '✅' }
    ];

    console.log('📝 Добавление категорий...\n');

    for (const cat of categories) {
      const category = await Category.findOneAndUpdate(
        { name: cat.name },
        cat,
        { upsert: true, new: true }
      );
      console.log(`   ✅ ${cat.icon} ${category.name}`);
    }

    console.log('\n🎉 Все категории добавлены!');
    
    // Покажем общее количество
    const total = await Category.countDocuments();
    console.log(`\n📊 Всего категорий: ${total}`);

  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    console.error(error.stack);
  } finally {
    mongoose.connection.close();
    console.log('\n👋 Соединение закрыто');
  }
}

seedCategories();

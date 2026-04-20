const mongoose = require('mongoose');
const User = require('../models/User');

// Подключение к MongoDB
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/equipment-management';

mongoose.connect(MONGODB_URI)
  .then(() => console.log('✅ MongoDB подключен'))
  .catch(err => {
    console.error('❌ Ошибка подключения к MongoDB:', err);
    process.exit(1);
  });

async function checkAndDeleteSuperTechnicians() {
  try {
    // Находим всех супер-техников
    const superTechs = await User.find({ role: 'super_technician', isActive: true });
    
    console.log('\n📊 Найдено супер-техников:', superTechs.length);
    console.log('===========================================\n');
    
    if (superTechs.length === 0) {
      console.log('ℹ️ Супер-техники не найдены!');
      process.exit(0);
      return;
    }
    
    // Выводим список всех супер-техников
    console.log('📋 Список супер-техников:\n');
    superTechs.forEach((tech, index) => {
      console.log(`${index + 1}. Username: ${tech.username}`);
      console.log('   Email:', tech.email);
      console.log('   ФИО:', tech.fullName);
      console.log('   ID:', tech._id);
      console.log('   Создан:', tech.createdAt);
      console.log('-------------------------------------------\n');
    });
    
    // Находим super_tech (которого нужно сохранить)
    const keepUser = superTechs.find(t => t.username === 'super_tech');
    
    if (!keepUser) {
      console.log('⚠️ Пользователь "super_tech" не найден!');
      console.log('   Будут сохранены все пользователи.\n');
      process.exit(0);
      return;
    }
    
    console.log('✅ Сохраняем пользователя:', keepUser.username);
    console.log('   Email:', keepUser.email);
    console.log('   ФИО:', keepUser.fullName);
    console.log('');
    
    // Находим пользователей для удаления (все кроме super_tech)
    const toDelete = superTechs.filter(t => t.username !== 'super_tech');
    
    if (toDelete.length === 0) {
      console.log('🎉 Все супер-техники уже в порядке! Оставлен только super_tech');
      process.exit(0);
      return;
    }
    
    console.log(`❌ Будет удалено супер-техников: ${toDelete.length}\n`);
    
    // Удаляем лишних супер-техников
    for (const user of toDelete) {
      console.log(`Удаление: ${user.username} (${user.email})...`);
      await User.findByIdAndDelete(user._id);
      console.log(`✅ Удалён: ${user.username}\n`);
    }
    
    console.log('===========================================');
    console.log('✅ Готово! Оставлен только супер-техник: super_tech');
    console.log('===========================================\n');
    
    // Финальная проверка
    const remaining = await User.find({ role: 'super_technician', isActive: true });
    console.log('📊 Итого осталось супер-техников:', remaining.length);
    remaining.forEach(tech => {
      console.log('   -', tech.username, `(${tech.email})`);
    });
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    process.exit(1);
  }
}

checkAndDeleteSuperTechnicians();

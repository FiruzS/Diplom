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

async function setSuperTechData() {
  try {
    // Находим супер-техника
    const superTech = await User.findOne({ role: 'super_technician', isActive: true });
    
    if (!superTech) {
      console.log('❌ Супер-техник не найден!');
      console.log('   Сначала создайте супер-техника через createSuperTechnician.js');
      process.exit(1);
      return;
    }
    
    console.log('\n📊 Обновление данных супер-техника\n');
    console.log('===========================================\n');
    
    // Обновляем username на super_tech
    if (superTech.username !== 'super_tech') {
      const oldUsername = superTech.username;
      superTech.username = 'super_tech';
      await superTech.save();
      console.log(`✅ Username обновлён: ${oldUsername} → super_tech`);
    } else {
      console.log('✅ Username уже корректный: super_tech');
    }
    
    // Обновляем ФИО на "Иванов Иван Иванович"
    const expectedFullName = 'Иванов Иван Иванович';
    if (superTech.fullName !== expectedFullName) {
      const oldFullName = superTech.fullName;
      superTech.fullName = expectedFullName;
      await superTech.save();
      console.log(`✅ ФИО обновлено: ${oldFullName} → ${expectedFullName}`);
    } else {
      console.log('✅ ФИО уже корректное: Иванов Иван Иванович');
    }
    
    console.log('\n===========================================');
    console.log('✅ Все данные обновлены успешно!');
    console.log('===========================================\n');
    
    // Показываем итоговые данные
    const updated = await User.findOne({ role: 'super_technician', isActive: true });
    console.log('📋 Итоговые данные:\n');
    console.log('Username:', updated.username);
    console.log('ФИО:', updated.fullName);
    console.log('Email:', updated.email);
    console.log('Роль:', updated.role);
    console.log('\n✅ Супер-техник готов к работе!\n');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    process.exit(1);
  }
}

setSuperTechData();

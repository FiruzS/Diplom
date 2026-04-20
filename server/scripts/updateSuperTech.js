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

async function updateSuperTech() {
  try {
    // Находим супер-техника
    const superTech = await User.findOne({ role: 'super_technician', isActive: true });
    
    if (!superTech) {
      console.log('❌ Супер-техник не найден!');
      process.exit(1);
      return;
    }
    
    console.log('\n📊 Текущий супер-техник:\n');
    console.log('Username:', superTech.username);
    console.log('Email:', superTech.email);
    console.log('ФИО:', superTech.fullName);
    console.log('Роль:', superTech.role);
    console.log('Создан:', superTech.createdAt);
    console.log('\n===========================================\n');
    
    // Обновляем данные если нужно
    if (superTech.username !== 'super_tech') {
      console.log(`⚠️ Username отличается от 'super_tech'`);
      console.log(`   Текущий: ${superTech.username}`);
      
      const confirm = await new Promise(resolve => {
        const readline = require('readline').createInterface({
          input: process.stdin,
          output: process.stdout
        });
        
        readline.question('Обновить username на "super_tech"? (y/n): ', answer => {
          readline.close();
          resolve(answer.toLowerCase() === 'y');
        });
      });
      
      if (confirm) {
        superTech.username = 'super_tech';
        await superTech.save();
        console.log('✅ Username обновлён\n');
      }
    } else {
      console.log('✅ Username корректный: super_tech\n');
    }
    
    // Проверяем ФИО
    const expectedFullName = 'Иванов Иван Иванович';
    if (superTech.fullName !== expectedFullName) {
      console.log(`⚠️ ФИО отличается от "${expectedFullName}"`);
      console.log(`   Текущее: ${superTech.fullName}`);
      
      const confirm = await new Promise(resolve => {
        const readline = require('readline').createInterface({
          input: process.stdin,
          output: process.stdout
        });
        
        readline.question(`Обновить ФИО на "${expectedFullName}"? (y/n): `, answer => {
          readline.close();
          resolve(answer.toLowerCase() === 'y');
        });
      });
      
      if (confirm) {
        superTech.fullName = expectedFullName;
        await superTech.save();
        console.log('✅ ФИО обновлено\n');
      }
    } else {
      console.log('✅ ФИО корректное: Иванов Иван Иванович\n');
    }
    
    console.log('===========================================');
    console.log('✅ Проверка завершена!');
    console.log('===========================================\n');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    process.exit(1);
  }
}

updateSuperTech();

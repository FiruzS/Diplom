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

async function createSuperTechnician() {
  try {
    // Проверяем существует ли уже супер-техник
    const existing = await User.findOne({ role: 'super_technician', isActive: true });
    
    if (existing) {
      console.log('⛔ СУПЕР-ТЕХНИК УЖЕ СУЩЕСТВУЕТ!');
      console.log('\nℹ️ В системе может быть только ОДИН супер-техник.\n');
      console.log('Существующий супер-техник:');
      console.log(`   Username: ${existing.username}`);
      console.log(`   Email: ${existing.email}`);
      console.log(`   ФИО: ${existing.fullName}`);
      console.log(`   ID: ${existing._id}`);
      console.log(`   Создан: ${existing.createdAt}\n`);
      console.log('===========================================');
      console.log('❌ Создание отменено (уже есть супер-техник)');
      console.log('===========================================\n');
      process.exit(0);
      return;
    }

    // Создаём супер-техника
    const superTechnician = new User({
      username: 'super_tech',
      email: 'super@tech.com',
      password: 'super123', // Будет захеширован автоматически
      fullName: 'Супер Техник',
      role: 'super_technician',
      department: 'Технический отдел',
      phone: '+7 (999) 000-00-00'
    });

    await superTechnician.save();

    console.log('✅ Супер-техник успешно создан!');
    console.log('\n📋 Данные для входа:');
    console.log('   Username: super_tech');
    console.log('   Password: super123');
    console.log('\n⚠️ Не забудьте сменить пароль после первого входа!');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Ошибка создания супер-техника:', error.message);
    process.exit(1);
  }
}

createSuperTechnician();

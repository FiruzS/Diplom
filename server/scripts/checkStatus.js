const mongoose = require('mongoose');
const Notification = require('../models/Notification');

mongoose.connect('mongodb://localhost:27017/equipment_db')
  .then(async () => {
    console.log('=== ПРОВЕРКА СТАТУСА ===\n');
    
    // 1. Поломки у админа которые НЕ отправлены супер-технику
    const adminNotifs = await Notification.find({ 
      recipientRole: 'admin', 
      'data.notificationType': 'equipment_breakdown'
    });
    
    console.log('1. Поломки у АДМИНА:', adminNotifs.length);
    adminNotifs.forEach(n => {
      console.log(`   - ${n.data?.equipmentName} | sentToSuperTech: ${n.data?.sentToSuperTechnician || false}`);
    });
    
    // 2. Запросы у супер-техника
    const superNotifs = await Notification.find({ 
      recipientRole: 'super_technician', 
      'data.notificationType': 'repair_task' 
    });
    
    console.log('\n2. Запросы у СУПЕР-ТЕХНИКА:', superNotifs.length);
    superNotifs.forEach(n => {
      console.log(`   - ${n.data?.equipmentName} | status: ${n.data?.status || 'нет'}`);
    });
    
    // 3. Запросы у менеджера
    const managerNotifs = await Notification.find({ 
      recipientRole: 'manager'
    });
    
    console.log('\n3. Запросы у МЕНЕДЖЕРА:', managerNotifs.length);
    managerNotifs.forEach(n => {
      console.log(`   - ${n.data?.notificationType} | ${n.data?.equipmentName}`);
    });
    
    console.log('\n=== ИТОГО ===');
    console.log('Админ может отправить:', adminNotifs.filter(n => !n.data?.sentToSuperTechnician).length);
    console.log('Супер-техник видит:', superNotifs.length);
    
    mongoose.disconnect();
  })
  .catch(err => {
    console.error('Ошибка:', err);
    mongoose.disconnect();
  });

const mongoose = require('mongoose');
const Notification = require('../models/Notification');

mongoose.connect('mongodb://localhost:27017/equipment_db')
  .then(async () => {
    // Сбросить статус repair_task уведомлений которые не имеют статуса или имеют completed
    const result = await Notification.updateMany(
      { 
        recipientRole: 'super_technician', 
        'data.notificationType': 'repair_task',
        $or: [
          { 'data.status': { $exists: false } },
          { 'data.status': null }
        ]
      }, 
      { 
        $set: { 'data.status': 'new' } 
      }
    );
    
    console.log('✅ Обновлено repair_task уведомлений:', result.modifiedCount);
    
    // Также проверим текущее состояние
    const tasks = await Notification.find({ 
      recipientRole: 'super_technician', 
      'data.notificationType': 'repair_task' 
    });
    
    console.log('\nВсе repair_task задачи:');
    tasks.forEach(t => {
      console.log(`  - ${t._id}: status=${t.data?.status}, isRead=${t.isRead}`);
    });
    
    mongoose.disconnect();
  })
  .catch(err => {
    console.error('Ошибка:', err);
    mongoose.disconnect();
  });

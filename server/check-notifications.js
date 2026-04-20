const mongoose = require('mongoose');
require('dotenv').config();

async function checkNotifications() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB\n');
    
    const Notification = require('./models/Notification');
    
    // Все уведомления для супер-техника
    const allForSuperTech = await Notification.find({
      recipientRole: 'super_technician'
    });
    console.log('=== ВСЕ УВЕДОМЛЕНИЯ ДЛЯ СУПЕР-ТЕХНИКА ===');
    console.log('Всего:', allForSuperTech.length);
    
    // Уведомления типа repair_task
    const repairTasks = await Notification.find({
      recipientRole: 'super_technician',
      'data.notificationType': 'repair_task'
    });
    console.log('\n=== УВЕДОМЛЕНИЯ ТИПА repair_task ===');
    console.log('Найдено:', repairTasks.length);
    
    repairTasks.forEach(n => {
      console.log('---');
      console.log('ID:', n._id);
      console.log('Заголовок:', n.title);
      console.log('Статус:', n.data?.status);
      console.log('Оборудование:', n.data?.equipmentName);
    });
    
    if (repairTasks.length === 0) {
      console.log('\n❌ НЕТ УВЕДОМЛЕНИЙ О РЕМОНТЕ!');
      console.log('   Нужно создать уведомление при отправке админом.');
    }
    
    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

checkNotifications();

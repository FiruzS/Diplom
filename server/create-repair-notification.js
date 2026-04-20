const mongoose = require('mongoose');
require('dotenv').config();

async function createRepairNotification() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB\n');
    
    require('./models/Equipment');
    const RepairRequest = require('./models/RepairRequest');
    const Notification = require('./models/Notification');
    
    // Находим активный запрос на ремонт
    const repairRequest = await RepairRequest.findOne({
      status: { $in: ['Ожидает проверки', 'На проверке', 'Одобрено'] }
    }).populate('equipment', 'name inventoryNumber');
    
    if (!repairRequest) {
      console.log('❌ Нет активных запросов на ремонт!');
      process.exit(1);
    }
    
    console.log('Найден запрос на ремонт:');
    console.log('  ID:', repairRequest._id);
    console.log('  Оборудование:', repairRequest.equipment?.name);
    console.log('  Статус:', repairRequest.status);
    
    // Проверяем, есть ли уже уведомление
    const existingNotification = await Notification.findOne({
      recipientRole: 'super_technician',
      'data.notificationType': 'repair_task',
      'data.repairRequestId': repairRequest._id
    });
    
    if (existingNotification) {
      console.log('\n⚠️ Уведомление уже существует');
      process.exit(0);
    }
    
    // Создаём уведомление для супер-техника
    const notification = new Notification({
      title: '🛠️ Задание на ремонт',
      message: `Оборудование "${repairRequest.equipment?.name}" (${repairRequest.equipment?.inventoryNumber}) требует ремонта. Проверьте поломку и запросите средства на ремонт.`,
      type: 'warning',
      priority: 'high',
      recipientRole: 'super_technician',
      equipment: repairRequest.equipment?._id,
      data: {
        notificationType: 'repair_task',
        status: 'new',
        inventoryNumber: repairRequest.equipment?.inventoryNumber,
        equipmentId: repairRequest.equipment?._id,
        equipmentName: repairRequest.equipment?.name,
        partName: repairRequest.partName || '',
        repairRequestId: repairRequest._id
      }
    });
    
    await notification.save();
    console.log('\n✅ УВЕДОМЛЕНИЕ СОЗДАНО!');
    console.log('   ID:', notification._id);
    console.log('\n   Теперь обновите страницу в браузере!');
    
    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

createRepairNotification();

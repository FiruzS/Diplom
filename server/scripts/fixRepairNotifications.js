const mongoose = require('mongoose');
const Equipment = require('../models/Equipment');
const Notification = require('../models/Notification');

mongoose.connect('mongodb://localhost:27017/equipment_db')
  .then(async () => {
    // Найти оборудование EQ-001
    const eq = await Equipment.findOne({ inventoryNumber: 'EQ-001' });
    
    if (!eq) {
      console.log('❌ Оборудование EQ-001 не найдено');
      mongoose.disconnect();
      return;
    }
    
    console.log('Equipment ID:', eq._id);
    
    // Обновить уведомления без equipmentId
    const result = await Notification.updateMany(
      { 
        'data.notificationType': 'repair_task'
      }, 
      { 
        $set: { 
          'data.equipmentId': eq._id.toString(),
          'equipment': eq._id 
        } 
      }
    );
    
    console.log('✅ Обновлено уведомлений:', result.modifiedCount);
    
    mongoose.disconnect();
  })
  .catch(err => {
    console.error('Ошибка:', err);
    mongoose.disconnect();
  });

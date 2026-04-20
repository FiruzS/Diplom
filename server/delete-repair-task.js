const mongoose = require('mongoose');
require('dotenv').config();

async function deleteRepairTask() {
  await mongoose.connect(process.env.MONGODB_URI);
  const Notification = require('./models/Notification');
  
  const r = await Notification.deleteMany({
    recipientRole: 'super_technician',
    'data.notificationType': 'repair_task'
  });
  
  console.log('Удалено задач на ремонт:', r.deletedCount);
  process.exit(0);
}

deleteRepairTask().catch(e => { console.error(e); process.exit(1); });

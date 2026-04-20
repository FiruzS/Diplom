const mongoose = require('mongoose');
require('dotenv').config();

async function fixPartStatus() {
  await mongoose.connect(process.env.MONGODB_URI);
  const Equipment = require('./models/Equipment');
  
  const eq = await Equipment.findOne({ inventoryNumber: 'EQ-001' });
  if (!eq) { console.log('Оборудование не найдено'); process.exit(1); }
  
  const part = eq.assemblyParts.find(p => p.name === 'Шпиндель');
  if (!part) { console.log('Деталь Шпиндель не найдена'); process.exit(1); }
  
  part.status = 'ОК';
  part.isFaulty = false;
  part.faultySince = null;
  
  await eq.save();
  console.log('✅ Статус Шпинделя изменён на ОК');
  process.exit(0);
}

fixPartStatus().catch(e => { console.error(e); process.exit(1); });

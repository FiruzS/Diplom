const mongoose = require('mongoose');

const maintenanceSchema = new mongoose.Schema({
  equipment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Equipment',
    required: true
  },
  type: {
    type: String,
    enum: ['Техническое обслуживание', 'Ремонт', 'Проверка', 'Калибровка'],
    required: true
  },
  startDate: {
    type: Date,
    required: true,
    default: Date.now
  },
  endDate: {
    type: Date
  },
  status: {
    type: String,
    enum: ['Запланировано', 'В процессе', 'Завершено', 'Отменено'],
    default: 'Запланировано'
  },
  description: {
    type: String,
    trim: true
  },
  cost: {
    type: Number,
    min: 0,
    default: 0
  },
  performedBy: {
    type: String,
    trim: true,
    default: 'Сервисная служба'
  },
  notes: {
    type: String,
    trim: true
  }
}, {
  timestamps: true
});

maintenanceSchema.index({ equipment: 1 });
maintenanceSchema.index({ startDate: -1 });

module.exports = mongoose.model('Maintenance', maintenanceSchema);

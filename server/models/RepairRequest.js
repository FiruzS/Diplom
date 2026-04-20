const mongoose = require('mongoose');

const repairRequestSchema = new mongoose.Schema({
  equipment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Equipment',
    required: true
  },
  type: {
    type: String,
    required: true,
    default: 'Ремонт'
  },
  status: {
    type: String,
    enum: ['Ожидает проверки', 'Назначен', 'На проверке', 'Требует одобрения', 'Ожидает одобрения', 'Одобрено', 'Отклонено', 'Завершено'],
    default: 'Ожидает проверки'
  },
  estimatedCost: {
    type: Number,
    min: 0,
    default: 0
  },
  description: {
    type: String,
    required: true
  },
  requestedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  checkedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  approvedAt: {
    type: Date
  },
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  startedAt: {
    type: Date
  },
  completedAt: {
    type: Date
  },
  actualCost: {
    type: Number,
    min: 0
  },
  notes: {
    type: String
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('RepairRequest', repairRequestSchema);
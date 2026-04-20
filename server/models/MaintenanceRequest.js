const mongoose = require('mongoose');

const maintenanceRequestSchema = new mongoose.Schema({
  equipment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Equipment',
    required: true
  },
  type: {
    type: String,
    enum: ['Техническое обслуживание', 'Ремонт'],
    default: 'Техническое обслуживание'
  },
  status: {
    type: String,
    enum: ['Ожидает одобрения', 'Одобрено', 'Отклонено', 'В процессе', 'Завершено'],
    default: 'Ожидает одобрения'
  },
  estimatedCost: {
    type: Number,
    required: true,
    min: 0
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
  visibleToTechnicianAt: {
    type: Date,
    default: null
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

module.exports = mongoose.model('MaintenanceRequest', maintenanceRequestSchema);

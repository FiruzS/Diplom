const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true
  },
  message: {
    type: String,
    required: true
  },
  type: {
    type: String,
    enum: ['info', 'warning', 'error', 'success'],
    default: 'info'
  },
  priority: {
    type: String,
    enum: ['low', 'normal', 'high', 'critical'],
    default: 'normal'
  },
  recipientRole: {
    type: String,
    enum: ['admin', 'manager', 'technician', 'super_technician', 'viewer'],
    required: true
  },
  equipment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Equipment'
  },
  repairRequest: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'RepairRequest'
  },
  isRead: {
    type: Boolean,
    default: false
  },
  data: {
    type: mongoose.Schema.Types.Mixed // Дополнительные данные уведомления
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Notification', notificationSchema);
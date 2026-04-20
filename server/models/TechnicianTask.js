const mongoose = require('mongoose');

const technicianTaskSchema = new mongoose.Schema({
  // Часть оборудования
  partId: {
    type: String,
    required: true
  },
  
  // Оборудование к которому принадлежит часть
  equipmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Equipment',
    required: true
  },
  
  // Название части
  partName: {
    type: String,
    required: true,
    trim: true
  },
  
  // Название оборудования
  equipmentName: {
    type: String,
    required: true,
    trim: true
  },
  
  // Инвентарный номер
  inventoryNumber: {
    type: String,
    required: true
  },
  
  // Статус задачи
  status: {
    type: String,
    enum: ['pending', 'in_progress', 'completed'],
    default: 'pending'
  },
  
  // Техник назначенный на задачу
  technicianId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  
  // Дата когда требуется ТО
  dueDate: {
    type: Date
  },
  
  // Дата начала ТО
  startedAt: {
    type: Date
  },
  
  // Дата завершения ТО
  completedAt: {
    type: Date
  },
  
  // Стоимость ТО
  maintenanceCost: {
    type: Number,
    default: 0
  },
  
  // Описание
  description: {
    type: String,
    trim: true
  },
  
  // Приоритет задачи
  priority: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium'
  },
  
  // Флаг: задача только для супер-техника
  superTechnicianOnly: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Индексы для быстрого поиска
technicianTaskSchema.index({ equipmentId: 1, status: 1 });
technicianTaskSchema.index({ technicianId: 1, status: 1 });
technicianTaskSchema.index({ dueDate: 1 });

module.exports = mongoose.model('TechnicianTask', technicianTaskSchema);

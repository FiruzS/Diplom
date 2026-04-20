const mongoose = require('mongoose');

const equipmentSchema = new mongoose.Schema({
  inventoryNumber: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    required: true
  },
  manufacturer: {
    type: String,
    trim: true
  },
  model: {
    type: String,
    trim: true
  },
  serialNumber: {
    type: String,
    trim: true
  },
  purchaseDate: {
    type: Date
  },
  purchasePrice: {
    type: Number,
    min: 0
  },
  location: {
    type: String,
    trim: true,
    default: 'Склад'
  },
  department: {
    type: String,
    trim: true,
    default: 'Производство'
  },
  status: {
    type: String,
    enum: ['В работе', 'На ремонте', 'В резерве', 'Списано', 'Техническое обслуживание'],
    default: 'В работе'
  },
  // Флаг блокировки автоматического изменения статуса планировщиком
  statusLockedByAdmin: {
    type: Boolean,
    default: false
  },
  statusLockedAt: {
    type: Date
  },
  condition: {
    type: String,
    enum: ['Отличное', 'Хорошее', 'Удовлетворительное', 'Требует ремонта'],
    default: 'Хорошее'
  },
  description: {
    type: String,
    trim: true
  },
  specifications: {
    type: mongoose.Schema.Types.Mixed
  },
  technicalPassport: {
    technicalCharacteristics: {
      type: mongoose.Schema.Types.Mixed
    },
    maintenanceRegulation: {
      type: String,
      trim: true
    },
    model3dUrl: {
      type: String,
      trim: true
    }
    // photoUrl удалён - не нужен если есть 3D модель
  },
  logs: [
    {
      timestamp: {
        type: Date,
        default: Date.now
      },
      level: {
        type: String,
        enum: ['info', 'warning', 'error'],
        default: 'info'
      },
      source: {
        type: String,
        default: 'equipment'
      },
      eventType: {
        type: String,
        trim: true
      },
      message: {
        type: String,
        trim: true
      },
      statusAfter: {
        type: String,
        trim: true
      },
      payload: {
        type: mongoose.Schema.Types.Mixed
      }
    }
  ],
  lastMaintenanceDate: {
    type: Date
  },
  nextMaintenanceDate: {
    type: Date
  },
  maintenanceInterval: {
    type: Number,
    default: 30 // дней
  },
  faultyParts: [{
    partId: {
      type: String,
      required: true
    },
    partName: {
      type: String,
      required: true
    },
    reportedAt: {
      type: Date,
      default: Date.now
    },
    repairedAt: {
      type: Date
    },
    isActive: {
      type: Boolean,
      default: true
    }
  }],
  // Части оборудования с регламентом ТО
  assemblyParts: [{
    name: {
      type: String,
      required: true,
      trim: true
    },
    description: {
      type: String,
      trim: true
    },
    quantity: {
      type: Number,
      default: 1
    },
    // Статус части (ОК, ТО, Сломана)
    status: {
      type: String,
      enum: ['ОК', 'ТО', 'Сломана'],
      default: 'ОК'
    },
    // Регламент ТО
    maintenanceInterval: {
      type: Number,  // дней
      default: 30
    },
    maintenanceCost: {
      type: Number,  // стоимость одного ТО в рублях
      default: 0,
      min: 0
    },
    lastMaintenanceDate: {
      type: Date
    },
    lastMaintenanceBy: {
      type: mongoose.Schema.Types.ObjectId,  // ссылка на пользователя (техника)
      ref: 'User'
    },
    nextMaintenanceDate: {
      type: Date
    },
    // Статусы для RabbitMQ
    needsMaintenance: {
      type: Boolean,
      default: false  // Требует ТО (флаг от RabbitMQ)
    },
    isFaulty: {
      type: Boolean,
      default: false  // Сломана (флаг от RabbitMQ)
    },
    faultySince: {
      type: Date
    },
    addedAt: {
      type: Date,
      default: Date.now
    }
  }],
  model3DFile: {
    type: String,
    trim: true
  }
}, {
  timestamps: true
});

// Индексы для быстрого поиска (inventoryNumber уже unique)
equipmentSchema.index({ name: 'text', description: 'text' });
equipmentSchema.index({ status: 1 });
equipmentSchema.index({ category: 1 });

// Middleware: автоматически обновляем nextMaintenanceDate при изменении lastMaintenanceDate
equipmentSchema.pre('save', function(next) {
  if (this.isModified('lastMaintenanceDate') && this.lastMaintenanceDate && this.maintenanceInterval) {
    const nextDate = new Date(this.lastMaintenanceDate);
    nextDate.setDate(nextDate.getDate() + this.maintenanceInterval);
    this.nextMaintenanceDate = nextDate;
  }
  next();
});

module.exports = mongoose.model('Equipment', equipmentSchema);

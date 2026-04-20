const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true
  },
  password: {
    type: String,
    required: true
  },
  fullName: {
    type: String,
    required: true,
    trim: true
  },
  role: {
    type: String,
    enum: ['admin', 'manager', 'technician', 'super_technician', 'viewer'],
    default: 'viewer'
  },
  department: {
    type: String,
    trim: true
  },
  phone: {
    type: String,
    trim: true
  },
  isActive: {
    type: Boolean,
    default: true
  },
  lastLogin: {
    type: Date
  }
}, {
  timestamps: true
});

// Хеширование пароля перед сохранением
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Метод для сравнения паролей
userSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Метод для проверки прав доступа
userSchema.methods.hasPermission = function(permission) {
  const permissions = {
    admin: ['create', 'read', 'update', 'delete', 'manage_users', 'manage_maintenance', 'view_reports', 'view_equipment', 'view_maintenance', 'manage_budget'],
    manager: ['read', 'view_equipment', 'view_maintenance', 'view_reports', 'manage_budget'],
    technician: ['read', 'update', 'manage_maintenance', 'view_maintenance'],
    super_technician: ['read', 'update', 'manage_maintenance', 'view_maintenance', 'view_all_tasks', 'manage_all_tasks'],
    viewer: ['read', 'view_equipment']
  };
    
  return permissions[this.role]?.includes(permission) || false;
};

userSchema.index({ role: 1 });
userSchema.index({ isActive: 1 });

// Уникальный индекс для супер-техника - только один активный супер-техник
// Это предотвращает создание более одного супер-техника на уровне БД
userSchema.index(
  { role: 1, isActive: 1 },
  { 
    unique: true,
    partialFilterExpression: { role: 'super_technician', isActive: true }
  }
);

module.exports = mongoose.model('User', userSchema);

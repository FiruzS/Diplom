const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const { startRabbitmqListener } = require('./rabbitmqListener');
const rabbitmqService = require('./services/rabbitmqService');
const maintenanceScheduler = require('./services/maintenanceScheduler');
const { router: userRoutes } = require('./routes/users');
const Equipment = require('./models/Equipment');
require('dotenv').config();

// Проверка JWT_SECRET
console.log('🔑 JWT_SECRET:', process.env.JWT_SECRET ? '✅ Установлен' : '❌ НЕ установлен');
console.log('📝 Значение:', process.env.JWT_SECRET || 'ПУСТО');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Раздача загруженных файлов
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Routes
app.use('/api/equipment', require('./routes/equipment'));
app.use('/api/categories', require('./routes/categories'));
app.use('/api/maintenance', require('./routes/maintenance'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/users', userRoutes);
app.use('/api/budget', require('./routes/budget'));
app.use('/api/maintenance-requests', require('./routes/maintenanceRequests'));
app.use('/api/repair-requests', require('./routes/repairRequests'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/technician-tasks', require('./routes/technicianTasks'));

// Корень API — информация о доступных маршрутах
app.get('/api', (req, res) => {
  res.json({
    name: 'Система учёта промышленного оборудования',
    version: '1.0',
    endpoints: {
      health: 'GET /api/health',
      equipment: 'GET,POST /api/equipment — список и создание',
      equipmentById: 'GET,PUT,DELETE /api/equipment/:id',
      categories: 'GET,POST /api/categories',
      maintenance: 'GET,POST /api/maintenance',
      maintenancePending: 'GET /api/maintenance/pending/overdue',
      reports: 'GET /api/reports/dashboard, /api/reports/value, /api/reports/maintenance',
      users: 'GET,POST /api/users',
      login: 'POST /api/users/login',
    },
  });
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Сервер работает' });
});

// Обработчик ошибок (должен быть после всех маршрутов)
app.use((err, req, res, next) => {
  console.error('Ошибка сервера:', err);
  
  // Если ошибка уже имеет статус, используем его
  const statusCode = err.statusCode || err.status || 500;
  
  // Формируем JSON ответ вместо HTML
  res.status(statusCode).json({
    error: err.message || 'Внутренняя ошибка сервера',
    details: process.env.NODE_ENV === 'development' ? err.stack : undefined
  });
});

// Функция сброса статусов при старте
async function resetEquipmentStatuses() {
  try {
    // Сбрасываем только статусы ТО и На ремонте
    const result = await Equipment.updateMany(
      { status: { $in: ['Техническое обслуживание', 'На ремонте'] } },
      { 
        $set: { status: 'В работе' },
        $push: {
          logs: {
            timestamp: new Date(),
            level: 'info',
            source: 'system',
            eventType: 'status_reset',
            message: 'Статус сброшен на "В работе" при запуске системы',
            statusAfter: 'В работе'
          }
        }
      }
    );
    if (result.modifiedCount > 0) {
      console.log(`🔄 Сброшено ${result.modifiedCount} статусов оборудования на "В работе"`);
    }
    
    // Очищаем все записи обслуживания
    const Maintenance = require('./models/Maintenance');
    const maintenanceResult = await Maintenance.deleteMany({});
    console.log(`🗑️ Удалено ${maintenanceResult.deletedCount} записей обслуживания`);
    
    // Очищаем все запросы на обслуживание
    const MaintenanceRequest = require('./models/MaintenanceRequest');
    const requestResult = await MaintenanceRequest.deleteMany({});
    console.log(`🗑️ Удалено ${requestResult.deletedCount} запросов на обслуживание`);
    
    // НЕ очищаем запросы на ремонт - они нужны для работы!
    // const RepairRequest = require('./models/RepairRequest');
    // const repairResult = await RepairRequest.deleteMany({});
    // console.log(`🗑️ Удалено ${repairResult.deletedCount} запросов на ремонт`);
    
    // Очищаем транзакции расходов (кроме начального баланса)
    const Budget = require('./models/Budget');
    const budgets = await Budget.find();
    for (const budget of budgets) {
      const expenseCount = budget.transactions.filter(t => t.type === 'expense').length;
      budget.transactions = budget.transactions.filter(t => t.type === 'income');
      // Пересчитываем баланс
      budget.totalSpent = 0;
      budget.currentBalance = budget.transactions.reduce((sum, t) => sum + t.amount, 0);
      await budget.save();
      console.log(`💰 Удалено ${expenseCount} расходных транзакций`);
    }
    
  } catch (error) {
    console.error('❌ Ошибка сброса статусов:', error.message);
  }
}

// MongoDB connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/equipment_db')
  .then(async () => {
    console.log('✅ Подключено к MongoDB');
    // НЕ сбрасываем статусы - они должны сохраняться!
    // await resetEquipmentStatuses();
    
    // Инициализируем и запускаем сервис RabbitMQ
    await rabbitmqService.connect();
    startRabbitmqListener();
    maintenanceScheduler.start();
  })
  .catch((err) => {
    console.error('❌ Ошибка подключения к MongoDB:', err.message);
    console.log('💡 Убедитесь, что MongoDB запущен на localhost:27017');
  });

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`🚀 Сервер запущен на порту ${PORT}`);
  console.log(`📡 API доступен по адресу http://localhost:${PORT}/api`);
});

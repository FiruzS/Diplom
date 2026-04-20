const express = require('express');
const router = express.Router();
const Equipment = require('../models/Equipment');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Notification = require('../models/Notification');
const RepairRequest = require('../models/RepairRequest');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

// JWT секрет из .env файла
const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_key_for_diploma_project_2026';

// Настройка загрузки файлов
const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, 'model-' + uniqueSuffix + ext);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB
  fileFilter: (req, file, cb) => {
    const allowedExtensions = ['.glb', '.gltf', '.stl', '.stp', '.step'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedExtensions.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Неподдерживаемый формат файла. Разрешены: .glb, .gltf, .stl, .stp, .step'), false);
    }
  }
});

// Middleware для проверки аутентификации
const authMiddleware = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      return res.status(401).json({ error: 'Требуется авторизация' });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(decoded.userId);
    
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Пользователь не найден или неактивен' });
    }

    req.user = user;
    next();
  } catch (error) {
    res.status(401).json({ error: 'Недействительный токен' });
  }
};

// Middleware для проверки ролей
const roleMiddleware = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Требуется авторизация' });
    }
    
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Недостаточно прав доступа' });
    }
    
    next();
  };
};

// Получить всё оборудование с фильтрацией и пагинацией
router.get('/', async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      status,
      category,
      search,
      location,
      department
    } = req.query;

    const query = {};

    if (status) query.status = status;
    if (category) query.category = category;
    if (location) query.location = { $regex: location, $options: 'i' };
    if (department) query.department = { $regex: department, $options: 'i' };
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { inventoryNumber: { $regex: search, $options: 'i' } },
        { manufacturer: { $regex: search, $options: 'i' } },
        { model: { $regex: search, $options: 'i' } },
        { serialNumber: { $regex: search, $options: 'i' } }
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const equipment = await Equipment.find(query)
      .populate('category', 'name icon')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip(skip);

    const total = await Equipment.countDocuments(query);

    res.json({
      equipment,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Получить оборудование по ID
router.get('/:id', async (req, res) => {
  try {
    const equipment = await Equipment.findById(req.params.id)
      .populate('category', 'name icon description')
      .populate('assemblyParts.lastMaintenanceBy', 'fullName username');

    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }

    res.json(equipment);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Получить список техников (для выбора при проведении ТО)
router.get('/utils/technicians', authMiddleware, async (req, res) => {
  try {
    const technicians = await User.find({ 
      role: 'technician',
      isActive: true 
    }).select('id username fullName email department phone');
    
    res.json(technicians);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Создать новое оборудование
router.post('/', authMiddleware, roleMiddleware('admin', 'manager'), [
  body('inventoryNumber').notEmpty().withMessage('Инвентарный номер обязателен'),
  body('name').notEmpty().withMessage('Название обязательно'),
  body('category').notEmpty().withMessage('Категория обязательна')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const equipment = new Equipment(req.body);
    await equipment.save();
    await equipment.populate('category', 'name icon');

    res.status(201).json(equipment);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ error: 'Оборудование с таким инвентарным номером уже существует' });
    }
    res.status(500).json({ error: error.message });
  }
});

// Обновить оборудование
router.put('/:id', authMiddleware, roleMiddleware('admin', 'manager', 'super_technician'), async (req, res) => {
  try {
    console.log('=== PUT /equipment/:id ===');
    console.log('Пользователь:', req.user.username, 'Роль:', req.user.role);
    console.log('ID оборудования:', req.params.id);
    
    // Используем findById + save() чтобы сработал middleware pre('save')
    const equipment = await Equipment.findById(req.params.id);
    
    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }
    
    // Проверяем, изменился ли статус вручную
    const statusChanged = req.body.status && req.body.status !== equipment.status;
    
    // Обновляем поля
    Object.keys(req.body).forEach(key => {
      equipment[key] = req.body[key];
    });
    
    // Если статус изменён вручную админом - блокируем автоматическое изменение планировщиком
    if (statusChanged) {
      equipment.statusLockedByAdmin = true;
      equipment.statusLockedAt = new Date();
      
      // Если статус "В работе" - обновляем даты ТО
      if (req.body.status === 'В работе') {
        equipment.lastMaintenanceDate = new Date();
        equipment.nextMaintenanceDate = new Date(Date.now() + (equipment.maintenanceInterval || 30) * 60 * 1000); // Интервал в минутах (системные дни)
      }
      
      // Добавляем запись в журнал
      equipment.logs.push({
        timestamp: new Date(),
        level: 'info',
        source: 'admin',
        eventType: 'status_changed_manually',
        message: `Статус изменён вручную администратором на "${req.body.status}". Автоматическое изменение заблокировано.`,
        statusAfter: req.body.status
      });
      
      console.log(`✅ Статус ${equipment.inventoryNumber} изменён вручную на "${req.body.status}". Авто-изменение заблокировано.`);
    }
    
    // Сохраняем - здесь сработает middleware pre('save')
    await equipment.save();
    
    // Пополняем категорию для ответа
    await equipment.populate('category', 'name icon');

    res.json(equipment);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Удалить оборудование (только admin или manager)
router.delete('/:id', authMiddleware, roleMiddleware('admin', 'manager'), async (req, res) => {
  try {
    console.log('=== ПОПЫТКА УДАЛЕНИЯ ОБОРУДОВАНИЯ ===');
    console.log('Пользователь:', req.user.username, 'Роль:', req.user.role);
    console.log('ID оборудования:', req.params.id);
    
    const equipment = await Equipment.findById(req.params.id);

    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }

    // Каскадное удаление всех связанных данных
    const MaintenanceRequest = require('../models/MaintenanceRequest');
    const RepairRequest = require('../models/RepairRequest');
    const Maintenance = require('../models/Maintenance');
    const Notification = require('../models/Notification');
    const Budget = require('../models/Budget');
    
    console.log('🗑️ Начинаем каскадное удаление...');
    
    // 1. Удаляем все запросы на ТО
    const maintenanceRequestsDeleted = await MaintenanceRequest.deleteMany({
      equipment: req.params.id
    });
    console.log(`   ✅ Удалено запросов на ТО: ${maintenanceRequestsDeleted.deletedCount || 0}`);
    
    // 2. Удаляем все запросы на ремонт
    const repairRequestsDeleted = await RepairRequest.deleteMany({
      equipment: req.params.id
    });
    console.log(`   ✅ Удалено запросов на ремонт: ${repairRequestsDeleted.deletedCount || 0}`);
    
    // 3. Удаляем все записи об обслуживании
    const maintenanceRecordsDeleted = await Maintenance.deleteMany({
      equipment: req.params.id
    });
    console.log(`   ✅ Удалено записей об обслуживании: ${maintenanceRecordsDeleted.deletedCount || 0}`);
    
    // 4. Удаляем все уведомления связанные с оборудованием
    const notificationsDeleted = await Notification.deleteMany({
      equipment: req.params.id
    });
    console.log(`   ✅ Удалено уведомлений: ${notificationsDeleted.deletedCount || 0}`);
    
    // 5. Помечаем транзакции как связанные с удаленным оборудованием (не удаляем, а помечаем)
    // Это важно для финансовой отчетности
    if (Budget) {
      // Находим все бюджеты и помечаем транзакции
      const budgets = await Budget.find({});
      for (const budget of budgets) {
        const hasEquipmentTransactions = budget.transactions.some(t => 
          t.equipmentId && t.equipmentId.toString() === req.params.id
        );
        
        if (hasEquipmentTransactions) {
          // Помечаем транзакции
          budget.transactions.forEach(t => {
            if (t.equipmentId && t.equipmentId.toString() === req.params.id) {
              t.equipmentId = null;
              t.equipmentDeleted = true;
            }
          });
          await budget.save();
        }
      }
      console.log('   ✅ Транзакции помечены (оборудование удалено)');
    }
    
    console.log('✅ Все связанные данные удалены');
    
    // 6. Теперь удаляем само оборудование
    console.log('Удаление оборудования:', equipment.inventoryNumber);
    await Equipment.findByIdAndDelete(req.params.id);

    res.json({ 
      message: 'Оборудование и все связанные данные успешно удалены', 
      equipment,
      deletedCounts: {
        maintenanceRequests: maintenanceRequestsDeleted.deletedCount || 0,
        repairRequests: repairRequestsDeleted.deletedCount || 0,
        maintenanceRecords: maintenanceRecordsDeleted.deletedCount || 0,
        notifications: notificationsDeleted.deletedCount || 0
      }
    });
  } catch (error) {
    console.error('Ошибка при удалении оборудования:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// Статистика по статусам
router.get('/stats/status', async (req, res) => {
  try {
    const stats = await Equipment.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      },
      {
        $sort: { count: -1 }
      }
    ]);

    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Маршрут для запроса средств у менеджера (для техника) - ДОЛЖЕН БЫТЬ ПЕРЕД /:id
router.post('/request-funds', authMiddleware, roleMiddleware('technician'), async (req, res) => {
  try {
    console.log('Получен запрос на средства:', req.body);
    const { equipmentId, amount, reason } = req.body;
    
    const equipment = await Equipment.findById(equipmentId);
    
    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }
    
    // Меняем статус оборудования на "На ремонте" если оно еще не в этом статусе
    if (equipment.status !== 'На ремонте') {
      equipment.status = 'На ремонте';
      await equipment.save();
      console.log(`Статус оборудования изменен на "На ремонте": ${equipment.inventoryNumber}`);
    }
    
    // Ищем существующий запрос на ремонт для этого оборудования
    let existingRequest = await RepairRequest.findOne({
      equipment: equipmentId,
      status: { $in: ['Ожидает проверки', 'Назначен', 'На проверке', 'Требует одобрения'] }
    });
    
    if (existingRequest) {
      // Обновляем существующий запрос
      existingRequest.status = 'Ожидает одобрения';
      existingRequest.estimatedCost = parseFloat(amount);
      existingRequest.description = reason || existingRequest.description;
      existingRequest.requestedBy = req.user._id;
      await existingRequest.save();
      
      console.log('Существующий запрос обновлен:', {
        _id: existingRequest._id,
        status: existingRequest.status,
        estimatedCost: existingRequest.estimatedCost
      });
      
      // Создаём уведомление для менеджера
      const notification = new Notification({
        title: 'Запрос средств на ремонт',
        message: `Техник запрашивает ${amount} ₽ для ремонта оборудования ${equipment.name} (${equipment.inventoryNumber}). Причина: ${reason}.`,
        type: 'info',
        priority: 'high',
        recipientRole: 'manager',
        equipment: equipment._id,
        createdBy: req.user._id,
        repairRequest: existingRequest._id,
        data: {
          notificationType: 'funds_request',
          equipmentId: equipment._id,
          equipmentName: equipment.name,
          inventoryNumber: equipment.inventoryNumber,
          requestedAmount: amount,
          reason: reason,
          requestedBy: req.user._id,
          repairRequestId: existingRequest._id
        }
      });
      
      await notification.save();
      
      // НЕ удаляем уведомление для техника - оно должно оставаться в таблице "На проверке"
      // пока техник сам не удалит его или не завершит ремонт
      console.log(`Уведомление для техника о проверке ${equipment.inventoryNumber} остается активным`);
      
      await existingRequest.populate('equipment', 'name inventoryNumber category');
      await existingRequest.populate('requestedBy', 'fullName');
      
      console.log('Запрос средств успешно обновлен:', existingRequest._id);
      res.json({ 
        message: 'Запрос средств успешно отправлен менеджеру', 
        equipment: equipment.name,
        request: existingRequest
      });
    } else {
      // Проверяем нет ли уже активного запроса на одобрение
      const activeRequest = await RepairRequest.findOne({
        equipment: equipmentId,
        status: { $in: ['Ожидает одобрения', 'Одобрено'] }
      });
      
      if (activeRequest) {
        return res.status(400).json({ error: `Уже есть активный запрос на ремонт для этого оборудования. Тип: ${activeRequest.type}, Статус: ${activeRequest.status}, Стоимость: ${activeRequest.estimatedCost} руб.` });
      }
      
      // Создаём новый запрос на ремонт со статусом 'Ожидает одобрения'
      const request = new RepairRequest({
        equipment: equipmentId,
        type: 'Ремонт',
        description: reason || `Требуется ремонт: ${equipment.name}`,
        requestedBy: req.user._id,
        estimatedCost: parseFloat(amount),
        status: 'Ожидает одобрения'
      });
      
      await request.save();
      
      console.log('Запрос сохранен с параметрами:', {
        _id: request._id,
        status: request.status,
        estimatedCost: request.estimatedCost,
        equipment: request.equipment
      });
      
      await request.populate('equipment', 'name inventoryNumber category');
      await request.populate('requestedBy', 'fullName');
      
      // Создаём уведомление для менеджера
      const notification = new Notification({
        title: 'Запрос средств на ремонт',
        message: `Техник запрашивает ${amount} ₽ для ремонта оборудования ${equipment.name} (${equipment.inventoryNumber}). Причина: ${reason}.`,
        type: 'info',
        priority: 'high',
        recipientRole: 'manager',
        equipment: equipment._id,
        createdBy: req.user._id,
        repairRequest: request._id,
        data: {
          notificationType: 'funds_request',
          equipmentId: equipment._id,
          equipmentName: equipment.name,
          inventoryNumber: equipment.inventoryNumber,
          requestedAmount: amount,
          reason: reason,
          requestedBy: req.user._id,
          repairRequestId: request._id
        }
      });
      
      await notification.save();
      
      // НЕ удаляем уведомление для техника - оно должно оставаться в таблице "На проверке"
      // пока техник сам не удалит его или не завершит ремонт
      console.log(`Уведомление для техника о проверке ${equipment.inventoryNumber} остается активным`);
      
      console.log('Запрос средств успешно создан:', request._id);
      res.json({ 
        message: 'Запрос средств успешно отправлен менеджеру', 
        equipment: equipment.name,
        request: request
      });
    }
  } catch (error) {
    console.error('Ошибка при запросе средств:', error);
    res.status(500).json({ error: error.message });
  }
});

// Получить неисправные детали оборудования
router.get('/:id/faulty-parts', async (req, res) => {
  try {
    const equipment = await Equipment.findById(req.params.id);

    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }

    const activeFaults = equipment.faultyParts.filter(fp => fp.isActive);
    res.json(activeFaults);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Отправить сообщение о поломке в RabbitMQ (для админа)
const rabbitmqService = require('../services/rabbitmqService');

router.post('/:id/send-failure-message', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    const equipment = await Equipment.findById(req.params.id);
    
    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }
    
    // Переводим оборудование в статус "На ремонте"
    equipment.status = 'На ремонте';
    await equipment.save();

    // Отправляем сообщение в RabbitMQ
    const result = await rabbitmqService.sendFailureMessage(equipment.inventoryNumber, equipment.name);
    
    // Создаём запрос на ремонт со статусом "Ожидает проверки" (как в rabbitmqListener)
    const RepairRequest = require('../models/RepairRequest');
    const existingRequest = await RepairRequest.findOne({
      equipment: equipment._id,
      status: { $in: ['Ожидает проверки', 'На проверке', 'Требует одобрения', 'Ожидает одобрения', 'Одобрено'] }
    });
    
    if (!existingRequest) {
      const request = new RepairRequest({
        equipment: equipment._id,
        type: 'Ремонт',
        status: 'Ожидает проверки',
        description: `Поломка оборудования ${equipment.name}. Требуется проверка и оценка стоимости ремонта.`,
        requestedBy: req.user._id
      });
      
      await request.save();
      console.log(`Создан запрос на ремонт для ${equipment.inventoryNumber} (через API админа)`);
    } else {
      console.log(`Запрос на ремонт для ${equipment.inventoryNumber} уже существует со статусом ${existingRequest.status}`);
    }
    
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Отправить уведомление супер-технику о проверке оборудования (для админа)
router.post('/:id/notify-technician-inspection', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    console.log('\n=== ОТПРАВКА СУПЕР-ТЕХНИКУ (notify-technician-inspection) ===');
    const equipment = await Equipment.findById(req.params.id);
    
    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }

    console.log('Оборудование:', equipment.name, equipment.inventoryNumber);
    console.log('Текущий статус:', equipment.status);

    // Переводим оборудование в статус "На ремонте" при создании задания на проверку
    if (equipment.status !== 'На ремонте') {
      equipment.status = 'На ремонте';
      await equipment.save();
      console.log('Статус изменён на "На ремонте"');
    }

    // Проверяем, есть ли уже активный запрос на ремонт
    const RepairRequest = require('../models/RepairRequest');
    let existingRepairRequest = await RepairRequest.findOne({
      equipment: equipment._id,
      status: { $in: ['Ожидает проверки', 'На проверке', 'Ожидает одобрения', 'Одобрено'] }
    });

    if (existingRepairRequest) {
      // Обновляем статус существующего запроса на "На проверке"
      existingRepairRequest.status = 'На проверке';
      existingRepairRequest.checkedBy = req.user._id; // Админ отправил
      await existingRepairRequest.save();
      console.log('Существующий запрос обновлён на статус "На проверке"');
    } else {
      // Создаём новый запрос на ремонт со статусом "На проверке"
      existingRepairRequest = new RepairRequest({
        equipment: equipment._id,
        type: 'Ремонт',
        status: 'На проверке',
        description: `Поломка оборудования ${equipment.name}. Требуется проверка и оценка стоимости ремонта.`,
        requestedBy: req.user._id,
        checkedBy: req.user._id
      });
      await existingRepairRequest.save();
      console.log('Создан новый запрос со статусом "На проверке"');
    }

    // Создаём уведомление для СУПЕР-ТЕХНИКА (не для техника!)
    const notification = new Notification({
      title: '🛠️ Задание на ремонт',
      message: `Оборудование ${equipment.name} (${equipment.inventoryNumber}) требует ремонта. Проверьте поломку и запросите средства на ремонт.`,
      type: 'warning',
      priority: 'high',
      recipientRole: 'super_technician',
      equipment: equipment._id,
      data: {
        notificationType: 'repair_task',
        status: 'new',
        equipmentId: equipment._id,
        equipmentName: equipment.name,
        inventoryNumber: equipment.inventoryNumber,
        partName: existingRepairRequest.partName || '',
        repairRequestId: existingRepairRequest._id
      }
    });

    await notification.save();
    console.log('✅ Уведомление для супер-техника создано');

    res.json({ message: 'Уведомление для супер-техника успешно создано', equipment: equipment.name });
  } catch (error) {
    console.error('Ошибка:', error);
    res.status(500).json({ error: error.message });
  }
});

// ==================== ДЕТАЛИ СБОРКИ С РЕГЛАМЕНТОМ ТО ====================

// Добавить деталь сборки с регламентом ТО
router.post('/:id/assembly-parts', authMiddleware, async (req, res) => {
  try {
    const equipment = await Equipment.findById(req.params.id);
    
    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }

    const { 
      name, 
      description, 
      quantity,
      maintenanceInterval,
      maintenanceCost,
      lastMaintenanceDate,
      lastMaintenanceBy,
      nextMaintenanceDate
    } = req.body;

    const missing = [];
    if (!name) missing.push('Название части');
    if (!description) missing.push('Описание');
    if (quantity === undefined || quantity === null || quantity === '') missing.push('Количество');
    if (maintenanceInterval === undefined || maintenanceInterval === null || maintenanceInterval === '') missing.push('Периодичность ТО (дней)');
    if (!lastMaintenanceDate) missing.push('Дата последнего ТО');
    if (!lastMaintenanceBy) missing.push('Кто проводил ТО');

    if (missing.length > 0) {
      return res.status(400).json({ error: `Заполните поля: ${missing.join(', ')}` });
    }

    if (maintenanceCost !== undefined && (typeof maintenanceCost !== 'number' || maintenanceCost < 0)) {
      return res.status(400).json({ error: 'Стоимость ТО должна быть неотрицательным числом' });
    }

    // Вычисляем следующую дату если не указана
    let calculatedNextDate = nextMaintenanceDate;
    if (!calculatedNextDate && lastMaintenanceDate && maintenanceInterval) {
      calculatedNextDate = new Date(lastMaintenanceDate);
      calculatedNextDate.setDate(calculatedNextDate.getDate() + maintenanceInterval);
    } else if (!calculatedNextDate && maintenanceInterval) {
      calculatedNextDate = new Date();
      calculatedNextDate.setDate(calculatedNextDate.getDate() + maintenanceInterval);
    }

    // Добавляем деталь в массив assemblyParts
    equipment.assemblyParts.push({
      name,
      description: description || '',
      quantity: quantity || 1,
      maintenanceInterval: maintenanceInterval || 30,
      maintenanceCost: maintenanceCost !== undefined ? maintenanceCost : 0,
      lastMaintenanceDate: lastMaintenanceDate ? new Date(lastMaintenanceDate) : null,
      lastMaintenanceBy: lastMaintenanceBy || null,
      nextMaintenanceDate: calculatedNextDate,
      needsMaintenance: false,
      isFaulty: false
    });

    await equipment.save();
    
    res.json({ message: 'Деталь добавлена', assemblyParts: equipment.assemblyParts });
  } catch (error) {
    if (error?.name === 'ValidationError') {
      const hasLastMaintenanceBy = Boolean(error.errors?.['assemblyParts.lastMaintenanceBy'] || error.errors?.lastMaintenanceBy);
      if (hasLastMaintenanceBy) {
        return res.status(400).json({
          error: 'Проверьте поле "Кто проводил ТО": выберите техника из списка или оставьте поле пустым.'
        });
      }
      return res.status(400).json({ error: 'Проверьте заполнение полей детали и попробуйте снова.' });
    }
    res.status(500).json({ error: error.message });
  }
});

// Обновить деталь сборки с регламентом ТО
router.put('/:id/assembly-parts/:partId', authMiddleware, async (req, res) => {
  try {
    const equipment = await Equipment.findById(req.params.id);
    
    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }

    const part = equipment.assemblyParts.id(req.params.partId);
    
    if (!part) {
      return res.status(404).json({ error: 'Деталь не найдена' });
    }

    const { 
      name, 
      description, 
      quantity,
      status,
      maintenanceInterval,
      maintenanceCost,
      lastMaintenanceDate,
      lastMaintenanceBy,
      nextMaintenanceDate,
      needsMaintenance,
      isFaulty,
      faultySince
    } = req.body;

    if (name) part.name = name;
    if (description !== undefined) part.description = description;
    if (quantity !== undefined) part.quantity = quantity;
    // Обновляем статус детали (ОК, ТО, Сломана)
    if (status !== undefined) {
      part.status = status;
      // Если статус меняется на ОК - сбрасываем флаг поломки
      if (status === 'ОК') {
        part.isFaulty = false;
        part.faultySince = null;
      }
    }
    if (maintenanceInterval !== undefined) part.maintenanceInterval = maintenanceInterval;
    if (maintenanceCost !== undefined) part.maintenanceCost = maintenanceCost;
    
    // Обновление даты последнего ТО и пересчёт следующей
    if (lastMaintenanceDate !== undefined) {
      part.lastMaintenanceDate = lastMaintenanceDate ? new Date(lastMaintenanceDate) : null;
      part.lastMaintenanceBy = lastMaintenanceBy || null;
      
      // Пересчитываем следующую дату
      if (part.lastMaintenanceDate && part.maintenanceInterval) {
        const nextDate = new Date(part.lastMaintenanceDate);
        nextDate.setDate(nextDate.getDate() + part.maintenanceInterval);
        part.nextMaintenanceDate = nextDate;
      }
    }
    
    if (nextMaintenanceDate !== undefined) {
      part.nextMaintenanceDate = nextMaintenanceDate ? new Date(nextMaintenanceDate) : null;
    }
    
    // Флаги от RabbitMQ
    if (needsMaintenance !== undefined) part.needsMaintenance = needsMaintenance;
    if (isFaulty !== undefined) {
      part.isFaulty = isFaulty;
      if (isFaulty && !faultySince) {
        part.faultySince = new Date();
      }
    }
    if (faultySince !== undefined) part.faultySince = faultySince;

    await equipment.save();
    
    res.json({ message: 'Деталь обновлена', assemblyParts: equipment.assemblyParts });
  } catch (error) {
    if (error?.name === 'ValidationError') {
      const hasLastMaintenanceBy = Boolean(error.errors?.['assemblyParts.lastMaintenanceBy'] || error.errors?.lastMaintenanceBy);
      if (hasLastMaintenanceBy) {
        return res.status(400).json({
          error: 'Проверьте поле "Кто проводил ТО": выберите техника из списка или оставьте поле пустым.'
        });
      }
      return res.status(400).json({ error: 'Проверьте заполнение полей детали и попробуйте снова.' });
    }
    res.status(500).json({ error: error.message });
  }
});

// Удалить деталь сборки
router.delete('/:id/assembly-parts/:partId', authMiddleware, async (req, res) => {
  try {
    const equipment = await Equipment.findById(req.params.id);
    
    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }

    // Находим индекс детали по ID
    const partIndex = equipment.assemblyParts.findIndex(
      part => part._id.toString() === req.params.partId
    );
    
    if (partIndex === -1) {
      return res.status(404).json({ error: 'Деталь не найдена' });
    }
    
    // Удаляем деталь из массива
    equipment.assemblyParts.splice(partIndex, 1);
    
    await equipment.save();
    
    res.json({ message: 'Деталь удалена', assemblyParts: equipment.assemblyParts });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Загрузка 3D модели
router.post('/:id/upload-model', authMiddleware, upload.single('model'), async (req, res) => {
  try {
    const equipment = await Equipment.findById(req.params.id);
    
    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'Файл не загружен' });
    }

    // Сохраняем путь к файлу в базе данных
    const modelPath = `uploads/${req.file.filename}`;
    equipment.model3DFile = modelPath;
    await equipment.save();

    res.json({
      message: 'Файл успешно загружен',
      filename: req.file.filename,
      path: modelPath,
      size: req.file.size
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==================== RABBITMQ ИНТЕГРАЦИЯ ====================

// Получить статус о поломке от RabbitMQ
router.post('/:id/assembly-parts/:partId/fault', authMiddleware, async (req, res) => {
  try {
    const equipment = await Equipment.findById(req.params.id);
    
    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }

    const part = equipment.assemblyParts.id(req.params.partId);
    
    if (!part) {
      return res.status(404).json({ error: 'Деталь не найдена' });
    }

    // Устанавливаем флаг поломки
    part.isFaulty = true;
    part.faultySince = new Date();
    
    await equipment.save();
    
    res.json({ 
      message: 'Статус поломки установлен', 
      assemblyParts: equipment.assemblyParts 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Сбросить статус поломки после ремонта
router.delete('/:id/assembly-parts/:partId/fault', authMiddleware, async (req, res) => {
  try {
    const equipment = await Equipment.findById(req.params.id);
    
    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }

    const part = equipment.assemblyParts.id(req.params.partId);
    
    if (!part) {
      return res.status(404).json({ error: 'Деталь не найдена' });
    }

    // Сбрасываем флаг поломки
    part.isFaulty = false;
    part.faultySince = null;
    
    await equipment.save();
    
    res.json({ 
      message: 'Статус поломки сброшен', 
      assemblyParts: equipment.assemblyParts 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Получить статус о необходимости ТО от RabbitMQ
router.post('/:id/assembly-parts/:partId/maintenance-needed', authMiddleware, async (req, res) => {
  try {
    const equipment = await Equipment.findById(req.params.id);
    
    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }

    const part = equipment.assemblyParts.id(req.params.partId);
    
    if (!part) {
      return res.status(404).json({ error: 'Деталь не найдена' });
    }

    // Устанавливаем флаг необходимости ТО
    part.needsMaintenance = true;
    
    await equipment.save();
    
    res.json({ 
      message: 'Статус необходимости ТО установлен', 
      assemblyParts: equipment.assemblyParts 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Завершить ТО - обновить даты
router.post('/:id/assembly-parts/:partId/maintenance-complete', authMiddleware, async (req, res) => {
  try {
    const equipment = await Equipment.findById(req.params.id);
    
    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }

    const part = equipment.assemblyParts.id(req.params.partId);
    
    if (!part) {
      return res.status(404).json({ error: 'Деталь не найдена' });
    }

    const { lastMaintenanceBy } = req.body;
    
    // Обновляем дату последнего ТО
    part.lastMaintenanceDate = new Date();
    part.lastMaintenanceBy = lastMaintenanceBy || '';
    part.needsMaintenance = false;
    
    // Пересчитываем следующую дату
    const nextDate = new Date(part.lastMaintenanceDate);
    nextDate.setDate(nextDate.getDate() + part.maintenanceInterval);
    part.nextMaintenanceDate = nextDate;
    
    await equipment.save();
    
    res.json({ 
      message: 'ТО завершено', 
      assemblyParts: equipment.assemblyParts 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Начать ТО части техником (статус меняется на 'ТО')
router.post('/:id/assembly-parts/:partId/maintenance-start', authMiddleware, roleMiddleware('technician', 'super_technician', 'admin'), async (req, res) => {
  try {
    const equipment = await Equipment.findById(req.params.id);
    
    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }

    const part = equipment.assemblyParts.id(req.params.partId);
    
    if (!part) {
      return res.status(404).json({ error: 'Деталь не найдена' });
    }

    // ТО может начать только техник, супер-техник или админ
    if (req.user.role !== 'technician' && req.user.role !== 'super_technician' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Только техник, супер-техник или админ может начинать ТО' });
    }

    // Меняем статус части на 'ТО'
    part.status = 'ТО';
    part.needsMaintenance = false; // Сбрасываем флаг необходимости ТО
    
    // Создаём задачу для супер-техника
    try {
      const TechnicianTask = require('../models/TechnicianTask');
      const existingTask = await TechnicianTask.findOne({
        equipmentId: equipment._id,
        partId: part._id.toString(),
        status: { $in: ['pending', 'in_progress'] }
      });
      
      if (!existingTask) {
        await TechnicianTask.create({
          equipmentId: equipment._id,
          partId: part._id.toString(),
          partName: part.name,
          equipmentName: equipment.name,
          inventoryNumber: equipment.inventoryNumber,
          description: `ТО части ${part.name} оборудования ${equipment.name}`,
          dueDate: new Date(),
          maintenanceCost: part.maintenanceCost || 0
        });
        console.log(`📋 Создана задача для супер-техника: ТО части ${part.name}`);
      } else {
        console.log(`ℹ️ Задача уже существует: ТО части ${part.name}`);
      }
    } catch (taskError) {
      console.error('Ошибка создания задачи:', taskError.message);
    }
    
    // Добавляем запись в лог
    equipment.logs.push({
      timestamp: new Date(),
      level: 'info',
      source: 'maintenance',
      eventType: 'PART_MAINTENANCE_STARTED',
      message: `${req.user.role === 'super_technician' ? 'Супер-техник' : req.user.role === 'admin' ? 'Админ' : 'Техник'} ${req.user.fullName} начал ТО части ${part.name}`,
      statusAfter: part.status
    });
    
    await equipment.save();
    
    res.json({ 
      message: 'ТО начато', 
      assemblyParts: equipment.assemblyParts 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Завершить ТО части техником (статус меняется обратно на 'ОК')
router.post('/:id/assembly-parts/:partId/maintenance-finish', authMiddleware, roleMiddleware('technician', 'super_technician', 'admin'), async (req, res) => {
  try {
    const equipment = await Equipment.findById(req.params.id);
    
    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }

    const part = equipment.assemblyParts.id(req.params.partId);
    
    if (!part) {
      return res.status(404).json({ error: 'Деталь не найдена' });
    }

    // ТО может завершить только техник, супер-техник или админ
    if (req.user.role !== 'technician' && req.user.role !== 'super_technician' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Только техник или супер-техник может завершать ТО' });
    }

    const { technicianId, maintenanceCost } = req.body;
    
    // Меняем статус части на 'ОК'
    part.status = 'ОК';
    
    // Обновляем дату последнего ТО и техника
    part.lastMaintenanceDate = new Date();
    // Если передан technicianId используем его, иначе используем текущего пользователя
    part.lastMaintenanceBy = technicianId || req.user._id;
    
    // Пересчитываем следующую дату ТО
    const nextDate = new Date(part.lastMaintenanceDate);
    nextDate.setDate(nextDate.getDate() + part.maintenanceInterval);
    part.nextMaintenanceDate = nextDate;
    
    // Добавляем запись в лог
    equipment.logs.push({
      timestamp: new Date(),
      level: 'info',
      source: 'maintenance',
      eventType: 'PART_MAINTENANCE_COMPLETED',
      message: `Техник ${req.user.fullName} завершил ТО части ${part.name}${maintenanceCost ? `. Стоимость: ${maintenanceCost} ₽` : ''}`,
      statusAfter: part.status
    });
    
    // Удаляем задачу на ТО для этой части
    const TechnicianTask = require('../models/TechnicianTask');
    await TechnicianTask.deleteOne({
      equipmentId: equipment._id,
      partId: part._id.toString()
    });
    console.log(`✅ Задача на ТО для части "${part.name}" удалена`);
    
    // Если указана стоимость ТО, списываем с бюджета
    if (maintenanceCost && maintenanceCost > 0) {
      const Budget = require('../models/Budget');
      
      // Находим основной бюджет
      let budget = await Budget.findOne({ year: new Date().getFullYear() });
      
      // Если бюджет не найден, создаём новый
      if (!budget) {
        budget = new Budget({
          name: 'Основной бюджет',
          year: new Date().getFullYear(),
          department: 'Общий',
          totalAllocated: 0,
          totalSpent: 0,
          currentBalance: 0
        });
      }
      
      // Добавляем транзакцию расхода
      const transaction = {
        type: 'expense',
        amount: parseFloat(maintenanceCost),
        description: `ТО части "${part.name}" оборудования "${equipment.name}" (${equipment.inventoryNumber})`,
        category: 'maintenance',
        equipmentId: equipment._id,
        createdBy: req.user._id
      };
      
      await budget.addTransaction(transaction);
      await budget.save();
      
      console.log(`💰 Списано с бюджета: ${maintenanceCost} ₽ на ТО части ${part.name}`);
    }
    
    await equipment.save();
    
    // Возвращаем обновленные данные с populated информацией о технике
    const updatedEquipment = await Equipment.findById(req.params.id)
      .populate('assemblyParts.lastMaintenanceBy', 'fullName username');
    
    res.json({ 
      message: 'ТО завершено', 
      assemblyParts: updatedEquipment.assemblyParts,
      maintenanceCost: maintenanceCost ? `${maintenanceCost} ₽ списано с бюджета` : 'Бесплатно'
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

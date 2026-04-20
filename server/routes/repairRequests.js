const express = require('express');
const router = express.Router();
const RepairRequest = require('../models/RepairRequest');
const Equipment = require('../models/Equipment');
const Budget = require('../models/Budget');
const Transaction = require('../models/Transaction');
const { authMiddleware, roleMiddleware } = require('./users');

// Получить все запросы на ремонт
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { status, equipment } = req.query;
    const query = {};
    
    if (status) query.status = status;
    if (equipment) query.equipment = equipment;
    
    const requests = await RepairRequest.find(query)
      .populate('equipment', 'name inventoryNumber category')
      .populate('requestedBy', 'fullName')
      .populate('checkedBy', 'fullName')
      .populate('approvedBy', 'fullName')
      .populate('assignedTo', 'fullName')
      .sort({ createdAt: -1 });
    
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Получить запросы на ремонт для админа (ожидающие проверки и назначенные)
router.get('/for-admin', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    const requests = await RepairRequest.find({ 
      $or: [
        { status: 'Ожидает проверки' },
        { assignedTo: req.user._id, status: 'Назначен' }
      ]
    })
      .populate('equipment', 'name inventoryNumber category')
      .populate('requestedBy', 'fullName')
      .populate('assignedTo', 'fullName')
      .sort({ createdAt: -1 });
    
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Получить запросы на ремонт для менеджера (ожидающие одобрения)
router.get('/for-manager', authMiddleware, roleMiddleware('manager'), async (req, res) => {
  try {
    console.log('=== ЗАПРОС ОТ МЕНЕДЖЕРА ===');
    console.log('Пользователь:', req.user.username, 'Роль:', req.user.role);
    console.log('Запрос от менеджера для получения заявок на одобрение');
    
    // Сначала проверим вообще все запросы в базе
    const allRequests = await RepairRequest.find({});
    console.log('ВСЕГО запросов в базе:', allRequests.length);
    allRequests.forEach(r => {
      console.log(`  - ID: ${r._id}, Статус: "${r.status}", Оборудование: ${r.equipment}`);
    });
    
    // Теперь ищем только с нужным статусом
    const requests = await RepairRequest.find({ 
      status: 'Ожидает одобрения'
    })
      .populate('equipment', 'name inventoryNumber category')
      .populate('requestedBy', 'fullName')
      .populate('approvedBy', 'fullName')
      .sort({ createdAt: -1 });
    
    console.log('Найдено заявок для одобрения:', requests.length);
    requests.forEach(request => {
      console.log(`Заявка ID: ${request._id}, Оборудование: ${request.equipment?.name}, Стоимость: ${request.estimatedCost}, Статус: "${request.status}"`);
    });
    
    res.json(requests);
  } catch (error) {
    console.error('Ошибка при получении заявок для менеджера:', error);
    res.status(500).json({ error: error.message });
  }
});

// Получить запросы на ремонт для техника (ожидающие проверки, назначенные, на проверке или одобренные)
router.get('/for-technician', authMiddleware, roleMiddleware('technician'), async (req, res) => {
  try {
    // ТЕХНИК БОЛЬШЕ НЕ УЧАСТВУЕТ В РЕМОНТЕ!
    // Возвращаем пустой массив
    console.log(`Техник ${req.user.username} запросил ремонты - возвращаем пустой список (ремонт только для супер-техника)`);
    res.json([]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Получить запросы на ремонт для супер-техника (от админа)
router.get('/for-super-technician', authMiddleware, roleMiddleware('super_technician'), async (req, res) => {
  try {
    console.log('=== ЗАПРОС ОТ СУПЕР-ТЕХНИКА ===');
    console.log('Пользователь:', req.user.username, 'Роль:', req.user.role);
    
    // Супер-техник видит запросы которые ждут проверки и одобренные (для завершения ремонта)
    // Фильтруем только запросы с существующим оборудованием (equipment != null)
    const requests = await RepairRequest.find({ 
      status: { $in: ['Ожидает проверки', 'На проверке', 'Одобрено'] },
      equipment: { $ne: null } // Исключаем записи где оборудование удалено
    })
      .populate('equipment', 'name inventoryNumber category')
      .populate('requestedBy', 'fullName')
      .sort({ createdAt: -1 });
    
    // Дополнительно фильтруем на случай если populate вернул null
    const validRequests = requests.filter(r => r.equipment !== null);
    
    console.log('Найдено запросов на проверку:', validRequests.length);
    validRequests.forEach(request => {
      console.log(`Запрос ID: ${request._id}, Оборудование: ${request.equipment?.name}, Часть: ${request.partName || 'всё'}, Статус: ${request.status}`);
    });
    
    res.json(validRequests);
  } catch (error) {
    console.error('Ошибка при получении запросов для супер-техника:', error);
    res.status(500).json({ error: error.message });
  }
});

// Создать запрос на ремонт (вручную админом или менеджером)
router.post('/', authMiddleware, roleMiddleware(['admin', 'manager']), async (req, res) => {
  try {
    const { equipmentId, description, requestedBy, estimatedCost } = req.body;
    
    // Проверяем оборудование
    const equipment = await Equipment.findById(equipmentId);
    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }
    
    // Проверяем нет ли уже активного запроса
    const existingRequest = await RepairRequest.findOne({
      equipment: equipmentId,
      status: { $in: ['Ожидает проверки', 'На проверке', 'Требует одобрения', 'Ожидает одобрения', 'Одобрено'] }
    });
    
    if (existingRequest) {
      return res.status(400).json({ error: 'Уже есть активный запрос на ремонт для этого оборудования' });
    }
    
    const request = new RepairRequest({
      equipment: equipmentId,
      type: 'Ремонт',
      description: description || `Требуется ремонт: ${equipment.name}`,
      requestedBy: requestedBy || null
    });
    
    // Если передана оценка стоимости, сразу устанавливаем статус 'Ожидает одобрения'
    if (estimatedCost !== undefined && estimatedCost !== null) {
      request.estimatedCost = parseFloat(estimatedCost);
      request.status = 'Ожидает одобрения';
    }
    
    await request.save();
    
    await request.populate('equipment', 'name inventoryNumber category');
    await request.populate('requestedBy', 'fullName');
    
    res.status(201).json(request);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Создать запрос на ремонт с оценкой стоимости (для техника)
router.post('/with-estimate', authMiddleware, roleMiddleware('technician'), async (req, res) => {
  try {
    const { equipmentId, description, estimatedCost } = req.body;
    
    // Проверяем оборудование
    const equipment = await Equipment.findById(equipmentId);
    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }
    
    // Проверяем нет ли уже активного запроса на одобрение для этого оборудования
    // Разрешаем создание нового запроса, если предыдущий запрос уже обработан (отклонен или завершен)
    const existingRequest = await RepairRequest.findOne({
      equipment: equipmentId,
      status: { $in: ['Ожидает одобрения', 'Одобрено'] }
    });
    
    if (existingRequest) {
      console.log(`Попытка создать новый запрос с оценкой стоимости для оборудования ${equipmentId}, но уже существует запрос с ID ${existingRequest._id}, тип: ${existingRequest.type}, статус: ${existingRequest.status}, стоимость: ${existingRequest.estimatedCost}`);
      return res.status(400).json({ error: `Уже есть активный запрос на ремонт для этого оборудования. Тип: ${existingRequest.type}, Статус: ${existingRequest.status}, Стоимость: ${existingRequest.estimatedCost} руб.` });
    }
    
    const request = new RepairRequest({
      equipment: equipmentId,
      type: 'Ремонт',
      description: description || `Требуется ремонт: ${equipment.name}`,
      requestedBy: req.user._id,
      estimatedCost: parseFloat(estimatedCost),
      status: 'Ожидает одобрения'  // сразу ставим статус ожидает одобрения
    });
    
    await request.save();
    
    await request.populate('equipment', 'name inventoryNumber category');
    await request.populate('requestedBy', 'fullName');
    
    res.status(201).json(request);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Создать запрос на ремонт из RabbitMQ (внутренний маршрут без проверки ролей)
// НОВАЯ ЛОГИКА: RabbitMQ → Админ → Статус "На ремонте" → Супер-технику
router.post('/internal/create', async (req, res) => {
  try {
    const { inventoryNumber, partName } = req.body;
    
    // Ищем оборудование по инвентарному номеру
    const equipment = await Equipment.findOne({ inventoryNumber: inventoryNumber });
    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }
    
    // Проверяем нет ли уже активного запроса
    const existingRequest = await RepairRequest.findOne({
      equipment: equipment._id,
      status: { $in: ['Ожидает проверки', 'На проверке', 'Требует одобрения', 'Ожидает одобрения', 'Одобрено'] }
    });
    
    if (existingRequest) {
      return res.status(400).json({ error: 'Уже есть активный запрос на ремонт для этого оборудования' });
    }
    
    // МЕНЯЕМ СТАТУС ОБОРУДОВАНИЯ НА "НА РЕМОНТЕ"
    equipment.status = 'На ремонте';
    
    // Если есть partName - ищем часть и помечаем как сломанную
    let faultyPartId = null;
    if (partName) {
      const part = equipment.assemblyParts.find(p => p.name === partName);
      if (part) {
        part.status = 'Сломана';
        part.isFaulty = true;
        part.faultySince = new Date();
        faultyPartId = part._id.toString();
        console.log(`✅ Часть ${partName} помечена как "Сломана"`);
      }
      
      // Добавляем запись в лог
      equipment.logs.push({
        timestamp: new Date(),
        level: 'error',
        source: 'rabbitmq',
        eventType: 'part_failure',
        message: `Получен запрос на поломку части: ${partName}`,
        statusAfter: 'На ремонте',
        payload: { partName, faultyPartId }
      });
    } else {
      // Поломка всего оборудования
      equipment.logs.push({
        timestamp: new Date(),
        level: 'error',
        source: 'rabbitmq',
        eventType: 'equipment_failure',
        message: `Получен запрос на ремонт всего оборудования`,
        statusAfter: 'На ремонте'
      });
    }
    
    await equipment.save();
    
    // Создаем запрос на ремонт
    const request = new RepairRequest({
      equipment: equipment._id,
      type: 'Ремонт',
      partId: faultyPartId,  // ID сломанной части (если есть)
      partName: partName || 'Всё оборудование',
      description: partName 
        ? `Требуется ремонт части ${partName}: ${equipment.name}` 
        : `Требуется ремонт: ${equipment.name}`,
      requestedBy: null,  // Системный запрос от RabbitMQ
      status: 'Ожидает проверки'  // Ждет когда админ отправит супер-техникому
    });
    
    await request.save();
    
    await request.populate('equipment', 'name inventoryNumber category');
    await request.populate('requestedBy', 'fullName');
    
    console.log(`🚨 СОЗДАН ЗАПРОС НА РЕМОНТ: ${equipment.name}, часть: ${partName || 'всё оборудование'}`);
    
    res.status(201).json(request);
  } catch (error) {
    console.error('Ошибка создания запроса на ремонт:', error);
    res.status(500).json({ error: error.message });
  }
});

// Админ отправляет запрос супер-техникому на проверку
router.post('/:id/assign-to-super', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    const request = await RepairRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ error: 'Запрос не найден' });
    }
    
    if (request.status !== 'Ожидает проверки') {
      return res.status(400).json({ error: 'Запрос не ожидает проверки' });
    }
    
    // Меняем статус - теперь супер-техник должен проверить
    request.status = 'На проверке';
    request.checkedBy = req.user._id;  // Админ отправил
    
    await request.save();
    
    await request.populate('equipment', 'name inventoryNumber category location');
    await request.populate('checkedBy', 'fullName');
    
    console.log(`Админ ${req.user.username} отправил запрос ${request._id} супер-техникому на проверку`);
    
    res.json(request);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Техник берет запрос на проверку - УДАЛЕНО (теперь только супер-техник)
// Супер-техник начинает проверку
router.post('/:id/start-check', authMiddleware, roleMiddleware('super_technician'), async (req, res) => {
  try {
    const request = await RepairRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ error: 'Запрос не найден' });
    }
    
    // Разрешаем начать проверку если статус "Ожидает проверки" или "На проверке"
    if (request.status !== 'Ожидает проверки' && request.status !== 'На проверке') {
      return res.status(400).json({ error: 'Запрос не ожидает проверки или уже на проверке' });
    }
    
    // Супер-техник начинает проверку
    request.status = 'На проверке';
    request.checkedBy = req.user._id;
    
    await request.save();
    
    await request.populate('equipment', 'name inventoryNumber category location');
    await request.populate('checkedBy', 'fullName');
    
    console.log(`Супер-техник ${req.user.username} начал проверку запроса ${request._id}`);
    
    res.json(request);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Техник сообщает менеджеру о стоимости ремонта - УДАЛЕНО (теперь супер-техник)
// Супер-техник запрашивает средства у менеджера
router.post('/:id/request-funds', authMiddleware, roleMiddleware('super_technician'), async (req, res) => {
  try {
    const { estimatedCost, description } = req.body;
    const request = await RepairRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ error: 'Запрос не найден' });
    }
    
    // Проверяем что запрос на проверке (админ уже отправил супер-техникому)
    if (request.status !== 'На проверке') {
      return res.status(400).json({ 
        error: 'Запрос средств возможен только после проверки. Сначала админ должен отправить запрос на проверку.' 
      });
    }
    
    // Проверяем что супер-техник начал проверку
    if (!request.checkedBy || request.checkedBy.toString() !== req.user._id.toString()) {
      return res.status(400).json({ 
        error: 'Сначала начните проверку запроса!' 
      });
    }
    
    // Супер-техник оценил стоимость и отправляет на одобрение менеджеру
    request.status = 'Ожидает одобрения';
    request.estimatedCost = parseFloat(estimatedCost) || 0;
    if (description) request.description = description;
    
    await request.save();
    
    await request.populate('equipment', 'name inventoryNumber category location');
    
    console.log(`Супер-техник ${req.user.username} запросил ${estimatedCost}₽ на ремонт ${request.equipment?.name}`);
    
    res.json(request);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Менеджер одобряет запрос (списание денег)
router.post('/:id/approve', authMiddleware, roleMiddleware('manager'), async (req, res) => {
  try {
    const { notes } = req.body;
    const request = await RepairRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ error: 'Запрос не найден' });
    }
    
    if (request.status !== 'Ожидает одобрения') {
      return res.status(400).json({ error: 'Запрос не ожидает одобрения' });
    }
    
    // Проверяем бюджет
    const budget = await Budget.findOne();
    if (!budget || budget.currentBalance < request.estimatedCost) {
      return res.status(400).json({ error: 'Недостаточно средств в бюджете' });
    }
    
    // Списываем деньги
    budget.currentBalance -= request.estimatedCost;
    await budget.save();
    
    // Добавляем транзакцию через бюджет
    await budget.addTransaction({
      type: 'expense',
      amount: request.estimatedCost,
      description: `Ремонт: ${request.description}`,
      category: 'repair',
      equipmentId: request.equipment,
      createdBy: req.user._id
    });
    
    request.status = 'Одобрено';
    request.approvedBy = req.user._id;
    request.approvedAt = new Date();
    request.notes = notes || '';
    
    await request.save();
    
    await request.populate('equipment', 'name inventoryNumber category location');
    
    console.log(`✅ Менеджер одобрил ремонт ${request.equipment?.name} на сумму ${request.estimatedCost}₽`);
    
    res.json({
      request,
      remainingBalance: budget.currentBalance
    });
  } catch (error) {
    console.error('Ошибка одобрения ремонта:', error);
    res.status(500).json({ error: error.message });
  }
});

// Менеджер отклоняет запрос (смена статуса оборудования на "Списано")
router.post('/:id/reject', authMiddleware, roleMiddleware('manager'), async (req, res) => {
  try {
    const { reason } = req.body;
    const request = await RepairRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ error: 'Запрос не найден' });
    }
    
    if (request.status !== 'Ожидает одобрения') {
      return res.status(400).json({ error: 'Запрос не ожидает одобрения' });
    }
    
    request.status = 'Отклонено';
    request.approvedBy = req.user._id;
    request.approvedAt = new Date();
    request.notes = reason || '';
    
    await request.save();
    
    // Меняем статус оборудования на "Списано"
    const equipment = await Equipment.findById(request.equipment);
    if (equipment) {
      equipment.status = 'Списано';
      await equipment.save();
    }
    
    await request.populate('equipment', 'name inventoryNumber category location');
    
    res.json(request);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Техник начинает ремонт - УДАЛЕНО (теперь супер-техник завершает)
// Супер-техник завершает ремонт после одобрения менеджером
router.post('/:id/complete', authMiddleware, roleMiddleware('super_technician'), async (req, res) => {
  try {
    const request = await RepairRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ error: 'Запрос не найден' });
    }
    
    if (request.status !== 'Одобрено') {
      return res.status(400).json({ error: 'Запрос не одобрен' });
    }
    
    // Завершаем ремонт
    request.status = 'Завершено';
    request.startedAt = request.startedAt || new Date();
    request.completedAt = new Date();
    
    await request.save();
    
    // Меняем статус оборудования на "В работе" и восстанавливаем сломанные части
    const equipment = await Equipment.findById(request.equipment);
    if (equipment) {
      equipment.status = 'В работе';
      
      // Если была сломана часть - восстанавливаем её
      if (request.partId) {
        const part = equipment.assemblyParts.find(p => p._id.toString() === request.partId);
        if (part) {
          part.status = 'ОК';
          part.isFaulty = false;
          console.log(`✅ Часть ${part.name} восстановлена и теперь "ОК"`);
        }
      }
      
      // Обновляем faultyParts
      if (Array.isArray(equipment.faultyParts)) {
        equipment.faultyParts = equipment.faultyParts.map(fp => ({
          ...fp.toObject?.() || fp,
          isActive: false,
          repairedAt: new Date()
        }));
      }
      
      equipment.logs.push({
        timestamp: new Date(),
        level: 'info',
        source: 'repair_completed',
        eventType: 'repair_finished',
        message: `Ремонт завершен супер-техником. Стоимость: ${request.estimatedCost}₽`,
        statusAfter: 'В работе'
      });
      
      await equipment.save();
      console.log(`✅ Оборудование ${equipment.name} переведено в "В работе"`);
    }
    
    await request.populate('equipment', 'name inventoryNumber category location');
    
    console.log(`✅ Супер-техник завершил ремонт ${request.equipment?.name}`);
    
    res.json(request);
  } catch (error) {
    console.error('Ошибка завершения ремонта:', error);
    res.status(500).json({ error: error.message });
  }
});

// Удалить запрос на ремонт (для супер-техника и админа)
router.delete('/:id', authMiddleware, roleMiddleware('super_technician', 'admin'), async (req, res) => {
  try {
    const request = await RepairRequest.findById(req.params.id);
    
    if (!request) {
      return res.status(404).json({ error: 'Запрос не найден' });
    }
    
    // Нельзя удалить завершенные запросы
    if (request.status === 'Завершено') {
      return res.status(400).json({ error: 'Нельзя удалить завершенный запрос на ремонт' });
    }
    
    // Если оборудование было "На ремонте", возвращаем его в "В работе"
    const equipment = await Equipment.findById(request.equipment);
    if (equipment && equipment.status === 'На ремонте') {
      equipment.status = 'В работе';
      
      // Восстанавливаем сломанную часть если была
      if (request.partId) {
        const part = equipment.assemblyParts.find(p => p._id.toString() === request.partId);
        if (part) {
          part.status = 'ОК';
          part.isFaulty = false;
          console.log(`✅ Часть ${part.name} восстановлена после удаления запроса`);
        }
      }
      
      equipment.logs.push({
        timestamp: new Date(),
        level: 'warning',
        source: 'repair_deleted',
        eventType: 'repair_request_deleted',
        message: `Запрос на ремонт удален. Оборудование возвращено в "В работе".`,
        statusAfter: 'В работе'
      });
      
      await equipment.save();
      console.log(`✅ Оборудование ${equipment.name} возвращено в "В работе" после удаления запроса`);
    }
    
    // Удаляем запрос
    await RepairRequest.findByIdAndDelete(req.params.id);
    
    console.log(`✅ Запрос на ремонт ${request._id} удален`);
    
    res.json({ message: 'Запрос на ремонт удален' });
  } catch (error) {
    console.error('Ошибка удаления запроса:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
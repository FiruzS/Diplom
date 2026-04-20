const express = require('express');
const router = express.Router();
const MaintenanceRequest = require('../models/MaintenanceRequest');
const Equipment = require('../models/Equipment');
const Budget = require('../models/Budget');
const Transaction = require('../models/Transaction');
const { authMiddleware, roleMiddleware } = require('./users');

// Получить все запросы на обслуживание (общий endpoint)
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { status, equipment } = req.query;
    const query = {};
    
    if (status) query.status = status;
    if (equipment) query.equipment = equipment;
    
    const requests = await MaintenanceRequest.find(query)
      .populate('equipment', 'name inventoryNumber category')
      .populate('requestedBy', 'fullName')
      .populate('approvedBy', 'fullName')
      .populate('assignedTo', 'fullName')
      .sort({ createdAt: -1 });
    
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Получить запросы для менеджера (только те где техник УЖЕ назначен и статус 'Ожидает одобрения')
router.get('/for-manager', authMiddleware, roleMiddleware('manager', 'admin'), async (req, res) => {
  try {
    console.log('=== ЗАПРОС ОТ МЕНЕДЖЕРА ===');
    console.log('Пользователь:', req.user.username, 'Роль:', req.user.role);
    
    // Менеджер видит ТОЛЬКО запросы где assignedTo существует
    const requests = await MaintenanceRequest.find()
      .where('assignedTo').exists(true).ne(null)
      .where('status').equals('Ожидает одобрения')
      .populate('equipment', 'name inventoryNumber category location')
      .populate('requestedBy', 'fullName')
      .populate('approvedBy', 'fullName')
      .populate('assignedTo', 'fullName')
      .sort({ createdAt: -1 });
    
    console.log(`Менеджер получил ${requests.length} запросов (где техник назначен и ждёт одобрения)`);
    if (requests.length > 0) {
      requests.forEach(r => {
        console.log(`  - ${r.equipment?.name}: assignedTo=${r.assignedTo ? '✅' : '❌'}, status=${r.status}`);
      });
    }
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Получить запросы для техника (только назначенные)
router.get('/for-technician', authMiddleware, roleMiddleware('technician'), async (req, res) => {
  try {
    console.log('=== ЗАПРОС ОТ ТЕХНИКА ===');
    console.log('Пользователь:', req.user.username, 'Роль:', req.user.role);
    
    // Техник видит все свои назначенные задачи
    const requests = await MaintenanceRequest.find({
      assignedTo: req.user._id
    })
      .populate('equipment', 'name inventoryNumber category location nextMaintenanceDate')
      .populate('requestedBy', 'fullName')
      .populate('approvedBy', 'fullName')
      .populate('assignedTo', 'fullName')
      .sort({ createdAt: -1 });
    
    console.log(`Техник получил ${requests.length} запросов`);
    if (requests.length > 0) {
      requests.forEach(r => {
        const daysUntilMaintenance = r.equipment?.nextMaintenanceDate 
          ? Math.ceil((r.equipment.nextMaintenanceDate - new Date()) / (1000 * 60 * 60 * 24))
          : 'не установлено';
        console.log(`  - ${r.equipment?.name}: статус="${r.status}", до ТО=${daysUntilMaintenance} дн.`);
      });
    }
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Получить запросы для супер-техника (где техник ещё НЕ назначен)
router.get('/for-super-technician', authMiddleware, roleMiddleware('super_technician'), async (req, res) => {
  try {
    console.log('=== ЗАПРОС ОТ СУПЕР-ТЕХНИКА ===');
    console.log('Пользователь:', req.user.username, 'Роль:', req.user.role);
    
    // Супер-техник видит запросы где assignedTo = null
    const requests = await MaintenanceRequest.find({
      assignedTo: null
    })
      .populate('equipment', 'name inventoryNumber category location')
      .populate('requestedBy', 'fullName')
      .sort({ createdAt: -1 });
    
    console.log(`Супер-техник получил ${requests.length} запросов (где техник ещё не назначен)`);
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Получить запросы ожидающие одобрения (для менеджера)
router.get('/pending', authMiddleware, roleMiddleware('manager', 'admin'), async (req, res) => {
  try {
    const requests = await MaintenanceRequest.find({ status: 'Ожидает одобрения' })
      .populate('equipment', 'name inventoryNumber category location')
      .populate('requestedBy', 'fullName')
      .sort({ createdAt: -1 });
    
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Получить отклоненные запросы (доступно всем авторизованным пользователям)
router.get('/rejected', authMiddleware, async (req, res) => {
  try {
    const requests = await MaintenanceRequest.find({ status: 'Отклонено' })
      .populate('equipment', 'name inventoryNumber category location')
      .populate('requestedBy', 'fullName')
      .populate('approvedBy', 'fullName')
      .sort({ updatedAt: -1 });
    
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Получить запросы назначенные технику
router.get('/my-tasks', authMiddleware, roleMiddleware('technician'), async (req, res) => {
  try {
    // Техник видит все свои назначенные задачи
    const requests = await MaintenanceRequest.find({
      assignedTo: req.user._id
    })
      .populate('equipment', 'name inventoryNumber category location nextMaintenanceDate')
      .populate('approvedBy', 'fullName')
      .sort({ approvedAt: -1 });
    
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Создать запрос на обслуживание (автоматически при срабатывании ТО или вручную)
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { equipmentId, type, estimatedCost, description } = req.body;
    
    // Проверяем оборудование
    const equipment = await Equipment.findById(equipmentId);
    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }
    
    // Проверяем нет ли уже активного запроса
    const existingRequest = await MaintenanceRequest.findOne({
      equipment: equipmentId,
      status: { $in: ['Ожидает одобрения', 'Одобрено', 'В процессе'] }
    });
    
    if (existingRequest) {
      return res.status(400).json({ error: 'Уже есть активный запрос на обслуживание для этого оборудования' });
    }
    
    const request = new MaintenanceRequest({
      equipment: equipmentId,
      type: type || 'Техническое обслуживание',
      estimatedCost: estimatedCost || 0,
      description: description || `Требуется ${type || 'ТО'} для ${equipment.name}`,
      requestedBy: req.user?._id || null
    });
    
    await request.save();
    
    await request.populate('equipment', 'name inventoryNumber category');
    await request.populate('requestedBy', 'fullName');
    
    res.status(201).json(request);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Одобрить запрос (менеджер) - списываем деньги при одобрении
router.post('/:id/approve', authMiddleware, roleMiddleware('manager', 'admin', 'super_technician'), async (req, res) => {
  try {
    const { assignedTo, estimatedCost } = req.body;
      
    const request = await MaintenanceRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ error: 'Запрос не найден' });
    }
      
    if (request.status !== 'Ожидает одобрения') {
      return res.status(400).json({ error: 'Запрос уже обработан' });
    }
    
    console.log('=== ПРОВЕРКА НАЗНАЧЕНИЯ ТЕХНИКА ===');
    console.log('Роль пользователя:', req.user.role);
    console.log('request.assignedTo:', request.assignedTo);
    console.log('req.body.assignedTo:', assignedTo);
    
    // ПРОВЕРЯЕМ РОЛЬ: только супер-техник может назначать техника и сумму
    const isSuperTechnician = req.user.role === 'super_technician';
    
    // Если это супер-техник, он может назначить техника и сумму
    if (isSuperTechnician) {
      if (assignedTo) {
        request.assignedTo = assignedTo;
        console.log('Супер-техник назначил техника:', assignedTo);
      }
      if (estimatedCost && estimatedCost > 0) {
        request.estimatedCost = estimatedCost;
        console.log('Супер-техник назначил сумму:', estimatedCost);
      }
      // Супер-техник только назначает, но не одобряет бюджет
      await request.save();
      
      await request.populate('equipment', 'name inventoryNumber category location');
      await request.populate('assignedTo', 'fullName');
      
      return res.json({
        message: 'Техник и сумма назначены. Теперь менеджер должен одобрить бюджет.',
        request
      });
    }
    
    // Если это менеджер/админ, проверяем что супер-техник уже назначил техника
    if (!isSuperTechnician && !request.assignedTo) {
      console.log('❌ Менеджер пытается одобрить без назначенного техника');
      return res.status(400).json({ 
        error: 'Супер-техник ещё не назначил ответственного техника. Дождитесь назначения.',
        requiresSuperTechnicianAssignment: true
      });
    }
    
    if (!isSuperTechnician && request.assignedTo) {
      console.log('✅ Менеджер одобряет с назначенным техником:', request.assignedTo);
    }
      
    // Проверяем бюджет
    const budget = await Budget.findOne();
    if (!budget || budget.currentBalance < request.estimatedCost) {
      return res.status(400).json({ error: 'Недостаточно средств в бюджете' });
    }
      
    // Списываем деньги при одобрении
    budget.currentBalance -= request.estimatedCost;
    await budget.save();
      
    // Добавляем транзакцию через бюджет (используя правильную схему)
    const mainBudget = await Budget.findOne();
    if (mainBudget) {
      await mainBudget.addTransaction({
        type: 'expense',
        amount: request.estimatedCost,
        description: `Одобрение ТО: ${request.type}`,
        category: 'maintenance',
        equipmentId: request.equipment,
        createdBy: req.user._id
      });
    }
      
    request.status = 'Одобрено';
    request.approvedBy = req.user._id;
    request.approvedAt = new Date();
    
    // Получаем оборудование для проверки даты ТО
    const equipment = await Equipment.findById(request.equipment);
    
    // Устанавливаем время видимости для техника:
    // Техник увидит запрос только когда до ТО останется ≤ 7 дней
    if (equipment && equipment.nextMaintenanceDate) {
      const now = new Date();
      const sevenDaysLater = new Date(now);
      sevenDaysLater.setDate(sevenDaysLater.getDate() + 7);
      
      // Если до ТО меньше или равно 7 дней, показываем сразу
      // Иначе устанавливаем visibleToTechnicianAt за 7 дней до nextMaintenanceDate
      if (equipment.nextMaintenanceDate <= sevenDaysLater) {
        request.visibleToTechnicianAt = now; // Показываем сразу
      } else {
        // Устанавливаем видимость за 7 дней до даты ТО
        const visibilityDate = new Date(equipment.nextMaintenanceDate);
        visibilityDate.setDate(visibilityDate.getDate() - 7);
        request.visibleToTechnicianAt = visibilityDate;
      }
    } else {
      // Если дата ТО не установлена, показываем через 3 минуты (симуляция)
      request.visibleToTechnicianAt = new Date(Date.now() + 3 * 60 * 1000); // 3 минуты
    }
    
    request.notes = '';
      
    await request.save();
      
    // Меняем статус оборудования на "Техническое обслуживание"
    await Equipment.findByIdAndUpdate(request.equipment, {
      status: 'Техническое обслуживание'
    });
      
    await request.populate('equipment', 'name inventoryNumber category location');
    await request.populate('assignedTo', 'fullName');
        
    res.json({
      request,
      remainingBalance: budget.currentBalance
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Отклонить запрос (менеджер)
router.post('/:id/reject', authMiddleware, roleMiddleware('manager', 'admin'), async (req, res) => {
  try {
    const { reason } = req.body;
      
    const request = await MaintenanceRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ error: 'Запрос не найден' });
    }
      
    if (request.status !== 'Ожидает одобрения') {
      return res.status(400).json({ error: 'Запрос уже обработан' });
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
      
    res.json(request);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Удалить запрос на обслуживание (менеджер может удалять любые запросы)
router.delete('/:id', authMiddleware, roleMiddleware('manager', 'admin'), async (req, res) => {
  try {
    const request = await MaintenanceRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ error: 'Запрос не найден' });
    }
    
    // Если запрос в работе или завершен, предупреждаем
    if (['В процессе', 'Завершено'].includes(request.status)) {
      return res.status(400).json({ 
        error: 'Нельзя удалить запрос, который находится в работе или завершен',
        warning: 'Сначала необходимо завершить работу или отменить запрос'
      });
    }
    
    // Если запрос был одобрен и деньги уже списаны, возвращаем их
    if (request.status === 'Одобрено' && request.estimatedCost) {
      const budget = await Budget.findOne();
      if (budget) {
        // Возвращаем деньги в бюджет
        budget.currentBalance += request.estimatedCost;
        await budget.save();
        
        // Добавляем транзакцию возврата
        await budget.addTransaction({
          type: 'income',
          amount: request.estimatedCost,
          description: `Возврат средств за отмененное ТО: ${request.type}`, 
          category: 'maintenance',
          equipmentId: request.equipment,
          createdBy: req.user._id
        });
      }
      
      // Сбрасываем статус оборудования обратно в "В работе"
      const equipment = await Equipment.findById(request.equipment);
      if (equipment && equipment.status === 'Техническое обслуживание') {
        equipment.status = 'В работе';
        await equipment.save();
      }
    }
    
    await MaintenanceRequest.findByIdAndDelete(req.params.id);
    
    res.json({ message: 'Запрос успешно удален', request });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Начать работу (техник) - проверка одобрения менеджера
router.post('/:id/start', authMiddleware, roleMiddleware('technician'), async (req, res) => {
  try {
    const request = await MaintenanceRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ error: 'Запрос не найден' });
    }
    
    // Проверяем, назначен ли этот техник на запрос
    if (!request.assignedTo || request.assignedTo.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'У вас нет доступа к этому запросу' });
    }
    
    // Проверяем, одобрил ли менеджер
    if (request.status !== 'Одобрено') {
      return res.status(400).json({ 
        error: 'Менеджер еще не одобрил этот запрос на ТО',
        warning: 'Для начала работ необходимо одобрение менеджера. Дождитесь одобрения и выделения средств.',
        currentStatus: request.status,
        requiresApproval: true
      });
    }
    
    request.status = 'В процессе';
    request.startedAt = new Date();
    
    await request.save();
    
    res.json(request);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Завершить работу (техник) - проверка одобрения менеджера
router.post('/:id/complete', authMiddleware, roleMiddleware('technician'), async (req, res) => {
  try {
    const { actualCost, notes } = req.body;
      
    const request = await MaintenanceRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ error: 'Запрос не найден' });
    }
      
    // Проверяем, назначен ли этот техник на запрос
    if (!request.assignedTo || request.assignedTo.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'У вас нет доступа к этому запросу' });
    }
      
    // Проверяем, одобрил ли менеджер
    if (request.status !== 'Одобрено' && request.status !== 'В процессе') {
      return res.status(400).json({ 
        error: 'Менеджер еще не одобрил этот запрос на ТО',
        warning: 'Для завершения ТО необходимо одобрение менеджера. Менеджер должен выделить средства для выполнения работ.',
        currentStatus: request.status,
        requiresApproval: true
      });
    }
      
    if (request.status !== 'В процессе') {
      return res.status(400).json({ error: 'Работа не начата' });
    }
      
    // Обновляем запрос
    request.status = 'Завершено';
    request.completedAt = new Date();
    request.actualCost = actualCost || request.estimatedCost;
    request.notes = notes || '';
    await request.save();
      
    // Обновляем оборудование
    const equipment = await Equipment.findById(request.equipment);
    if (equipment) {
      const now = new Date();
      equipment.status = 'В работе';
      equipment.lastMaintenanceDate = now;
      // Пересчитываем следующую дату ТО
      if (equipment.maintenanceInterval) {
        const nextDate = new Date(now);
        nextDate.setDate(nextDate.getDate() + equipment.maintenanceInterval);
        equipment.nextMaintenanceDate = nextDate;
      }
      // Обновляем все детали оборудования которые требуют ТО
      if (equipment.assemblyParts && equipment.assemblyParts.length > 0) {
        for (const part of equipment.assemblyParts) {
          part.lastMaintenanceDate = now;
          part.needsMaintenance = false;
          if (request.assignedTo) {
            part.lastMaintenanceBy = request.assignedTo;
          }
          if (part.maintenanceInterval) {
            const nextDate = new Date(now);
            nextDate.setDate(nextDate.getDate() + part.maintenanceInterval);
            part.nextMaintenanceDate = nextDate;
          }
        }
      }
      await equipment.save();
    }
      
    await request.populate('equipment', 'name inventoryNumber');
      
    res.json({
      request
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Супер-техник назначает сумму и техника для запроса на ТО
router.put('/:id/assign', authMiddleware, roleMiddleware('super_technician'), async (req, res) => {
  try {
    const { estimatedCost, technicianId } = req.body;
    
    if (!estimatedCost || estimatedCost <= 0) {
      return res.status(400).json({ error: 'Сумма должна быть больше 0' });
    }
    
    const request = await MaintenanceRequest.findById(req.params.id)
      .populate('equipment');
    
    if (!request) {
      return res.status(404).json({ error: 'Запрос не найден' });
    }
    
    if (request.status !== 'Ожидает одобрения') {
      return res.status(400).json({ error: 'Запрос уже обрабатывается' });
    }
    
    // Обновляем запрос
    request.estimatedCost = estimatedCost;
    if (technicianId) {
      request.assignedTo = technicianId;
    }
    await request.save();
    
    console.log(`✅ Супер-техник назначил сумму ${estimatedCost}₽ и техника ${technicianId || 'не назначен'} для запроса ${request.equipment.inventoryNumber}`);
    
    await request.populate('assignedTo', 'fullName username');
    await request.populate('equipment', 'name inventoryNumber');
    
    res.json({
      message: 'Сумма и техник назначены',
      request
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

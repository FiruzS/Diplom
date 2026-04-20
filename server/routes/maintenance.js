const express = require('express');
const router = express.Router();
const Maintenance = require('../models/Maintenance');
const Equipment = require('../models/Equipment');
const scheduler = require('../services/maintenanceScheduler');
const { authMiddleware, roleMiddleware } = require('./users');

// Получить все записи обслуживания (доступно всем авторизованным пользователям)
// Показываем ТОЛЬКО завершенные ТО и ремонты
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { equipment, status, type } = req.query;
    const query = {};

    if (equipment) query.equipment = equipment;
    if (status) query.status = status;
    if (type) query.type = type;
    
    // По умолчанию показываем только завершенные записи
    if (!status) {
      query.status = 'Завершено';
    }

    const maintenance = await Maintenance.find(query)
      .populate('equipment', 'name inventoryNumber')
      .sort({ startDate: -1 })
      .limit(100);

    res.json(maintenance);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Получить запись обслуживания по ID
router.get('/:id', async (req, res) => {
  try {
    const maintenance = await Maintenance.findById(req.params.id)
      .populate('equipment');

    if (!maintenance) {
      return res.status(404).json({ error: 'Запись обслуживания не найдена' });
    }

    res.json(maintenance);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Создать запись обслуживания (только admin, technician)
router.post('/', authMiddleware, roleMiddleware('admin', 'technician'), async (req, res) => {
  try {
    const maintenanceData = {
      ...req.body,
      performedBy: req.body.performedBy || req.user.fullName
    };
    const maintenance = new Maintenance(maintenanceData);
    await maintenance.save();
    await maintenance.populate('equipment', 'name inventoryNumber');

    // Обновить дату последнего обслуживания оборудования
    if (maintenance.status === 'Завершено' && maintenance.endDate) {
      await Equipment.findByIdAndUpdate(maintenance.equipment._id, {
        lastMaintenanceDate: maintenance.endDate,
        nextMaintenanceDate: new Date(maintenance.endDate.getTime() + (maintenance.equipment.maintenanceInterval || 30) * 24 * 60 * 60 * 1000)
      });
    }

    res.status(201).json(maintenance);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Обновить запись обслуживания (только admin, technician)
router.put('/:id', authMiddleware, roleMiddleware('admin', 'technician'), async (req, res) => {
  try {
    const updateData = { ...req.body };
    
    // Если меняется статус на "Завершено", добавляем кто выполнил
    if (updateData.status === 'Завершено' && !updateData.performedBy) {
      updateData.performedBy = req.user.fullName;
    }
    
    const maintenance = await Maintenance.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    ).populate('equipment', 'name inventoryNumber');

    if (!maintenance) {
      return res.status(404).json({ error: 'Запись обслуживания не найдена' });
    }

    // Обновить дату последнего обслуживания оборудования
    if (maintenance.status === 'Завершено' && maintenance.endDate) {
      await Equipment.findByIdAndUpdate(maintenance.equipment._id, {
        lastMaintenanceDate: maintenance.endDate,
        nextMaintenanceDate: new Date(maintenance.endDate.getTime() + 30 * 24 * 60 * 60 * 1000)
      });
    }

    res.json(maintenance);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Удалить запись обслуживания (admin и technician)
router.delete('/:id', authMiddleware, roleMiddleware('admin', 'technician'), async (req, res) => {
  try {
    const maintenance = await Maintenance.findByIdAndDelete(req.params.id);

    if (!maintenance) {
      return res.status(404).json({ error: 'Запись обслуживания не найдена' });
    }

    res.json({ message: 'Запись обслуживания удалена', maintenance });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Удалить ВСЕ записи обслуживания (только admin)
router.delete('/all', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    const result = await Maintenance.deleteMany({});
    res.json({ 
      message: 'Все записи обслуживания удалены', 
      deletedCount: result.deletedCount 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Получить оборудование, требующее обслуживания (просроченное, на обслуживании, на ремонте)
router.get('/pending/overdue', authMiddleware, async (req, res) => {
  try {
    const now = new Date();
    // МАСШТАБ ВРЕМЕНИ: 1 день = 60 секунд (1 минута)
    const MS_PER_DAY = 60 * 1000;
    const upcomingThreshold = new Date(now.getTime() + (7 * MS_PER_DAY)); // 7 системных дней = 7 минут

    // 1. Просроченное ТО (nextMaintenanceDate прошёл, статус "В работе")
    // Оборудование "На ремонте", "Списано", "В резерве" НЕ считается просроченным!
    // Исключаем также оборудование, которое было отклонено менеджером (статус "Списано")
    const overdue = await Equipment.find({
      nextMaintenanceDate: { $lt: now },
      status: 'В работе'
    }).populate('category', 'name');

    // 2. На обслуживании (оборудование со статусом "Техническое обслуживание")
    const upcoming = await Equipment.find({
      status: 'Техническое обслуживание'
    }).populate('category', 'name');

    // 3. На ремонте (оборудование со статусом "На ремонте")
    // Попадает сюда ТОЛЬКО через RabbitMQ!
    const onRepair = await Equipment.find({
      status: 'На ремонте'
    }).populate('category', 'name');
    
    // 4. В резерве (оборудование со статусом "В резерве")
    const onReserve = await Equipment.find({
      status: 'В резерве'
    }).populate('category', 'name');

    res.json({
      overdue: overdue.map(eq => ({
        ...eq.toObject(),
        // В системе 1 день = 1 минута, поэтому делим на MS_PER_DAY
        daysOverdue: Math.floor((now - eq.nextMaintenanceDate) / MS_PER_DAY)
      })),
      upcoming: upcoming.map(eq => ({
        ...eq.toObject(),
        daysUntil: eq.nextMaintenanceDate 
          ? Math.ceil((eq.nextMaintenanceDate - now) / MS_PER_DAY)
          : null
      })),
      onRepair,
      onReserve,
      stats: await scheduler.getMaintenanceStats()
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Запустить ручную проверку обслуживания (только admin, technician)
router.post('/check', authMiddleware, roleMiddleware('admin', 'technician'), async (req, res) => {
  try {
    await scheduler.checkAndScheduleMaintenance();
    const stats = await scheduler.getMaintenanceStats();
    res.json({ message: 'Проверка выполнена', stats });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Получить статистику обслуживания (доступно всем авторизованным пользователям)
router.get('/stats/summary', authMiddleware, async (req, res) => {
  try {
    const stats = await scheduler.getMaintenanceStats();
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Отправить сообщение о ремонте (для техника)
router.post('/repair/notify', authMiddleware, roleMiddleware('admin', 'technician'), async (req, res) => {
  try {
    const { equipmentId, partId, partName, repairType } = req.body;
    
    console.log('[Repair] Получен запрос:', { equipmentId, partId, partName, repairType });
    
    const equipment = await Equipment.findById(equipmentId);
    if (!equipment) {
      console.log('[Repair] Оборудование не найдено:', equipmentId);
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }

    console.log('[Repair] Найдено оборудование:', equipment.name, 'Текущий статус:', equipment.status);
    console.log('[Repair] Текущие неисправности:', equipment.faultyParts.filter(fp => fp.isActive));

    let updatedParts = [];
    let newStatus = equipment.status;

    // Обработка завершения ремонта (все детали)
    if (repairType === 'REPAIR_COMPLETED') {
      equipment.faultyParts.forEach(fp => {
        if (fp.isActive) {
          fp.isActive = false;
          fp.repairedAt = new Date();
          updatedParts.push(fp.partName);
        }
      });
      newStatus = 'В работе';
      
      equipment.logs.push({
        timestamp: new Date(),
        level: 'info',
        source: 'repair',
        eventType: 'REPAIR_COMPLETED',
        message: `Ремонт оборудования завершён техником ${req.user.fullName}`,
        statusAfter: newStatus
      });
    }
    // Обработка ремонта конкретной детали
    else if (repairType === 'PART_REPAIRED' && partId) {
      const fault = equipment.faultyParts.find(fp => fp.partId === partId && fp.isActive);
      if (fault) {
        fault.isActive = false;
        fault.repairedAt = new Date();
        updatedParts.push(fault.partName);
        
        equipment.logs.push({
          timestamp: new Date(),
          level: 'info',
          source: 'repair',
          eventType: 'PART_REPAIRED',
          message: `Деталь ${partName || partId} отремонтирована техником ${req.user.fullName}`,
          statusAfter: equipment.status
        });
      }
      
      // Если больше нет активных поломок, меняем статус
      const hasActiveFaults = equipment.faultyParts.some(fp => fp.isActive);
      if (!hasActiveFaults) {
        newStatus = 'В работе';
      }
    }

    equipment.status = newStatus;
    console.log('[Repair] Сохранение: новый статус =', newStatus, 'обновленные детали =', updatedParts);
    await equipment.save();
    console.log('[Repair] Сохранено успешно');

    // Также отправляем в RabbitMQ для синхронизации (если нужно)
    try {
      const { sendRepairNotification } = require('../services/rabbitmqSender');
      await sendRepairNotification({
        inventoryNumber: equipment.inventoryNumber,
        equipmentName: equipment.name,
        partId,
        partName,
        repairType,
        repairedBy: req.user.fullName,
        timestamp: new Date()
      });
    } catch (rabbitError) {
      console.warn('[RabbitMQ] Не удалось отправить в RabbitMQ:', rabbitError.message);
      // Не прерываем выполнение если RabbitMQ недоступен
    }

    res.json({ 
      message: 'Ремонт зарегистрирован',
      updatedParts,
      newStatus,
      equipment: {
        id: equipment._id,
        name: equipment.name,
        inventoryNumber: equipment.inventoryNumber,
        status: equipment.status,
        faultyParts: equipment.faultyParts.filter(fp => fp.isActive)
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

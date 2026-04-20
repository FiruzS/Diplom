const express = require('express');
const router = express.Router();
const TechnicianTask = require('../models/TechnicianTask');
const Equipment = require('../models/Equipment');
const User = require('../models/User');
const authMiddleware = require('../middleware/auth');
const roleMiddleware = require('../middleware/role');

// Получить все задачи для техника (с фильтрами)
router.get('/', authMiddleware, roleMiddleware('technician', 'super_technician', 'admin'), async (req, res) => {
  try {
    const { status, equipmentId } = req.query;
    
    const query = {};
    
    // Обычный техник видит только свои задачи (не superTechnicianOnly)
    if (req.user.role === 'technician') {
      query.technicianId = req.user._id;
      query.superTechnicianOnly = false; // Техник НЕ видит задачи только для супер-техника
    }
    
    // Супер-техник видит ВСЕ задачи включая свои
    if (req.user.role === 'super_technician') {
      // Супер-техник видит всё
    }
    
    // Админ видит всё
    if (req.user.role === 'admin') {
      // Админ видит всё
    }
    
    // Фильтр по статусу
    if (status) {
      query.status = status;
    }
    
    // Фильтр по оборудованию
    if (equipmentId) {
      query.equipmentId = equipmentId;
    }
    
    const tasks = await TechnicianTask.find(query)
      .populate('technicianId', 'fullName username')
      .sort({ createdAt: -1 });
    
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Создать задачу при изменении статуса части на "ТО"
router.post('/create-from-part', authMiddleware, async (req, res) => {
  try {
    const { equipmentId, partId, partName, equipmentName, inventoryNumber, description } = req.body;
    
    // Проверяем существует ли уже такая задача
    const existingTask = await TechnicianTask.findOne({
      equipmentId,
      partId,
      status: { $in: ['pending', 'in_progress'] }
    });
    
    if (existingTask) {
      return res.json({ message: 'Задача уже существует', task: existingTask });
    }
    
    // Создаём новую задачу
    const task = new TechnicianTask({
      equipmentId,
      partId,
      partName,
      equipmentName,
      inventoryNumber,
      description,
      dueDate: new Date()
    });
    
    await task.save();
    
    res.json({ message: 'Задача создана', task });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Начать выполнение задачи (техник начинает ТО)
router.post('/:id/start', authMiddleware, roleMiddleware('technician', 'super_technician', 'admin'), async (req, res) => {
  try {
    const task = await TechnicianTask.findById(req.params.id);
    
    if (!task) {
      return res.status(404).json({ error: 'Задача не найдена' });
    }
    
    if (task.status !== 'pending') {
      return res.status(400).json({ error: 'Задача уже в работе или завершена' });
    }
    
    task.status = 'in_progress';
    task.technicianId = req.user._id;
    task.startedAt = new Date();
    
    await task.save();
    
    res.json({ message: 'Задача начата', task });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Завершить выполнение задачи (техник завершает ТО)
router.post('/:id/complete', authMiddleware, roleMiddleware('technician', 'super_technician', 'admin'), async (req, res) => {
  try {
    const { maintenanceCost } = req.body;
    
    const task = await TechnicianTask.findById(req.params.id);
    
    if (!task) {
      return res.status(404).json({ error: 'Задача не найдена' });
    }
    
    if (task.status !== 'in_progress') {
      return res.status(400).json({ error: 'Задача ещё не начата' });
    }
    
    // Находим оборудование
    const equipment = await Equipment.findById(task.equipmentId);
    
    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }
    
    // МЕНЯЕМ СТАТУС ДЕТАЛИ НА "ОК" И ОБНОВЛЯЕМ ДАННЫЕ ТО
    const part = equipment.assemblyParts.find(p => p._id.toString() === task.partId);
    
    if (part) {
      const now = new Date();
      part.status = 'ОК';
      part.isFaulty = false;
      part.faultySince = null;
      part.needsMaintenance = false;
      // Обновляем дату последнего ТО
      part.lastMaintenanceDate = now;
      // Кто проводил ТО - техник который выполнял задачу
      if (task.technicianId) {
        part.lastMaintenanceBy = task.technicianId;
      }
      // Пересчитываем следующую дату ТО
      if (part.maintenanceInterval) {
        const nextDate = new Date(now);
        nextDate.setDate(nextDate.getDate() + part.maintenanceInterval);
        part.nextMaintenanceDate = nextDate;
      }
      console.log(`✅ Деталь "${task.partName}": статус ОК, дата ТО обновлена`);
      await equipment.save();
    }
    
    task.status = 'completed';
    task.completedAt = new Date();
    
    // Получаем стоимость ТО из характеристики детали
    const actualMaintenanceCost = part ? part.maintenanceCost || 0 : 0;
    task.maintenanceCost = actualMaintenanceCost;
    
    // СПИСЫВАЕМ ДЕНЬГИ С БЮДЖЕТА (обязательно)
    const Budget = require('../models/Budget');
    
    let budget = await Budget.findOne({ year: new Date().getFullYear() });
    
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
    
    const transaction = {
      type: 'expense',
      amount: actualMaintenanceCost,
      description: `ТО части "${task.partName}" оборудования "${task.equipmentName}" (${task.inventoryNumber})`,
      category: 'maintenance',
      equipmentId: task.equipmentId,
      createdBy: req.user._id
    };
    
    await budget.addTransaction(transaction);
    await budget.save();
    
    console.log(`💰 Списано с бюджета: ${actualMaintenanceCost} ₽ на ТО части ${task.partName}`);
    
    await task.save();
    
    res.json({ 
      message: 'Задача завершена', 
      task,
      maintenanceCost: actualMaintenanceCost > 0 ? `${actualMaintenanceCost} ₽ списано с бюджета` : 'Бесплатно'
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Удалить задачу (после завершения)
router.delete('/:id', authMiddleware, roleMiddleware('technician', 'super_technician', 'admin'), async (req, res) => {
  try {
    await TechnicianTask.findByIdAndDelete(req.params.id);
    res.json({ message: 'Задача удалена' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Назначить техника на задачу
router.put('/:id/assign', authMiddleware, roleMiddleware('super_technician', 'admin'), async (req, res) => {
  try {
    const { technicianId } = req.body;
    
    if (!technicianId) {
      return res.status(400).json({ error: 'Не указан ID техника' });
    }
    
    const task = await TechnicianTask.findById(req.params.id);
    
    if (!task) {
      return res.status(404).json({ error: 'Задача не найдена' });
    }
    
    // Проверяем что техник существует
    const technician = await User.findById(technicianId);
    if (!technician || technician.role !== 'technician') {
      return res.status(400).json({ error: 'Техник не найден' });
    }
    
    task.technicianId = technicianId;
    task.superTechnicianOnly = false; // Снимаем флаг "только для супер-техника"
    task.status = 'pending'; // Возвращаем в ожидание если был в работе
    await task.save();
    
    res.json({ message: 'Техник назначен', task });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

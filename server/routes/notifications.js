const express = require('express');
const router = express.Router();
const Notification = require('../models/Notification');
const Equipment = require('../models/Equipment');
const { authMiddleware, roleMiddleware } = require('./users'); // Используем middleware из файла users

// Получить уведомления для текущего пользователя по роли
router.get('/', authMiddleware, async (req, res) => {
  try {
    const notifications = await Notification.find({
      recipientRole: req.user.role
    })
      .populate('equipment', 'name inventoryNumber category')
      .sort({ createdAt: -1 });

    res.json(notifications);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Получить непрочитанные уведомления
router.get('/unread', authMiddleware, async (req, res) => {
  try {
    const unreadNotifications = await Notification.find({
      recipientRole: req.user.role,
      isRead: false
    })
      .populate('equipment', 'name inventoryNumber category')
      .sort({ createdAt: -1 });

    res.json(unreadNotifications);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Обновить данные уведомления
router.patch('/:id', authMiddleware, async (req, res) => {
  try {
    const notification = await Notification.findById(req.params.id);
    
    if (!notification) {
      return res.status(404).json({ error: 'Уведомление не найдено' });
    }
    
    // Проверяем права доступа:
    // - admin может редактировать любые
    // - manager может редактировать уведомления super_technician (для одобрения ремонта)
    // - остальные только свои
    const canEdit = 
      req.user.role === 'admin' ||
      (req.user.role === 'manager' && notification.recipientRole === 'super_technician') ||
      notification.recipientRole === req.user.role;
    
    if (!canEdit) {
      return res.status(403).json({ error: 'Нет доступа к этому уведомлению' });
    }
    
    // Обновляем данные
    if (req.body.data) {
      notification.data = { ...notification.data, ...req.body.data };
    }
    if (req.body.isRead !== undefined) {
      notification.isRead = req.body.isRead;
    }
    if (req.body.title) {
      notification.title = req.body.title;
    }
    if (req.body.message) {
      notification.message = req.body.message;
    }
    
    await notification.save();
    
    res.json(notification);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Отметить уведомление как прочитанное
router.patch('/:id/read', authMiddleware, async (req, res) => {
  try {
    const notification = await Notification.findById(req.params.id);
    
    if (!notification) {
      return res.status(404).json({ error: 'Уведомление не найдено' });
    }
    
    // Проверяем, что уведомление предназначено для роли текущего пользователя
    if (notification.recipientRole !== req.user.role) {
      return res.status(403).json({ error: 'Нет доступа к этому уведомлению' });
    }
    
    notification.isRead = true;
    await notification.save();
    
    res.json(notification);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Отметить все уведомления как прочитанные
router.patch('/mark-all-read', authMiddleware, async (req, res) => {
  try {
    await Notification.updateMany({
      recipientRole: req.user.role,
      isRead: false
    }, {
      isRead: true
    });
    
    res.json({ message: 'Все уведомления отмечены как прочитанные' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Создать уведомление (для admin, super_technician и manager)
router.post('/', authMiddleware, roleMiddleware('admin', 'super_technician', 'manager'), async (req, res) => {
  try {
    const { title, message, type, priority, recipientRole, equipment, data } = req.body;
    
    const notification = new Notification({
      title,
      message,
      type: type || 'info',
      priority: priority || 'normal',
      recipientRole,
      equipment,
      data
    });
    
    await notification.save();
    
    res.status(201).json(notification);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Получить уведомления по типу для текущего пользователя
router.get('/type/:type', authMiddleware, async (req, res) => {
  try {
    const { type } = req.params;
    
    console.log(`=== GET /notifications/type/${type} ===`);
    console.log(`Пользователь: ${req.user.username}, Роль: ${req.user.role}`);
    
    const notifications = await Notification.find({
      recipientRole: req.user.role,
      'data.notificationType': type
    })
      .populate('equipment', 'name inventoryNumber category')
      .sort({ createdAt: -1 });

    console.log(`Найдено уведомлений: ${notifications.length}`);
    notifications.forEach(n => console.log(`  - ${n._id}: status=${n.data?.status}`));
    
    res.json(notifications);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Удалить уведомление по ID
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    console.log(`Удаление уведомления ${req.params.id} пользователем ${req.user.username}`);
    
    const notification = await Notification.findById(req.params.id);
    
    if (!notification) {
      return res.status(404).json({ error: 'Уведомление не найдено' });
    }
    
    // Проверяем, что уведомление предназначено для роли текущего пользователя
    // admin и manager могут удалять уведомления super_technician (при отклонении ремонта)
    const canDelete =
      req.user.role === 'admin' ||
      (req.user.role === 'manager' && notification.recipientRole === 'super_technician') ||
      notification.recipientRole === req.user.role;

    if (!canDelete) {
      return res.status(403).json({ error: 'Нет доступа к этому уведомлению' });
    }
    
    await Notification.findByIdAndDelete(req.params.id);
    
    console.log(`Уведомление ${req.params.id} успешно удалено`);
    res.json({ message: 'Уведомление удалено' });
  } catch (error) {
    console.error('Ошибка при удалении уведомления:', error);
    res.status(500).json({ error: error.message });
  }
});

// Отправить уведомление о поломке супер-технику (только админ)
router.post('/:id/send-to-super-technician', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    console.log('\n=== ОТПРАВКА СУПЕР-ТЕХНИКУ ===');
    console.log('ID уведомления:', req.params.id);
    
    const notification = await Notification.findById(req.params.id)
      .populate('equipment', 'name inventoryNumber');
    
    if (!notification) {
      console.log('❌ Уведомление не найдено');
      return res.status(404).json({ error: 'Уведомление не найдено' });
    }

    console.log('Найдено уведомление:', notification._id);
    console.log('Type:', notification.data?.notificationType);
    console.log('sentToSuperTechnician:', notification.data?.sentToSuperTechnician);
    
    // Проверяем что это уведомление о поломке
    if (notification.data?.notificationType !== 'equipment_breakdown') {
      console.log('❌ Это не уведомление о поломке');
      return res.status(400).json({ error: 'Это уведомление не является уведомлением о поломке' });
    }

    // Проверяем не отправляли ли уже
    if (notification.data?.sentToSuperTechnician) {
      console.log('❌ Уже отправлено');
      return res.status(400).json({ error: 'Уведомление уже отправлено супер-технику' });
    }

    const equipmentName = notification.data?.equipmentName || notification.equipment?.name || 'Неизвестно';
    const inventoryNumber = notification.data?.inventoryNumber || notification.equipment?.inventoryNumber || '';
    const partName = notification.data?.partName || '';
    const equipmentId = notification.equipment?._id || notification.data?.equipmentId;

    console.log('Создаём уведомление для супер-техника...');

    // ОБНОВЛЯЕМ ИЛИ СОЗДАЁМ ЗАПРОС НА РЕМОНТ
    const RepairRequest = require('../models/RepairRequest');
    let repairRequest = await RepairRequest.findOne({
      equipment: equipmentId,
      status: { $in: ['Ожидает проверки', 'На проверке', 'Ожидает одобрения', 'Одобрено'] }
    });

    if (repairRequest) {
      // Обновляем статус на "На проверке"
      repairRequest.status = 'На проверке';
      repairRequest.checkedBy = req.user._id;
      await repairRequest.save();
      console.log('✅ Запрос на ремонт обновлён на статус "На проверке"');
    } else {
      // Создаём новый запрос
      repairRequest = new RepairRequest({
        equipment: equipmentId,
        type: 'Ремонт',
        status: 'На проверке',
        partName: partName || 'Всё оборудование',
        description: `Поломка оборудования ${equipmentName}. ${partName ? `Сломана деталь: ${partName}.` : ''} Требуется проверка и оценка стоимости ремонта.`,
        requestedBy: null,
        checkedBy: req.user._id
      });
      await repairRequest.save();
      console.log('✅ Создан новый запрос на ремонт со статусом "На проверке"');
    }

    // Создаём уведомление для супер-техника
    const superTechNotification = new Notification({
      title: '🛠️ Задача на ремонт',
      message: `Оборудование "${equipmentName}" (${inventoryNumber}) требует ремонта. ${partName ? `Сломана деталь: ${partName}.` : ''} Проверьте поломку и запросите средства на ремонт.`,
      type: 'warning',
      priority: 'high',
      recipientRole: 'super_technician',
      equipment: equipmentId,
      data: {
        notificationType: 'repair_task',
        status: 'new',
        inventoryNumber: inventoryNumber,
        equipmentId: equipmentId,
        equipmentName: equipmentName,
        partName: partName,
        originalNotificationId: notification._id,
        repairRequestId: repairRequest._id,
        sentByAdmin: req.user._id,
        sentAt: new Date().toISOString()
      }
    });

    await superTechNotification.save();
    console.log('✅ Создано! ID:', superTechNotification._id);
    
    // Помечаем исходное уведомление как отправленное и прочитанное
    notification.data = {
      ...notification.data,
      sentToSuperTechnician: true,
      sentToSuperTechnicianAt: new Date().toISOString()
    };
    notification.isRead = true;
    await notification.save();
    console.log('✅ Исходное уведомление обновлено');

    res.json({ 
      message: 'Уведомление отправлено супер-технику',
      notification: superTechNotification,
      repairRequest: repairRequest
    });
  } catch (error) {
    console.error('❌ Ошибка:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
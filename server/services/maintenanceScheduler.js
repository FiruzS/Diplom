const Equipment = require('../models/Equipment');
const Maintenance = require('../models/Maintenance');
const MaintenanceRequest = require('../models/MaintenanceRequest');
const TechnicianTask = require('../models/TechnicianTask');

/**
 * Сервис автоматического планирования технического обслуживания
 * 
 * МАСШТАБ ВРЕМЕНИ: 1 день в системе = 1 минута реального времени
 * Проверка каждые 10 секунд (эквивалент ~4 часов в системе)
 */

// Масштаб времени: 1 день = 60 секунд (1 минута)
const TIME_SCALE = {
  DAYS_PER_MINUTE: 1,
  MS_PER_DAY: 60 * 1000, // 1 минута = 1 день
  CHECK_INTERVAL_MS: 10 * 1000, // Проверка каждые 10 секунд
};

// Конвертация системных дней в реальные миллисекунды
function systemDaysToMs(days) {
  return days * TIME_SCALE.MS_PER_DAY;
}

// Конвертация реальных миллисекунд в системные дни
function msToSystemDays(ms) {
  return ms / TIME_SCALE.MS_PER_DAY;
}

class MaintenanceScheduler {
  constructor() {
    this.checkInterval = null;
    this.intervalMs = TIME_SCALE.CHECK_INTERVAL_MS;
  }

  // Запуск планировщика
  start() {
    console.log('🔄 Запуск планировщика технического обслуживания...');
    
    // Первичная проверка при запуске
    this.checkAndScheduleMaintenance();
    
    // Установка периодической проверки
    this.checkInterval = setInterval(() => {
      this.checkAndScheduleMaintenance();
    }, this.intervalMs);
    
    console.log(`✅ Планировщик запущен (проверка каждые ${this.intervalMs / 60000} минут)`);
  }

  // Остановка планировщика
  stop() {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
      console.log('🛑 Планировщик остановлен');
    }
  }

  // Проверка оборудования на необходимость ТО
  // Новая логика:
  // 1. Когда наступает nextMaintenanceDate - статус меняется на "Техническое обслуживание"
  // 2. Создается задача для супер-техника
  // 3. Если в течение 5 дней не завершили - статус "Списано"
  async checkAndScheduleMaintenance() {
    try {
      const now = new Date();
      
      // 1. Проверяем оборудование у которого СЕГОДНЯ nextMaintenanceDate
      // Меняем статус на "Техническое обслуживание" и создаем задачу супер-техникому
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      
      const equipmentForMaintenance = await Equipment.find({
        nextMaintenanceDate: { $lte: now },
        status: { $in: ['В работе'] },
        statusLockedByAdmin: { $ne: true }  // НЕ трогаем заблокированное админом
      });
      
      for (const equipment of equipmentForMaintenance) {
        // Меняем статус на "Техническое обслуживание"
        if (equipment.status !== 'Техническое обслуживание') {
          equipment.status = 'Техническое обслуживание';
          equipment.logs.push({
            timestamp: new Date(),
            level: 'warning',
            source: 'scheduler',
            eventType: 'maintenance_required',
            message: `Истек срок ТО. Оборудование переведено на техническое обслуживание.`,
            statusAfter: 'Техническое обслуживание'
          });
          await equipment.save();
          console.log(`   🔧 Оборудование переведено на ТО: ${equipment.name} (${equipment.inventoryNumber})`);
        }
        
        // Создаем задачу для супер-техника (если еще нет)
        await this.createSuperTechnicianTask(equipment);
      }
      
      // 2. Проверяем просроченные ТО (5 дней на выполнение)
      await this.checkOverdueMaintenance(5);

    } catch (error) {
      console.error('❌ Ошибка в планировщике ТО:', error);
    }
  }
  
  // Создание запроса на ТО (за 10 дней)
  async createMaintenanceRequest(equipment) {
    try {
      // Проверяем нет ли уже запроса
      const existingRequest = await MaintenanceRequest.findOne({
        equipment: equipment._id,
        status: { $in: ['Ожидает одобрения', 'Одобрено', 'В процессе'] }
      });
      
      if (existingRequest) return;
      
      const daysUntilMaintenance = Math.ceil(
        (equipment.nextMaintenanceDate - new Date()) / TIME_SCALE.MS_PER_DAY
      );
      
      const request = new MaintenanceRequest({
        equipment: equipment._id,
        type: 'Техническое обслуживание',
        status: 'Ожидает одобрения',
        estimatedCost: Math.floor(Math.random() * 5000) + 1000,
        description: `Требуется ТО для ${equipment.name} через ${daysUntilMaintenance} дней. Оборудование: ${equipment.inventoryNumber}. У вас 3 дня на одобрение.`,
        requestedBy: null
      });
      
      await request.save();
      console.log(`   📋 Создан запрос на ТО (за 10 дней): ${equipment.name}`);
      
    } catch (error) {
      console.error(`   ❌ Ошибка создания запроса:`, error.message);
    }
  }
  
  // Начало обслуживания (когда ≤7 дней и одобрено)
  async startMaintenance(request) {
    try {
      const equipment = await Equipment.findById(request.equipment._id || request.equipment);
      if (!equipment || equipment.status !== 'В работе') return;
      
      equipment.status = 'Техническое обслуживание';
      equipment.logs.push({
        timestamp: new Date(),
        level: 'warning',
        source: 'scheduler',
        eventType: 'maintenance_started',
        message: `ТО начато. Одобрено менеджером. Назначен техник: ${request.assignedTo?.fullName || 'не назначен'}`,
        statusAfter: 'Техническое обслуживание'
      });
      await equipment.save();
      
      // Обновляем запрос
      request.status = 'В процессе';
      request.startedAt = new Date();
      await request.save();
      
      console.log(`   🔧 ТО начато: ${equipment.name}`);
      
    } catch (error) {
      console.error(`   ❌ Ошибка начала ТО:`, error.message);
    }
  }
  
  // Создание запроса на ТО для супер-техника
  async createSuperTechnicianTask(equipment) {
    try {
      // Проверяем нет ли уже активного запроса
      const existingRequest = await MaintenanceRequest.findOne({
        equipment: equipment._id,
        status: { $in: ['Ожидает одобрения', 'Одобрено', 'В процессе'] }
      });

      if (existingRequest) {
        console.log(`   ℹ️ Запрос на ТО уже существует: ${equipment.name}`);
        return;
      }

      // Создаём запрос без суммы и без техника — супер-техник заполнит
      const request = new MaintenanceRequest({
        equipment: equipment._id,
        type: 'Техническое обслуживание',
        status: 'Ожидает одобрения',
        estimatedCost: 0,
        description: `ТО оборудования ${equipment.name} (${equipment.inventoryNumber}). Супер-техник должен назначить техника и сумму.`,
        requestedBy: null,
        assignedTo: null
      });

      await request.save();
      console.log(`   ✅ Создан запрос на ТО для супер-техника: ${equipment.name}`);

    } catch (error) {
      console.error(`   ❌ Ошибка создания запроса:`, error.message);
    }
  }
  
  // Проверка просроченных ТО (5 дней на выполнение)
  async checkOverdueMaintenance(daysToOverdue = 5) {
    try {
      const now = new Date();
      const fiveDaysAgo = new Date(now.getTime() - (daysToOverdue * TIME_SCALE.MS_PER_DAY));
      
      // Находим оборудование на ТО которое началось более 5 дней назад
      // НЕ трогаем заблокированное админом!
      const overdueEquipment = await Equipment.find({
        status: 'Техническое обслуживание',
        lastMaintenanceDate: { $lt: fiveDaysAgo },
        statusLockedByAdmin: { $ne: true }  // НЕ трогаем заблокированное
      });
      
      for (const equipment of overdueEquipment) {
        // Проверяем есть ли активные задачи
        const activeTasks = await TechnicianTask.find({
          equipmentId: equipment._id,
          status: { $in: ['pending', 'in_progress'] }
        });
        
        // Если задач нет ИЛИ они все просрочены - списываем
        if (activeTasks.length === 0 || activeTasks.every(t => t.dueDate < now)) {
          equipment.status = 'Списано';
          equipment.logs.push({
            timestamp: now,
            level: 'error',
            source: 'scheduler',
            eventType: 'equipment_written_off',
            message: `Оборудование списано: ТО не выполнено в течение ${daysToOverdue} дней.`,
            statusAfter: 'Списано'
          });
          await equipment.save();
          
          console.log(`   ⏰ Оборудование СПИСАНО: ${equipment.name} (${equipment.inventoryNumber}) - ТО не выполнено за ${daysToOverdue} дней`);
        }
      }
    } catch (error) {
      console.error(`   ❌ Ошибка проверки просроченных ТО:`, error.message);
    }
  }
  
  // Старая функция удалена - больше не используется

  // Автоматическое создание запроса на ТО и смена статуса
  async scheduleEquipmentMaintenance(equipment) {
    try {
      const now = new Date();
      const daysOverdue = Math.floor((now - equipment.nextMaintenanceDate) / TIME_SCALE.MS_PER_DAY);
      
      // Проверяем нет ли уже активного запроса
      const existingRequest = await MaintenanceRequest.findOne({
        equipment: equipment._id,
        status: { $in: ['Ожидает одобрения', 'Одобрено', 'В процессе'] }
      });
      
      if (existingRequest) {
        console.log(`   ℹ️ Запрос на ТО уже существует для ${equipment.name}`);
        // Меняем статус даже если запрос уже есть
        if (equipment.status !== 'Техническое обслуживание') {
          equipment.status = 'Техническое обслуживание';
          await equipment.save();
          console.log(`   ⚠️ Статус изменён на "Техническое обслуживание": ${equipment.name}`);
        }
        return;
      }
      
      // Создаём запрос на обслуживание для менеджера
      const estimatedCost = Math.floor(Math.random() * 5000) + 1000; // Случайная сумма 1000-6000
      
      const request = new MaintenanceRequest({
        equipment: equipment._id,
        type: 'Техническое обслуживание',
        status: 'Ожидает одобрения',
        estimatedCost,
        description: daysOverdue > 0 
          ? `Требуется ТО для ${equipment.name}. Просрочка: ${daysOverdue} дней. Оборудование: ${equipment.inventoryNumber}`
          : `Требуется ТО для ${equipment.name}. Запланировано на сегодня. Оборудование: ${equipment.inventoryNumber}`,
        requestedBy: null // Системный запрос
      });
      
      await request.save();
      
      // Меняем статус оборудования на "Техническое обслуживание"
      equipment.status = 'Техническое обслуживание';
      equipment.logs.push({
        timestamp: now,
        level: 'warning',
        source: 'scheduler',
        eventType: 'maintenance_request_created',
        message: `Создан запрос на ТО для менеджера. Сумма: ${estimatedCost} ₽. Статус изменён на ТО.`,
        statusAfter: 'Техническое обслуживание'
      });
      
      await equipment.save();
      console.log(`   📋 Создан запрос на ТО для ${equipment.name} (${equipment.inventoryNumber}). Сумма: ${estimatedCost} ₽`);
      console.log(`   ⚠️ Статус изменён на "Техническое обслуживание": ${equipment.name}`);
      
    } catch (error) {
      console.error(`   ❌ Ошибка создания запроса ТО для ${equipment.name}:`, error.message);
    }
  }

  // Создание записи обслуживания
  async createMaintenanceRecord(equipment) {
    try {
      // Проверяем, нет ли уже запланированной записи
      const existingMaintenance = await Maintenance.findOne({
        equipment: equipment._id,
        status: { $in: ['Запланировано', 'В процессе'] },
        type: 'Техническое обслуживание'
      });

      if (existingMaintenance) {
        console.log(`   ℹ️ Запись ТО уже существует для ${equipment.name} (${equipment.inventoryNumber})`);
        return;
      }

      // Определяем приоритет на основе просрочки
      const now = new Date();
      const isOverdue = equipment.nextMaintenanceDate < now;
      const daysOverdue = isOverdue 
        ? Math.floor((now - equipment.nextMaintenanceDate) / (1000 * 60 * 60 * 24))
        : 0;

      // Создаём новую запись обслуживания
      const maintenance = new Maintenance({
        equipment: equipment._id,
        type: 'Техническое обслуживание',
        startDate: isOverdue ? now : equipment.nextMaintenanceDate,
        status: isOverdue ? 'В процессе' : 'Запланировано',
        description: isOverdue 
          ? `Просроченное ТО (на ${daysOverdue} дней). Требуется немедленное обслуживание.`
          : `Плановое техническое обслуживание. Интервал: ${equipment.maintenanceInterval || 30} дней.`,
        performedBy: 'Не назначен',
        cost: 0
      });

      await maintenance.save();

      // Если просрочено - обновляем статус оборудования
      if (isOverdue) {
        await Equipment.findByIdAndUpdate(equipment._id, {
          status: 'Техническое обслуживание',
          $push: {
            logs: {
              timestamp: now,
              level: 'warning',
              source: 'scheduler',
              eventType: 'maintenance_overdue',
              message: `Автоматическое создание записи просроченного ТО. Просрочка: ${daysOverdue} дней.`,
              statusAfter: 'Техническое обслуживание'
            }
          }
        });
        console.log(`   ⚠️ Создана запись ПРОСРОЧЕННОГО ТО для ${equipment.name} (${equipment.inventoryNumber})`);
      } else {
        console.log(`   ✅ Создана запись планового ТО для ${equipment.name} (${equipment.inventoryNumber})`);
      }

    } catch (error) {
      console.error(`   ❌ Ошибка создания записи ТО для ${equipment.name}:`, error.message);
    }
  }

  // Обновление статуса просроченного оборудования
  async updateOverdueEquipmentStatus() {
    try {
      const now = new Date();
      
      // Находим оборудование с просроченным ТО без активных записей
      // НЕ трогаем заблокированное админом!
      const overdueEquipment = await Equipment.find({
        nextMaintenanceDate: { $lt: new Date(now.getTime() - 24 * 60 * 60 * 1000) }, // Просрочено более чем на 1 день
        status: { $nin: ['Списано', 'На ремонте', 'Техническое обслуживание'] },
        statusLockedByAdmin: { $ne: true }  // НЕ трогаем заблокированное
      });

      for (const equipment of overdueEquipment) {
        // Проверяем, есть ли активная запись обслуживания
        const activeMaintenance = await Maintenance.findOne({
          equipment: equipment._id,
          status: { $in: ['Запланировано', 'В процессе'] }
        });

        if (!activeMaintenance) {
          await Equipment.findByIdAndUpdate(equipment._id, {
            status: 'Техническое обслуживание'
          });
          console.log(`   ⚠️ Статус оборудования изменён на "Техническое обслуживание": ${equipment.name}`);
        }
      }

    } catch (error) {
      console.error('❌ Ошибка обновления статуса просроченного оборудования:', error);
    }
  }

  // Получение статистики по обслуживанию
  async getMaintenanceStats() {
    try {
      const now = new Date();
      
      // Используем масштаб времени: 7 системных дней = 7 минут реального времени
      const upcomingThreshold = new Date(now.getTime() + (7 * TIME_SCALE.MS_PER_DAY));
      
      const stats = {
        // Просрочено: оборудование с просроченным ТО, но ещё не переведённое на ТО
        // (только "В работе" - "На ремонте" не считается просроченным!)
        overdue: await Equipment.countDocuments({
          nextMaintenanceDate: { $lt: now },
          status: 'В работе'
        }),
        // Ближайшее ТО: в ближайшие 7 системных дней (7 минут), статус "В работе"
        upcoming: await Equipment.countDocuments({
          nextMaintenanceDate: { 
            $gte: now, 
            $lte: upcomingThreshold
          },
          status: 'В работе'
        }),
        // На обслуживании
        inMaintenance: await Equipment.countDocuments({
          status: 'Техническое обслуживание'
        }),
        // На ремонте (отдельно!)
        onRepair: await Equipment.countDocuments({
          status: 'На ремонте'
        }),
        pendingTasks: 0 // Записи создаются только вручную
      };

      return stats;

    } catch (error) {
      console.error('❌ Ошибка получения статистики ТО:', error);
      return null;
    }
  }
}

// Создаём singleton экземпляр
const scheduler = new MaintenanceScheduler();

module.exports = scheduler;

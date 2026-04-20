const amqp = require('amqplib');
const Equipment = require('./models/Equipment');
const RepairRequest = require('./models/RepairRequest');
const MaintenanceRequest = require('./models/MaintenanceRequest');
const TechnicianTask = require('./models/TechnicianTask');

const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672';
const RABBITMQ_QUEUE = process.env.RABBITMQ_QUEUE || 'equipment_events';

async function handleEquipmentEvent(event) {
  const {
    inventoryNumber,
    eventType,
    state,
    status,
    message,
    level = 'info',
    payload,
    timestamp,
    partId,
    partName
  } = event;

  if (!inventoryNumber) {
    console.warn('[RabbitMQ] Пропущено сообщение без inventoryNumber', event);
    return;
  }

  const equipment = await Equipment.findOne({ inventoryNumber });

  if (!equipment) {
    console.warn(`[RabbitMQ] Оборудование с инв. номером ${inventoryNumber} не найдено`);
    return;
  }

  let newStatus = equipment.status;

  // Обработка запроса на ТО детали (только для супер-техника)
  if (eventType === 'PART_MAINTENANCE_NEEDED') {
    console.log(`[RabbitMQ] Получено сообщение о ТО детали для: ${inventoryNumber}`);
    
    if (partName) {
      // Находим деталь по названию
      const part = equipment.assemblyParts.find(p => p.name === partName);
      
      if (part) {
        // МЕНЯЕМ СТАТУС ДЕТАЛИ НА "ТО"
        part.status = 'ТО';
        console.log(`[RabbitMQ] ✅ Статус детали ${partName} изменён на "ТО"`);
        
        // СОЗДАЁМ ЗАДАЧУ ТОЛЬКО ДЛЯ СУПЕР-ТЕХНИКА
        const existingTask = await TechnicianTask.findOne({
          equipmentId: equipment._id,
          partId: part._id.toString(),
          status: { $in: ['pending', 'in_progress'] }
        });
        
        if (!existingTask) {
          const task = new TechnicianTask({
            equipmentId: equipment._id,
            partId: part._id.toString(),
            partName: partName,
            equipmentName: equipment.name,
            inventoryNumber: equipment.inventoryNumber,
            description: `ТО части ${partName} оборудования ${equipment.name} (${inventoryNumber}).`,
            dueDate: new Date(),
            priority: 'medium',
            superTechnicianOnly: true
          });
          
          await task.save();
          console.log(`[RabbitMQ] ✅ Создана задача для супер-техника: ТО части ${partName}`);
        } else {
          console.log(`[RabbitMQ] ℹ️ Задача для супер-техника уже существует`);
        }
      } else {
        console.log(`[RabbitMQ] ⚠️ Деталь с названием "${partName}" не найдена`);
      }
    }
  }
  
  // Обработка поломки детали через RabbitMQ
  if (eventType === 'PART_FAILURE') {
    console.log(`\n🔴 [RabbitMQ] ПОЛУЧЕНО СООБЩЕНИЕ О ПОЛОМКЕ`);
    console.log(`   Оборудование: ${inventoryNumber}`);
    console.log(`   Деталь: ${partName || 'Не указана'}`);
    console.log(`   Текущий статус: ${equipment.status}`);
    
    // 1. МЕНЯЕМ СТАТУС ОБОРУДОВАНИЯ НА "НА РЕМОНТЕ"
    if (equipment.status !== 'Списано') {
      equipment.status = 'На ремонте';
      console.log(`   ✅ СТАТУС ОБОРУДОВАНИЯ ИЗМЕНЁН: "${equipment.status}"`);
    }
    
    // 2. ЕСЛИ ЕСТЬ partName, ищем деталь и меняем её статус
    if (partName) {
      const part = equipment.assemblyParts.find(p => p.name === partName);
      
      if (part) {
        part.status = 'Сломана';
        console.log(`   ✅ Статус детали "${partName}" изменён на "Сломана"`);
        
        // Добавляем в faultyParts если ещё нет
        const existsInFaulty = equipment.faultyParts.some(fp => 
          fp.partId === part._id.toString() && fp.isActive
        );
        
        if (!existsInFaulty) {
          equipment.faultyParts.push({
            partId: part._id.toString(),
            partName: partName,
            reportedAt: new Date(),
            isActive: true
          });
          console.log(`   ✅ Деталь добавлена в неисправные`);
        }
      } else {
        console.log(`   ⚠️ Деталь "${partName}" не найдена в assemblyParts`);
      }
    }
    
    // 3. СОЗДАЁМ УВЕДОМЛЕНИЕ ДЛЯ АДМИНИСТРАТОРА
    try {
      const Notification = require('./models/Notification');
      
      const notification = new Notification({
        title: '🚨 Поломка оборудования',
        message: `Оборудование "${equipment.name}" (${inventoryNumber}) переведено в статус "На ремонте". ${partName ? `Сломана деталь: ${partName}.` : ''}`,
        type: 'error',
        priority: 'critical',
        recipientRole: 'admin',
        equipment: equipment._id,
        data: {
          notificationType: 'equipment_breakdown',
          inventoryNumber: inventoryNumber,
          equipmentId: equipment._id,
          equipmentName: equipment.name,
          partName: partName,
          eventType: 'PART_FAILURE',
          timestamp: new Date().toISOString()
        }
      });
      
      await notification.save();
      console.log(`   ✅ Создано уведомление для администратора`);
      console.log(`      Заголовок: "${notification.title}"`);
      console.log(`      Сообщение: "${notification.message}"`);
    } catch (notificationError) {
      console.error(`   ❌ Ошибка создания уведомления:`, notificationError.message);
    }
    
    // 4. ДОБАВЛЯЕМ ЗАПИСЬ В ЖУРНАЛ СОБЫТИЙ ОБОРУДОВАНИЯ
    equipment.logs.push({
      timestamp: new Date(),
      level: 'error',
      source: 'rabbitmq',
      eventType: 'PART_FAILURE',
      message: `Получено сообщение о поломке из RabbitMQ. ${partName ? `Деталь: ${partName}` : ''}`,
      statusAfter: equipment.status,
      payload: event
    });
    
    // 5. СОХРАНЯЕМ ВСЕ ИЗМЕНЕНИЯ
    await equipment.save();
    
    console.log(`   ✅ Оборудование сохранено с обновлениями\n`);
    return; // Выходим чтобы не выполнять остальную логику
  }
  
  // Обработка завершения ремонта
  else if (eventType === 'REPAIR_COMPLETED') {
    // Помечаем все активные поломки как исправленные
    equipment.faultyParts.forEach(fp => {
      if (fp.isActive) {
        fp.isActive = false;
        fp.repairedAt = timestamp ? new Date(timestamp) : new Date();
      }
    });
    newStatus = 'В работе';
    console.log(`[RabbitMQ] Ремонт оборудования ${inventoryNumber} завершён, все детали исправны`);
  }
  
  // Обработка ремонта конкретной детали
  else if (eventType === 'PART_REPAIRED' && partId) {
    const fault = equipment.faultyParts.find(fp => fp.partId === partId && fp.isActive);
    if (fault) {
      fault.isActive = false;
      fault.repairedAt = timestamp ? new Date(timestamp) : new Date();
      console.log(`[RabbitMQ] Деталь ${partName || partId} оборудования ${inventoryNumber} отремонтирована`);
    }
    // Если больше нет активных поломок, меняем статус
    const hasActiveFaults = equipment.faultyParts.some(fp => fp.isActive);
    if (!hasActiveFaults) {
      newStatus = 'В работе';
    }
  }

  // Обработка запроса на ТО через RabbitMQ (workflow с менеджером)
  else if (eventType === 'MAINTENANCE_REQUIRED' || eventType === 'SCHEDULE_MAINTENANCE') {
    console.log(`[RabbitMQ] Получено сообщение о запросе на ТО для: ${inventoryNumber}`);
    
    // МЕНЯЕМ СТАТУС ОБОРУДОВАНИЯ НА "Техническое обслуживание"
    newStatus = 'Техническое обслуживание';
    console.log(`[RabbitMQ] Оборудование ${inventoryNumber} переведено на техническое обслуживание`);
    
    // Проверяем нет ли уже активного запроса
    const existingRequest = await MaintenanceRequest.findOne({
      equipment: equipment._id,
      status: { $in: ['Ожидает одобрения', 'Одобрено', 'В процессе'] }
    });
    
    if (!existingRequest) {
      // СОЗДАЁМ ЗАПРОС НА ТО (виден только менеджеру и супер-техникому)
      const request = new MaintenanceRequest({
        equipment: equipment._id,
        type: 'Техническое обслуживание',
        status: 'Ожидает одобрения',
        estimatedCost: 0, // Супер-техник укажет сумму
        description: `Требуется ТО для ${equipment.name} (${inventoryNumber}). Требуется назначение ответственного и согласование бюджета.`,
        requestedBy: null, // Системный запрос
        assignedTo: null, // Супер-техник выберет техника
        visibleToTechnicianAt: null // Техник не видит пока менеджер не одобрит
      });
      
      await request.save();
      console.log(`[RabbitMQ] ✅ Создан запрос на ТО для ${inventoryNumber} (ожидает супер-техника)`);
    } else {
      console.log(`[RabbitMQ] ℹ️ Запрос на ТО для ${inventoryNumber} уже существует`);
    }
  }
  
  // Обработка запроса на ТО через RabbitMQ (workflow с менеджером)
  else if (eventType === 'MAINTENANCE_REQUEST_NEEDED') {
    // Проверяем нет ли уже активного запроса
    const existingRequest = await MaintenanceRequest.findOne({
      equipment: equipment._id,
      status: { $in: ['Ожидает одобрения', 'Одобрено', 'В процессе'] }
    });
    
    if (!existingRequest) {
      const request = new MaintenanceRequest({
        equipment: equipment._id,
        type: 'Техническое обслуживание',
        status: 'Ожидает одобрения',
        estimatedCost: Math.floor(Math.random() * 5000) + 1000,
        description: `Требуется ТО для ${equipment.name}. Оборудование: ${inventoryNumber}. Запрошено через RabbitMQ.`,
        requestedBy: null, // Системный запрос
        visibleToTechnicianAt: null // Техник не видит пока менеджер не одобрит и не наступит срок
      });
      
      await request.save();
      console.log(`[RabbitMQ] Создан запрос на ТО для ${inventoryNumber} (через RabbitMQ)`);
    } else {
      console.log(`[RabbitMQ] Запрос на ТО для ${inventoryNumber} уже существует`);
    }
  }
  
  // Обработка стандартных состояний
  else if (status) {
    newStatus = status;
  } else if (state) {
    switch (state) {
      case 'OK':
        newStatus = 'В работе';
        break;
      case 'MAINTENANCE_REQUIRED':
        // Только если оборудование в работе
        if (equipment.status === 'В работе') {
          newStatus = 'Техническое обслуживание';
        }
        break;
      case 'FAULT':
        // Только если оборудование в работе!
        if (equipment.status === 'В работе') {
          newStatus = 'На ремонте';
        }
        break;
      case 'OUT_OF_SERVICE':
        newStatus = 'Списано';
        break;
      default:
        break;
    }
  }

  // Применяем новый статус (кроме PART_FAILURE - он уже сохранён)
  if (eventType !== 'PART_FAILURE') {
    equipment.status = newStatus;
    
    // Добавляем запись в журнал и сохраняем для всех остальных событий
    equipment.logs.push({
      timestamp: timestamp ? new Date(timestamp) : new Date(),
      level,
      source: 'rabbitmq',
      eventType: eventType || state || 'unknown',
      message: message || '',
      statusAfter: newStatus,
      payload: payload || event
    });
    
    await equipment.save();
    
    console.log(
      `[RabbitMQ] Обновлено оборудование ${inventoryNumber}: статус -> ${newStatus}`
    );
  }
}

async function startRabbitmqListener() {
  try {
    const connection = await amqp.connect(RABBITMQ_URL);
    const channel = await connection.createChannel();

    await channel.assertQueue(RABBITMQ_QUEUE, {
      durable: true
    });

    console.log(
      `📥 Ожидание сообщений из RabbitMQ (${RABBITMQ_URL}), очередь "${RABBITMQ_QUEUE}"`
    );

    channel.consume(
      RABBITMQ_QUEUE,
      async (msg) => {
        if (!msg) return;
        try {
          const content = msg.content.toString();
          const data = JSON.parse(content);
          await handleEquipmentEvent(data);
          channel.ack(msg);
        } catch (error) {
          console.error('[RabbitMQ] Ошибка обработки сообщения:', error.message);
          channel.nack(msg, false, false);
        }
      },
      {
        noAck: false
      }
    );
  } catch (error) {
    console.error('[RabbitMQ] Не удалось подключиться к брокеру:', error.message);
    console.error(
      'Убедитесь, что RabbitMQ запущен и доступен по адресу',
      RABBITMQ_URL
    );
  }
}

module.exports = {
  startRabbitmqListener
};


const amqp = require('amqplib');

const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672';
const RABBITMQ_QUEUE = process.env.RABBITMQ_QUEUE || 'equipment_events';

/**
 * Отправка уведомления о ремонте в RabbitMQ
 * @param {Object} data - Данные о ремонте
 * @param {string} data.inventoryNumber - Инвентарный номер оборудования
 * @param {string} data.equipmentName - Название оборудования
 * @param {string} data.partId - ID отремонтированной детали
 * @param {string} data.partName - Название отремонтированной детали
 * @param {string} data.repairType - Тип ремонта ('PART_REPAIRED' или 'REPAIR_COMPLETED')
 * @param {string} data.repairedBy - Кто выполнил ремонт
 * @param {Date} data.timestamp - Время ремонта
 */
async function sendRepairNotification(data) {
  let connection;
  try {
    connection = await amqp.connect(RABBITMQ_URL);
    const channel = await connection.createChannel();

    await channel.assertQueue(RABBITMQ_QUEUE, {
      durable: true
    });

    const message = {
      inventoryNumber: data.inventoryNumber,
      eventType: data.repairType, // 'PART_REPAIRED' или 'REPAIR_COMPLETED'
      partId: data.partId,
      partName: data.partName,
      message: data.repairType === 'REPAIR_COMPLETED' 
        ? `Ремонт оборудования ${data.equipmentName} завершён техником ${data.repairedBy}`
        : `Деталь ${data.partName} отремонтирована техником ${data.repairedBy}`,
      repairedBy: data.repairedBy,
      timestamp: data.timestamp || new Date(),
      level: 'info',
      payload: {
        equipmentName: data.equipmentName,
        repairType: data.repairType
      }
    };

    channel.sendToQueue(
      RABBITMQ_QUEUE,
      Buffer.from(JSON.stringify(message)),
      { persistent: true }
    );

    console.log(`[RabbitMQ] Отправлено уведомление о ремонте: ${data.repairType} для ${data.inventoryNumber}`);

    await channel.close();
  } catch (error) {
    console.error('[RabbitMQ] Ошибка отправки сообщения:', error.message);
    throw error;
  } finally {
    if (connection) {
      await connection.close();
    }
  }
}

/**
 * Отправка сообщения о поломке детали (для имитации)
 * @param {Object} data - Данные о поломке
 */
async function sendFaultNotification(data) {
  let connection;
  try {
    connection = await amqp.connect(RABBITMQ_URL);
    const channel = await connection.createChannel();

    await channel.assertQueue(RABBITMQ_QUEUE, {
      durable: true
    });

    const message = {
      inventoryNumber: data.inventoryNumber,
      eventType: data.faultType || 'PART_FAILURE', // 'PART_FAILURE' или 'PART_CHECK_REQUIRED'
      partId: data.partId,
      partName: data.partName,
      message: `Обнаружена неисправность детали ${data.partName} на оборудовании ${data.equipmentName}`,
      timestamp: data.timestamp || new Date(),
      level: 'warning',
      payload: {
        equipmentName: data.equipmentName,
        faultDescription: data.faultDescription
      }
    };

    channel.sendToQueue(
      RABBITMQ_QUEUE,
      Buffer.from(JSON.stringify(message)),
      { persistent: true }
    );

    console.log(`[RabbitMQ] Отправлено уведомление о поломке: ${data.partId} для ${data.inventoryNumber}`);

    await channel.close();
  } catch (error) {
    console.error('[RabbitMQ] Ошибка отправки сообщения:', error.message);
    throw error;
  } finally {
    if (connection) {
      await connection.close();
    }
  }
}

module.exports = {
  sendRepairNotification,
  sendFaultNotification
};

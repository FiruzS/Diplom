const amqp = require('amqplib');

class RabbitMQService {
  constructor() {
    this.connection = null;
    this.channel = null;
    this.RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost:5672';
    this.RABBITMQ_QUEUE = process.env.RABBITMQ_QUEUE || 'equipment_events';
    this.isConnected = false;
  }

  async connect() {
    try {
      this.connection = await amqp.connect(this.RABBITMQ_URL);
      this.channel = await this.connection.createChannel();
      
      await this.channel.assertQueue(this.RABBITMQ_QUEUE, {
        durable: true
      });
      
      console.log(`📤 Подключение к RabbitMQ установлено (${this.RABBITMQ_URL}), очередь "${this.RABBITMQ_QUEUE}"`);
      this.isConnected = true;
      
      // Закрываем подключение при завершении работы
      process.once('SIGINT', async () => {
        await this.close();
      });
    } catch (error) {
      console.error('[RabbitMQ Service] Ошибка подключения:', error.message);
      this.isConnected = false;
    }
  }

  async sendFailureMessage(inventoryNumber, equipmentName) {
    if (!this.isConnected || !this.channel) {
      throw new Error('Нет подключения к RabbitMQ');
    }

    const message = {
      inventoryNumber,
      eventType: 'PART_FAILURE',
      partId: `part_${Date.now()}`,
      partName: 'Unknown Part',
      timestamp: new Date().toISOString(),
      message: `Администратор сообщил о поломке оборудования ${equipmentName}`
    };

    this.channel.sendToQueue(
      this.RABBITMQ_QUEUE,
      Buffer.from(JSON.stringify(message)),
      { persistent: true }
    );

    return { message: 'Сообщение о поломке отправлено в RabbitMQ', equipment: equipmentName };
  }

  async close() {
    if (this.channel) {
      await this.channel.close();
    }
    if (this.connection) {
      await this.connection.close();
    }
    this.isConnected = false;
    console.log('🔌 Подключение к RabbitMQ закрыто');
  }
}

module.exports = new RabbitMQService();
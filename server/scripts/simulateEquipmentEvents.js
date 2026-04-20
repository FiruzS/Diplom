const amqp = require('amqplib');
require('dotenv').config();

const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672';
const RABBITMQ_QUEUE = process.env.RABBITMQ_QUEUE || 'equipment_events';

const INVENTORY_NUMBERS = ['EQ-001', 'EQ-002', 'EQ-003'];

const STATES = [
  { state: 'OK', level: 'info', message: 'Оборудование работает в нормальном режиме' },
  {
    state: 'MAINTENANCE_REQUIRED',
    level: 'warning',
    message: 'Требуется плановое техническое обслуживание'
  },
  { state: 'FAULT', level: 'error', message: 'Обнаружена неисправность оборудования' }
];

function getRandomItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

async function sendRandomEvent(channel) {
  const inventoryNumber = getRandomItem(INVENTORY_NUMBERS);
  const { state, level, message } = getRandomItem(STATES);

  const payload = {
    temperature: 60 + Math.random() * 50,
    vibration: Math.random() * 10,
    pressure: 5 + Math.random() * 3
  };

  const event = {
    inventoryNumber,
    eventType: 'telemetry',
    state,
    level,
    message,
    timestamp: new Date().toISOString(),
    payload
  };

  const buffer = Buffer.from(JSON.stringify(event));

  channel.sendToQueue(RABBITMQ_QUEUE, buffer, { persistent: true });

  console.log('[Simulator] Отправлено сообщение:', event);
}

async function startSimulator() {
  try {
    const connection = await amqp.connect(RABBITMQ_URL);
    const channel = await connection.createChannel();

    await channel.assertQueue(RABBITMQ_QUEUE, { durable: true });

    console.log(
      `🚚 Симулятор оборудования запущен. Отправка сообщений в очередь "${RABBITMQ_QUEUE}" каждые 5 секунд.`
    );

    setInterval(() => {
      sendRandomEvent(channel).catch((err) =>
        console.error('[Simulator] Ошибка отправки события:', err.message)
      );
    }, 5000);
  } catch (error) {
    console.error('[Simulator] Не удалось подключиться к RabbitMQ:', error.message);
  }
}

startSimulator();


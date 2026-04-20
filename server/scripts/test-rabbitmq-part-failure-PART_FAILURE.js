const amqp = require('amqplib');
const mongoose = require('mongoose');

// Подключение к MongoDB
mongoose.connect('mongodb://localhost:27017/equipment_db')
  .then(() => console.log('✅ Подключено к MongoDB'))
  .catch(err => {
    console.error('❌ Ошибка подключения к MongoDB:', err.message);
    process.exit(1);
  });

const RABBITMQ_URL = 'amqp://guest:guest@localhost:5672';
const RABBITMQ_QUEUE = 'equipment_events';

async function sendPartFailureEvent() {
  try {
    console.log('\n📤 Отправка события о ПОЛОМКЕ детали через RabbitMQ...\n');
    
    // Подключение к RabbitMQ
    const connection = await amqp.connect(RABBITMQ_URL);
    const channel = await connection.createChannel();
    
    await channel.assertQueue(RABBITMQ_QUEUE, { durable: true });
    
    // Тестовое событие о ПОЛОМКЕ детали
    const event = {
      inventoryNumber: 'EQ-002', // Инвентарный номер оборудования
      eventType: 'PART_FAILURE', // Тип события: ПОЛОМКА
      partName: '', // Будет заполнено автоматически (первая деталь)
      message: 'Обнаружена неисправность',
      level: 'warning',
      timestamp: new Date().toISOString()
    };
    
    // Получим реальную деталь из базы
    const Equipment = require('../models/Equipment');
    const equipment = await Equipment.findOne({ inventoryNumber: event.inventoryNumber });
    
    if (!equipment) {
      console.error(`❌ Оборудование с инв. номером ${event.inventoryNumber} не найдено!`);
      console.log('\n💡 Создайте оборудование с инвентарным номером EQ-002 или измените в скрипте');
      await connection.close();
      mongoose.disconnect();
      process.exit(1);
    }
    
    if (equipment.assemblyParts && equipment.assemblyParts.length > 0) {
      const firstPart = equipment.assemblyParts[0];
      event.partName = firstPart.name;
      
      console.log('📋 Информация об оборудовании:');
      console.log(`   Название: ${equipment.name}`);
      console.log(`   Инв. номер: ${equipment.inventoryNumber}`);
      console.log(`   Деталь: ${event.partName}`);
      console.log(`   Текущий статус оборудования: ${equipment.status}`);
    } else {
      console.error('❌ У оборудования нет деталей!');
      console.log('\n💡 Добавьте детали к оборудованию через интерфейс');
      await connection.close();
      mongoose.disconnect();
      process.exit(1);
    }
    
    // Отправляем событие
    channel.sendToQueue(RABBITMQ_QUEUE, Buffer.from(JSON.stringify(event)), {
      persistent: true
    });
    
    console.log('\n✅ Событие отправлено!');
    console.log('\n📊 Параметры события:');
    console.log(`   Тип: ${event.eventType}`);
    console.log(`   Оборудование: ${equipment.name} (${event.inventoryNumber})`);
    console.log(`   Деталь: ${event.partName}`);
    
    console.log('\n🔍 Проверьте результат:');
    console.log('   1. Статус оборудования должен измениться на "На ремонте" ✅');
    console.log('   2. Статус детали должен измениться на "ТО"');
    console.log('   3. Деталь должна выделяться красным цветом в таблице');
    console.log('   4. Должна создаться задача для супер-техника');
    console.log('   5. Задача должна быть видна ТОЛЬКО супер-технику');
    console.log('   6. Приоритет задачи: Средний\n');
    
    // Ждём немного чтобы сообщение обработалось
    setTimeout(async () => {
      await connection.close();
      mongoose.disconnect();
      console.log('✅ Готово!\n');
      process.exit(0);
    }, 2000);
    
  } catch (error) {
    console.error('\n❌ Ошибка:', error.message);
    console.error(error.stack);
    await mongoose.disconnect();
    process.exit(1);
  }
}

// Запуск
sendPartFailureEvent();

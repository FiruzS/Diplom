const amqp = require('amqplib');
const mongoose = require('mongoose');

console.log('\n🔍 ТЕСТИРОВАНИЕ RABBITMQ PART_FAILURE\n');

// Подключение к MongoDB
mongoose.connect('mongodb://localhost:27017/equipment_db')
  .then(() => console.log('✅ MongoDB подключён'))
  .catch(err => {
    console.error('❌ Ошибка подключения к MongoDB:', err.message);
    process.exit(1);
  });

const RABBITMQ_URL = 'amqp://guest:guest@localhost:5672';
const RABBITMQ_QUEUE = 'equipment_events';

async function testPartFailure() {
  try {
    // 1. Проверяем оборудование
    const Equipment = require('../models/Equipment');
    const equipment = await Equipment.findOne({ inventoryNumber: 'EQ-002' });
    
    if (!equipment) {
      console.error('❌ Оборудование EQ-002 не найдено!');
      process.exit(1);
    }
    
    console.log('📋 Оборудование найдено:');
    console.log(`   Название: ${equipment.name}`);
    console.log(`   Инв. номер: ${equipment.inventoryNumber}`);
    console.log(`   Текущий статус: ${equipment.status}`);
    console.log(`   Количество деталей: ${equipment.assemblyParts?.length || 0}`);
    
    if (equipment.assemblyParts && equipment.assemblyParts.length > 0) {
      console.log('\n📦 Детали оборудования:');
      equipment.assemblyParts.forEach((part, index) => {
        console.log(`   ${index + 1}. ${part.name} (статус: ${part.status})`);
      });
    }
    
    // 2. Подключаемся к RabbitMQ
    console.log('\n📤 Подключение к RabbitMQ...');
    const connection = await amqp.connect(RABBITMQ_URL);
    console.log('✅ RabbitMQ подключён');
    
    const channel = await connection.createChannel();
    await channel.assertQueue(RABBITMQ_QUEUE, { durable: true });
    console.log(`✅ Очередь "${RABBITMQ_QUEUE}" готова\n`);
    
    // 3. Отправляем событие ПОЛОМКИ
    const firstPart = equipment.assemblyParts[0]?.name || 'Шпиндельная головка';
    
    const event = {
      inventoryNumber: 'EQ-002',
      eventType: 'PART_FAILURE',
      partName: firstPart,
      message: 'Тестовая поломка',
      level: 'error',
      timestamp: new Date().toISOString()
    };
    
    console.log('📨 Отправка события:');
    console.log(JSON.stringify(event, null, 2));
    
    channel.sendToQueue(RABBITMQ_QUEUE, Buffer.from(JSON.stringify(event)), {
      persistent: true
    });
    
    console.log('\n✅ Событие отправлено в RabbitMQ!\n');
    
    // 4. Ждём обработки
    console.log('⏳ Ожидание обработки (3 секунды)...');
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    // 5. Проверяем результат
    console.log('\n🔍 Проверка результата...\n');
    const updatedEquipment = await Equipment.findOne({ inventoryNumber: 'EQ-002' });
    
    console.log('📊 Результаты:');
    console.log(`   Статус оборудования: ${updatedEquipment.status}`);
    console.log(`   Количество неисправных деталей: ${updatedEquipment.faultyParts?.filter(fp => fp.isActive).length || 0}`);
    
    if (updatedEquipment.assemblyParts && updatedEquipment.assemblyParts.length > 0) {
      console.log('\n   Статусы деталей:');
      updatedEquipment.assemblyParts.forEach((part, index) => {
        console.log(`      ${index + 1}. ${part.name}: ${part.status}`);
      });
    }
    
    if (updatedEquipment.faultyParts && updatedEquipment.faultyParts.length > 0) {
      console.log('\n   Неисправные детали:');
      updatedEquipment.faultyParts.filter(fp => fp.isActive).forEach((fault, index) => {
        console.log(`      ${index + 1}. ${fault.partName} (с: ${new Date(fault.reportedAt).toLocaleString('ru-RU')})`);
      });
    }
    
    // 6. Проверяем уведомления
    const Notification = require('../models/Notification');
    const notifications = await Notification.find({
      'data.inventoryNumber': 'EQ-002',
      'data.eventType': 'PART_FAILURE'
    }).sort({ createdAt: -1 }).limit(1);
    
    if (notifications.length > 0) {
      const notif = notifications[0];
      console.log('\n   ✅ Уведомление создано:');
      console.log(`      Заголовок: "${notif.title}"`);
      console.log(`      Сообщение: "${notif.message}"`);
      console.log(`      Тип: ${notif.type}`);
      console.log(`      Приоритет: ${notif.priority}`);
      console.log(`      Получатель: ${notif.recipientRole}`);
    } else {
      console.log('\n   ❌ Уведомление НЕ создано');
    }
    
    console.log('\n✅ Тестирование завершено\n');
    
    await connection.close();
    mongoose.disconnect();
    process.exit(0);
    
  } catch (error) {
    console.error('\n❌ Ошибка:', error.message);
    console.error(error.stack);
    await mongoose.disconnect();
    process.exit(1);
  }
}

testPartFailure();

/**
 * Тест отправки PART_FAILURE через RabbitMQ
 * 
 * Логика:
 * 1. Админ получает уведомление о поломке
 * 2. Статус оборудования меняется на "На ремонте"
 * 3. Статус детали меняется на "Сломана"
 * 4. В 3D модели деталь визуально выделяется
 */

const amqp = require('amqplib');
const mongoose = require('mongoose');
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const Equipment = require('../models/Equipment');
const Notification = require('../models/Notification');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/equipment_db';
const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672';
const QUEUE_NAME = 'equipment_events';

async function testPartFailure() {
  console.log('='.repeat(60));
  console.log('🧪 ТЕСТ: PART_FAILURE через RabbitMQ');
  console.log('='.repeat(60));
  
  try {
    // 1. Подключаемся к MongoDB
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Подключено к MongoDB');
    
    // 2. Проверяем оборудование ДО теста
    const inventoryNumber = 'EQ-001';
    const partName = 'Шпиндель';
    
    let equipment = await Equipment.findOne({ inventoryNumber });
    
    if (!equipment) {
      console.log('❌ Оборудование не найдено!');
      process.exit(1);
    }
    
    console.log('\n📊 СОСТОЯНИЕ ДО ТЕСТА:');
    console.log(`   Инвентарный номер: ${equipment.inventoryNumber}`);
    console.log(`   Название: ${equipment.name}`);
    console.log(`   Статус оборудования: ${equipment.status}`);
    
    const part = equipment.assemblyParts.find(p => p.name === partName);
    if (part) {
      console.log(`   Статус детали "${partName}": ${part.status || 'ОК'}`);
    } else {
      console.log(`   ⚠️ Деталь "${partName}" не найдена в assemblyParts`);
      console.log(`   Доступные детали: ${equipment.assemblyParts.map(p => p.name).join(', ') || 'нет'}`);
    }
    
    // Считаем уведомления для админа ДО теста
    const notificationsBefore = await Notification.countDocuments({
      recipientRole: 'admin',
      'data.notificationType': 'equipment_breakdown'
    });
    console.log(`   Уведомлений о поломке для админа: ${notificationsBefore}`);
    
    // 3. Отправляем сообщение в RabbitMQ
    console.log('\n📤 ОТПРАВКА СООБЩЕНИЯ В RABBITMQ...');
    
    const message = {
      inventoryNumber: inventoryNumber,
      eventType: 'PART_FAILURE',
      partName: partName
    };
    
    console.log('   Сообщение:', JSON.stringify(message, null, 2));
    
    const connection = await amqp.connect(RABBITMQ_URL);
    const channel = await connection.createChannel();
    await channel.assertQueue(QUEUE_NAME, { durable: true });
    
    channel.sendToQueue(
      QUEUE_NAME,
      Buffer.from(JSON.stringify(message)),
      { persistent: true }
    );
    
    console.log('   ✅ Сообщение отправлено!');
    
    await channel.close();
    await connection.close();
    
    // 4. Ждём обработки сервером
    console.log('\n⏳ Ожидание обработки сервером (3 секунды)...');
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    // 5. Проверяем результат ПОСЛЕ теста
    equipment = await Equipment.findOne({ inventoryNumber });
    
    console.log('\n📊 СОСТОЯНИЕ ПОСЛЕ ТЕСТА:');
    console.log(`   Статус оборудования: ${equipment.status}`);
    
    const partAfter = equipment.assemblyParts.find(p => p.name === partName);
    if (partAfter) {
      console.log(`   Статус детали "${partName}": ${partAfter.status}`);
    }
    
    // Проверяем уведомления
    const notificationsAfter = await Notification.countDocuments({
      recipientRole: 'admin',
      'data.notificationType': 'equipment_breakdown'
    });
    console.log(`   Уведомлений о поломке для админа: ${notificationsAfter}`);
    
    // Получаем последнее уведомление
    const lastNotification = await Notification.findOne({
      recipientRole: 'admin',
      'data.notificationType': 'equipment_breakdown'
    }).sort({ createdAt: -1 });
    
    if (lastNotification) {
      console.log('\n📬 ПОСЛЕДНЕЕ УВЕДОМЛЕНИЕ:');
      console.log(`   Заголовок: ${lastNotification.title}`);
      console.log(`   Сообщение: ${lastNotification.message}`);
      console.log(`   Тип: ${lastNotification.type}`);
      console.log(`   Приоритет: ${lastNotification.priority}`);
    }
    
    // 6. Проверяем результаты
    console.log('\n' + '='.repeat(60));
    console.log('📋 ИТОГИ ТЕСТА:');
    console.log('='.repeat(60));
    
    const statusOk = equipment.status === 'На ремонте';
    const partStatusOk = partAfter && partAfter.status === 'Сломана';
    const notificationOk = notificationsAfter > notificationsBefore;
    
    console.log(`   1. Статус оборудования = "На ремонте": ${statusOk ? '✅ ДА' : '❌ НЕТ'}`);
    console.log(`   2. Статус детали = "Сломана": ${partStatusOk ? '✅ ДА' : '❌ НЕТ'}`);
    console.log(`   3. Уведомление админу создано: ${notificationOk ? '✅ ДА' : '❌ НЕТ'}`);
    
    if (statusOk && partStatusOk && notificationOk) {
      console.log('\n🎉 ВСЕ ПРОВЕРКИ ПРОЙДЕНЫ!');
      console.log('\n📱 Теперь откройте браузер и проверьте:');
      console.log('   1. Страница 3D модели: http://localhost:3000/equipment/[ID]/3d');
      console.log('   2. Уведомления админа: http://localhost:3000/notifications');
    } else {
      console.log('\n⚠️ ЕСТЬ ПРОБЛЕМЫ!');
    }
    
  } catch (error) {
    console.error('❌ ОШИБКА:', error.message);
  } finally {
    await mongoose.disconnect();
    console.log('\n✅ Тест завершён');
    process.exit(0);
  }
}

testPartFailure();

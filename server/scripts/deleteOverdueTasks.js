const mongoose = require('mongoose');
const TechnicianTask = require('../models/TechnicianTask');

async function deleteOverdueTasks() {
  try {
    await mongoose.connect('mongodb://localhost:27017/equipment_db');
    console.log('✅ Подключено к MongoDB\n');

    // Находим все просроченные задачи
    const overdueTasks = await TechnicianTask.find({
      status: 'pending',
      dueDate: { $lt: new Date() }
    }).sort({ dueDate: 1 });

    console.log('📋 Найдено просроченных задач:', overdueTasks.length);
    console.log('\n=== СПИСОК ПРОСРОЧЕННЫХ ЗАДАЧ ===\n');

    overdueTasks.forEach((task, index) => {
      console.log(`${index + 1}. ID: ${task._id}`);
      console.log(`   Оборудование: ${task.equipmentName}`);
      console.log(`   Часть: ${task.partName}`);
      console.log(`   Инв. номер: ${task.inventoryNumber}`);
      console.log(`   Дата создания: ${new Date(task.createdAt).toLocaleDateString('ru-RU')}`);
      console.log(`   Просрочено с: ${new Date(task.dueDate).toLocaleDateString('ru-RU')}`);
      console.log('');
    });

    if (overdueTasks.length >= 2) {
      console.log('⚠️  Удаление первых двух просроченных задач...\n');
      
      // Удаляем первые две просроченные задачи
      const taskToDelete = overdueTasks.slice(0, 2);
      
      for (const task of taskToDelete) {
        await TechnicianTask.findByIdAndDelete(task._id);
        console.log(`❌ Удалена задача:`);
        console.log(`   Оборудование: ${task.equipmentName}`);
        console.log(`   Часть: ${task.partName}\n`);
      }

      console.log('✅ Готово! Удалено 2 просроченные задачи.');
    } else {
      console.log('ℹ️  Найдено меньше 2 просроченных задач. Ничего не удалено.');
    }

    await mongoose.connection.close();
    console.log('\n👋 Соединение закрыто');
  } catch (error) {
    console.error('❌ Ошибка:', error.message);
    process.exit(1);
  }
}

deleteOverdueTasks();

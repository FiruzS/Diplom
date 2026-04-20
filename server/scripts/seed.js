const mongoose = require('mongoose');
require('dotenv').config();

const Equipment = require('../models/Equipment');
const Category = require('../models/Category');
const Maintenance = require('../models/Maintenance');
const User = require('../models/User');

// Тестовые пользователи
const users = [
  {
    username: 'admin',
    email: 'admin@company.com',
    password: 'admin123',
    fullName: 'Администратор Системы',
    role: 'admin',
    department: 'IT',
    isActive: true
  },
  {
    username: 'technician',
    email: 'technician@company.com',
    password: 'tech123',
    fullName: 'Петров Петр Петрович',
    role: 'technician',
    department: 'Сервис',
    isActive: true
  },
  {
    username: 'viewer',
    email: 'viewer@company.com',
    password: 'viewer123',
    fullName: 'Сидоров Сидор Сидорович',
    role: 'viewer',
    department: 'Бухгалтерия',
    isActive: true
  },
  {
    username: 'manager',
    email: 'manager@company.com',
    password: 'manager123',
    fullName: 'Мария Ивановна Менеджер',
    role: 'manager',
    department: 'Финансы',
    isActive: true
  }
];

// Тестовые данные
const categories = [
  { name: 'Станки', description: 'Металлообрабатывающие и деревообрабатывающие станки', icon: '⚙️' },
  { name: 'Транспорт', description: 'Автомобили, погрузчики, краны', icon: '🚛' },
  { name: 'Электрооборудование', description: 'Генераторы, трансформаторы, электрощиты', icon: '⚡' },
  { name: 'Измерительное оборудование', description: 'Приборы для измерений и контроля', icon: '📏' },
  { name: 'Компьютерная техника', description: 'Компьютеры, серверы, принтеры', icon: '💻' },
  { name: 'Сварочное оборудование', description: 'Сварочные аппараты и комплектующие', icon: '🔥' },
  { name: 'Компрессоры', description: 'Воздушные и газовые компрессоры', icon: '💨' },
  { name: 'Насосное оборудование', description: 'Насосы различных типов', icon: '💧' }
];

const equipmentData = [
  {
    inventoryNumber: 'EQ-001',
    name: 'Токарный станок ЧПУ',
    manufacturer: 'DMG MORI',
    model: 'CTX 450',
    serialNumber: 'DM-2023-001',
    purchaseDate: new Date('2023-01-15'),
    purchasePrice: 2500000,
    location: 'Цех №1',
    department: 'Механический цех',
    status: 'В работе',
    condition: 'Отличное',
    description: 'Токарный станок с ЧПУ для обработки металлических деталей',
    specifications: {
      'Макс. диаметр обработки': '450 мм',
      'Макс. длина обработки': '1000 мм',
      'Мощность': '15 кВт'
    },
    maintenanceInterval: 30,
    assemblyParts: [
      { name: 'Шпиндель', description: 'Основной шпиндель с патроном', quantity: 1 },
      { name: 'Резцедержатель', description: 'Инструментальный блок', quantity: 1 },
      { name: 'Направляющие', description: 'Линейные направляющие оси X и Z', quantity: 2 },
      { name: 'Патрон 3-кулачковый', description: 'Кулачковый патрон Ø250мм', quantity: 1 }
    ]
  },
  {
    inventoryNumber: 'EQ-002',
    name: 'Фрезерный станок',
    manufacturer: 'HAAS',
    model: 'VF-2',
    serialNumber: 'HA-2022-045',
    purchaseDate: new Date('2022-06-20'),
    purchasePrice: 3200000,
    location: 'Цех №1',
    department: 'Механический цех',
    status: 'В работе',
    condition: 'Хорошее',
    description: 'Вертикальный фрезерный станок с ЧПУ',
    specifications: {
      'Рабочая зона': '762x406x508 мм',
      'Мощность шпинделя': '7.5 кВт',
      'Скорость шпинделя': '12000 об/мин'
    },
    maintenanceInterval: 30,
    assemblyParts: [
      { name: 'Шпиндельная головка', description: 'Шпиндель с инструментом', quantity: 1 },
      { name: 'Рабочий стол', description: 'Стол с Т-пазами', quantity: 1 },
      { name: 'Инструментальный магазин', description: 'Автоматическая смена инструмента', quantity: 1 },
      { name: 'Направляющие', description: 'Линейные направляющие XYZ', quantity: 3 }
    ]
  }
];

async function seed() {
  try {
    // Подключение к MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/equipment_db');

    console.log('📦 Очистка базы данных...');
    await Equipment.deleteMany({});
    await Category.deleteMany({});
    await Maintenance.deleteMany({});
    await User.deleteMany({});

    console.log('👤 Создание пользователей...');
    // Создаём пользователей по одному, чтобы сработал pre-save хук для хеширования пароля
    const createdUsers = [];
    for (const userData of users) {
      const user = new User(userData);
      await user.save();
      createdUsers.push(user);
    }
    console.log(`✅ Создано ${createdUsers.length} пользователей`);
    console.log('   Логины: admin/admin123, technician/tech123, viewer/viewer123');

    console.log('📝 Создание категорий...');
    const createdCategories = await Category.insertMany(categories.slice(0, 1)); // Только "Станки"
    console.log(`✅ Создано ${createdCategories.length} категорий`);

    // Создаём карту категорий для быстрого доступа
    const categoryMap = {};
    createdCategories.forEach(cat => {
      categoryMap[cat.name] = cat._id;
    });

    console.log('🔧 Создание оборудования...');
    // Присваиваем категории каждому оборудованию (все в категорию "Станки")
    const equipmentWithCategories = equipmentData.map((eq) => ({
      ...eq,
      category: categoryMap['Станки']
    }));

    const createdEquipment = await Equipment.insertMany(equipmentWithCategories);
    console.log(`✅ Создано ${createdEquipment.length} единиц оборудования`);

    // Создаём несколько записей обслуживания
    console.log('🔧 Создание записей обслуживания...');
    const maintenanceRecords = [
      {
        equipment: createdEquipment[0]._id,
        type: 'Техническое обслуживание',
        startDate: new Date('2024-01-15'),
        endDate: new Date('2024-01-16'),
        status: 'Завершено',
        description: 'Плановое ТО: замена масла, проверка систем',
        cost: 15000,
        performedBy: 'Сервисная служба DMG MORI'
      },
      {
        equipment: createdEquipment[1]._id,
        type: 'Ремонт',
        startDate: new Date('2024-02-01'),
        status: 'В процессе',
        description: 'Ремонт шпиндельной головки',
        cost: 45000,
        performedBy: 'Сервисный центр HAAS'
      }
    ];

    const createdMaintenance = await Maintenance.insertMany(maintenanceRecords);
    console.log(`✅ Создано ${createdMaintenance.length} записей обслуживания`);

    // Обновляем даты обслуживания для оборудования
    // МАСШТАБ ВРЕМЕНИ: 1 день в системе = 1 минута реального времени
    // Минимум 5 минут (5 системных дней) разницы между оборудованием
    const TIME_SCALE_MS_PER_DAY = 60 * 1000; // 1 минута = 1 день
    const MIN_GAP_MINUTES = 5; // минимум 5 минут между оборудованием
    
    for (let i = 0; i < createdEquipment.length; i++) {
      const eq = createdEquipment[i];
      const now = new Date();
      
      // Каждое оборудование имеет сдвиг минимум на 5 минут от предыдущего
      // Первое оборудование: ТО через 5-10 минут
      // Второе: через 10-15 минут и т.д.
      const baseDelayMinutes = (i + 1) * MIN_GAP_MINUTES;
      const randomExtraMinutes = Math.floor(Math.random() * 5); // +0-4 минуты
      const totalDelayMinutes = baseDelayMinutes + randomExtraMinutes;
      
      // Переводим в системные дни (1 минута реального времени = 1 день)
      const systemDaysAgo = eq.maintenanceInterval - (totalDelayMinutes / (TIME_SCALE_MS_PER_DAY / 60000));
      
      const lastMaintenance = new Date(now.getTime() - (systemDaysAgo * TIME_SCALE_MS_PER_DAY));
      const nextMaintenance = new Date(lastMaintenance.getTime() + (eq.maintenanceInterval * TIME_SCALE_MS_PER_DAY));

      await Equipment.findByIdAndUpdate(eq._id, {
        lastMaintenanceDate: lastMaintenance,
        nextMaintenanceDate: nextMaintenance
      });
      
      console.log(`   ${eq.name}: ТО через ${totalDelayMinutes} минут (системных дней: ${Math.round(systemDaysAgo)})`);
    }

    // Примечание: Записи обслуживания создаются автоматически планировщиком
    // когда приходит время ТО (в масштабе 1 день = 1 минута)

    // Подсчитываем итоговое количество записей обслуживания
    const totalMaintenance = await Maintenance.countDocuments();

    console.log('\n✅ База данных успешно заполнена тестовыми данными!');
    console.log(`📊 Статистика:`);
    console.log(`   - Пользователей: ${createdUsers.length}`);
    console.log(`   - Категорий: ${createdCategories.length}`);
    console.log(`   - Оборудования: ${createdEquipment.length}`);
    console.log(`   - Записей обслуживания: ${totalMaintenance}`);
    console.log(`\n🔑 Тестовые учётные записи:`);
    console.log(`   admin / admin123 (Администратор) - полный доступ`);
    console.log(`   manager / manager123 (Менеджер) - бюджет и запросы на ТО`);
    console.log(`   technician / tech123 (Техник) - только обслуживание`);
    console.log(`   viewer / viewer123 (Наблюдатель) - только оборудование`);

    process.exit(0);
  } catch (error) {
    console.error('❌ Ошибка при заполнении базы данных:', error);
    process.exit(1);
  }
}

seed();

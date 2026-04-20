const express = require('express');
const router = express.Router();
const User = require('../models/User');
const jwt = require('jsonwebtoken');
require('dotenv').config();

// JWT секрет из .env файла
const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_key_for_diploma_project_2026';

// Middleware для проверки аутентификации
const authMiddleware = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      return res.status(401).json({ error: 'Требуется авторизация' });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(decoded.userId);
    
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Пользователь не найден или неактивен' });
    }

    req.user = user;
    next();
  } catch (error) {
    res.status(401).json({ error: 'Недействительный токен' });
  }
};

// Middleware для проверки ролей
const roleMiddleware = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Требуется авторизация' });
    }
    
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Недостаточно прав доступа' });
    }
    
    next();
  };
};

// Авторизация
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    const user = await User.findOne({ 
      $or: [{ username }, { email: username }],
      isActive: true 
    });

    if (!user) {
      return res.status(401).json({ error: 'Неверное имя пользователя или пароль' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Неверное имя пользователя или пароль' });
    }

    // Обновляем время последнего входа
    user.lastLogin = new Date();
    await user.save();

    // Создаём JWT токен
    const token = jwt.sign(
      { userId: user._id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        department: user.department
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Получить текущего пользователя
router.get('/me', authMiddleware, async (req, res) => {
  res.json({
    user: {
      id: req.user._id,
      username: req.user.username,
      email: req.user.email,
      fullName: req.user.fullName,
      role: req.user.role,
      department: req.user.department,
      phone: req.user.phone
    }
  });
});

// Получить всех пользователей (admin и manager)
router.get('/', authMiddleware, roleMiddleware('admin', 'manager'), async (req, res) => {
  try {
    // Manager видит только техников, admin видит всех
    const query = req.user.role === 'manager' 
      ? { isActive: true, role: 'technician' }
      : { isActive: true };
    
    const users = await User.find(query)
      .select('-password')
      .sort({ createdAt: -1 });
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Получить список техников (для super_technician)
router.get('/technicians/list', authMiddleware, roleMiddleware('super_technician', 'admin', 'manager'), async (req, res) => {
  try {
    const technicians = await User.find({ 
      role: 'technician',
      isActive: true 
    })
    .select('-password')
    .sort({ fullName: 1 });
    
    res.json(technicians);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Создать пользователя (только admin)
router.post('/', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    const { role } = req.body;
    
    // Проверка: не пытаемся ли создать более одного супер-техника
    if (role === 'super_technician') {
      const existingSuperTech = await User.findOne({ 
        role: 'super_technician', 
        isActive: true 
      });
      
      if (existingSuperTech) {
        return res.status(400).json({ 
          error: 'В системе уже есть супер-техник! Можно создать только одного супер-техника.' 
        });
      }
    }
    
    const user = new User(req.body);
    await user.save();
    
    const userResponse = user.toObject();
    delete userResponse.password;
    
    res.status(201).json(userResponse);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ error: 'Пользователь с таким именем или email уже существует' });
    }
    res.status(500).json({ error: error.message });
  }
});

// Обновить пользователя (только admin)
router.put('/:id', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    // Не позволяем менять пароль через этот endpoint
    const updateData = { ...req.body };
    delete updateData.password;

    const user = await User.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ error: 'Пользователь не найден' });
    }

    res.json(user);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Изменить пароль (сам пользователь или admin)
router.put('/:id/password', authMiddleware, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    
    // Проверяем, что пользователь меняет свой пароль или является admin
    if (req.user._id.toString() !== req.params.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Недостаточно прав' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ error: 'Пользователь не найден' });
    }

    // Если не admin, проверяем текущий пароль
    if (req.user.role !== 'admin') {
      const isMatch = await user.comparePassword(currentPassword);
      if (!isMatch) {
        return res.status(400).json({ error: 'Неверный текущий пароль' });
      }
    }

    user.password = newPassword;
    await user.save();

    res.json({ message: 'Пароль успешно изменён' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Деактивировать пользователя (только admin)
router.delete('/:id', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ error: 'Пользователь не найден' });
    }

    res.json({ message: 'Пользователь деактивирован', user });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Получить список ролей
router.get('/roles/list', authMiddleware, (req, res) => {
  const roles = [
    { id: 'admin', name: 'Администратор', description: 'Полный доступ ко всем функциям' },
    { id: 'manager', name: 'Менеджер', description: 'Управление бюджетом и просмотр отчётов' },
    { id: 'technician', name: 'Техник', description: 'Обслуживание оборудования и ТО частей' },
    { id: 'super_technician', name: 'Супер-техник', description: 'Расширенные права: видит все задачи и управляет всеми задачами на ТО' },
    { id: 'viewer', name: 'Наблюдатель', description: 'Только просмотр оборудования' }
  ];
  res.json(roles);
});

module.exports = { router, authMiddleware, roleMiddleware };

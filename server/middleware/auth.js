const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Middleware для проверки токена
async function authMiddleware(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    console.log('\n🔍 [authMiddleware] Заголовок Authorization:', authHeader ? '✅ Присутствует' : '❌ Отсутствует');
    
    const token = authHeader?.split(' ')[1];
    console.log('📋 [authMiddleware] Токен:', token ? `${token.substring(0, 50)}...` : 'НЕТ');
    
    if (!token) {
      console.log('❌ [authMiddleware] Токен не предоставлен');
      return res.status(401).json({ error: 'Токен не предоставлен' });
    }
    
    console.log('🔑 [authMiddleware] JWT_SECRET:', process.env.JWT_SECRET ? '✅ Установлен' : '❌ НЕ установлен');
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret_key');
    console.log('✅ [authMiddleware] Токен расшифрован:', decoded);
    
    const user = await User.findById(decoded.userId);
    console.log('✅ [authMiddleware] Пользователь найден:', user?.username);
    
    if (!user) {
      console.log('❌ [authMiddleware] Пользователь не найден');
      return res.status(401).json({ error: 'Пользователь не найден' });
    }
    
    req.user = user;
    console.log('✅ [authMiddleware] Успешно!\n');
    next();
  } catch (error) {
    console.error('❌ [authMiddleware] Ошибка:', error.message);
    res.status(401).json({ error: 'Неверный токен' });
  }
}

module.exports = authMiddleware;

const express = require('express');
const router = express.Router();
const Budget = require('../models/Budget');
const { authMiddleware, roleMiddleware } = require('./users');

// Получить текущий бюджет
router.get('/', authMiddleware, async (req, res) => {
  try {
    const currentYear = new Date().getFullYear();
    let budget = await Budget.findOne({ year: currentYear });
    
    if (!budget) {
      // Создаём бюджет если не существует
      budget = new Budget({
        name: 'Основной бюджет',
        year: currentYear,
        department: 'Общий'
      });
      await budget.save();
    }
    
    const stats = budget.getStats();
    res.json({
      budget,
      stats
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Получить статистику бюджета
router.get('/stats', authMiddleware, async (req, res) => {
  try {
    const currentYear = new Date().getFullYear();
    const budget = await Budget.findOne({ year: currentYear });
    
    if (!budget) {
      return res.json({
        totalIncome: 0,
        totalExpenses: 0,
        currentBalance: 0,
        expensesByCategory: {},
        transactionCount: 0
      });
    }
    
    const stats = budget.getStats();
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Добавить транзакцию (доход или расход) - только admin и manager
router.post('/transaction', authMiddleware, roleMiddleware('admin', 'manager'), async (req, res) => {
  try {
    const { type, amount, description, category, equipmentId, maintenanceId } = req.body;
    
    if (!type || !amount || !description) {
      return res.status(400).json({ error: 'Тип, сумма и описание обязательны' });
    }
    
    const currentYear = new Date().getFullYear();
    let budget = await Budget.findOne({ year: currentYear });
    
    if (!budget) {
      budget = new Budget({
        name: 'Основной бюджет',
        year: currentYear,
        department: 'Общий'
      });
    }
    
    const transaction = {
      type,
      amount: parseFloat(amount),
      description,
      category: category || 'other',
      equipmentId,
      maintenanceId,
      createdBy: req.user._id
    };
    
    await budget.addTransaction(transaction);
    
    res.json({
      message: 'Транзакция добавлена',
      budget,
      stats: budget.getStats()
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Получить историю транзакций
router.get('/transactions', authMiddleware, async (req, res) => {
  try {
    const { limit = 50, skip = 0, type, category } = req.query;
    const currentYear = new Date().getFullYear();
    const budget = await Budget.findOne({ year: currentYear })
      .populate('transactions.createdBy', 'fullName username')
      .populate('transactions.equipmentId', 'name inventoryNumber')
      .populate('transactions.maintenanceId', 'type status');
    
    if (!budget) {
      return res.json({ transactions: [], total: 0 });
    }
    
    let transactions = budget.transactions;
    
    // Фильтрация
    if (type) {
      transactions = transactions.filter(t => t.type === type);
    }
    if (category) {
      transactions = transactions.filter(t => t.category === category);
    }
    
    // Сортировка по дате (новые сначала)
    transactions.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    
    const total = transactions.length;
    const paginated = transactions.slice(parseInt(skip), parseInt(skip) + parseInt(limit));
    
    res.json({
      transactions: paginated,
      total,
      balance: budget.currentBalance
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Удалить транзакцию - только admin и manager
router.delete('/transaction/:transactionId', authMiddleware, roleMiddleware('admin', 'manager'), async (req, res) => {
  try {
    const currentYear = new Date().getFullYear();
    const budget = await Budget.findOne({ year: currentYear });
    
    if (!budget) {
      return res.status(404).json({ error: 'Бюджет не найден' });
    }
    
    const transaction = budget.transactions.id(req.params.transactionId);
    if (!transaction) {
      return res.status(404).json({ error: 'Транзакция не найдена' });
    }
    
    // Корректируем баланс
    if (transaction.type === 'income') {
      budget.totalAllocated -= transaction.amount;
      budget.currentBalance -= transaction.amount;
    } else {
      budget.totalSpent -= transaction.amount;
      budget.currentBalance += transaction.amount;
    }
    
    budget.transactions.pull(req.params.transactionId);
    await budget.save();
    
    res.json({
      message: 'Транзакция удалена',
      stats: budget.getStats()
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Получить бюджет по годам
router.get('/years', authMiddleware, async (req, res) => {
  try {
    const budgets = await Budget.find({}, 'year name currentBalance totalAllocated totalSpent');
    res.json(budgets);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

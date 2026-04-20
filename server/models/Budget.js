const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['income', 'expense'],
    required: true
  },
  amount: {
    type: Number,
    required: true,
    min: 0
  },
  description: {
    type: String,
    required: true,
    trim: true
  },
  category: {
    type: String,
    enum: ['maintenance', 'repair', 'purchase', 'salary', 'other', 'initial'],
    default: 'other'
  },
  equipmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Equipment'
  },
  maintenanceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Maintenance'
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

const budgetSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    default: 'Основной бюджет'
  },
  totalAllocated: {
    type: Number,
    default: 0
  },
  totalSpent: {
    type: Number,
    default: 0
  },
  currentBalance: {
    type: Number,
    default: 0
  },
  transactions: [transactionSchema],
  year: {
    type: Number,
    default: () => new Date().getFullYear()
  },
  department: {
    type: String,
    default: 'Общий'
  }
}, {
  timestamps: true
});

// Метод для получения статистики
budgetSchema.methods.getStats = function() {
  const income = this.transactions
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  
  const expenses = this.transactions
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);
  
  const expensesByCategory = {};
  this.transactions
    .filter(t => t.type === 'expense')
    .forEach(t => {
      expensesByCategory[t.category] = (expensesByCategory[t.category] || 0) + t.amount;
    });
  
  return {
    totalIncome: income,
    totalExpenses: expenses,
    currentBalance: income - expenses,
    expensesByCategory,
    transactionCount: this.transactions.length
  };
};

// Метод для добавления транзакции
budgetSchema.methods.addTransaction = async function(transactionData) {
  this.transactions.push(transactionData);
  
  if (transactionData.type === 'income') {
    this.totalAllocated += transactionData.amount;
    this.currentBalance += transactionData.amount;
  } else {
    this.totalSpent += transactionData.amount;
    this.currentBalance -= transactionData.amount;
  }
  
  await this.save();
  return this;
};

module.exports = mongoose.model('Budget', budgetSchema);

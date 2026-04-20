const express = require('express');
const router = express.Router();
const Equipment = require('../models/Equipment');
const Maintenance = require('../models/Maintenance');
const Category = require('../models/Category');

// Общая статистика
router.get('/dashboard', async (req, res) => {
  try {
    const totalEquipment = await Equipment.countDocuments();
    const equipmentByStatus = await Equipment.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const equipmentByCategory = await Equipment.aggregate([
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 }
        }
      },
      {
        $lookup: {
          from: 'categories',
          localField: '_id',
          foreignField: '_id',
          as: 'categoryInfo'
        }
      },
      {
        $unwind: '$categoryInfo'
      },
      {
        $project: {
          categoryName: '$categoryInfo.name',
          count: 1
        }
      },
      {
        $sort: { count: -1 }
      }
    ]);

    // Ближайшее ТО (только просроченное и ближайшие 7 дней, исключая уже обслуживаемое)
    const now = new Date();
    const upcomingThreshold = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    
    const upcomingMaintenance = await Equipment.find({
      nextMaintenanceDate: { $lte: upcomingThreshold, $gte: now },
      status: 'В работе'
    })
    .populate('category', 'name')
    .limit(10)
    .sort({ nextMaintenanceDate: 1 });

    const recentMaintenance = await Maintenance.find()
      .populate('equipment', 'name inventoryNumber')
      .sort({ createdAt: -1 })
      .limit(5);

    // Статистика для счётчика ТО - оборудование со статусом "Техническое обслуживание"
    // Исключаем оборудование, которое было отклонено менеджером (статус "Списано")
    const needsMaintenanceNow = await Equipment.countDocuments({
      status: 'Техническое обслуживание'
    });

    res.json({
      totalEquipment,
      equipmentByStatus,
      equipmentByCategory,
      upcomingMaintenance,
      recentMaintenance,
      stats: {
        total: needsMaintenanceNow,
        needsMaintenance: needsMaintenanceNow
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Отчёт по стоимости оборудования
router.get('/value', async (req, res) => {
  try {
    // Общая стоимость всего оборудования
    const totalValue = await Equipment.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: '$purchasePrice' },
          count: { $sum: 1 }
        }
      }
    ]);

    // Стоимость по категориям
    const byCategory = await Equipment.aggregate([
      {
        $group: {
          _id: '$category',
          total: { $sum: '$purchasePrice' },
          count: { $sum: 1 }
        }
      },
      {
        $lookup: {
          from: 'categories',
          localField: '_id',
          foreignField: '_id',
          as: 'categoryInfo'
        }
      },
      {
        $unwind: '$categoryInfo'
      },
      {
        $project: {
          categoryName: '$categoryInfo.name',
          total: 1,
          count: 1
        }
      },
      {
        $sort: { total: -1 }
      }
    ]);

    res.json({
      total: totalValue[0]?.total || 0,
      count: totalValue[0]?.count || 0,
      byCategory
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Отчёт по обслуживанию
router.get('/maintenance', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const query = {};

    if (startDate || endDate) {
      query.startDate = {};
      if (startDate) query.startDate.$gte = new Date(startDate);
      if (endDate) query.startDate.$lte = new Date(endDate);
    }

    const maintenanceStats = await Maintenance.aggregate([
      { $match: query },
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 },
          totalCost: { $sum: '$cost' }
        }
      }
    ]);

    const maintenanceByStatus = await Maintenance.aggregate([
      { $match: query },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    res.json({
      byType: maintenanceStats,
      byStatus: maintenanceByStatus
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

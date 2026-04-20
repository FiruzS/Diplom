import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Grid,
  Card,
  CardContent,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Tabs,
  Tab,
  Alert,
  CircularProgress,
  IconButton,
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  TrendingUp as IncomeIcon,
  TrendingDown as ExpenseIcon,
  AccountBalance as BalanceIcon,
} from '@mui/icons-material';
import {
  getBudget,
  getBudgetStats,
  getBudgetTransactions,
  addTransaction,
  deleteTransaction,
  getEquipment,
} from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { format } from 'date-fns';

const getCategoryLabel = (category) => {
  const labels = {
    maintenance: 'Техническое обслуживание',
    repair: 'Ремонт',
    purchase: 'Закупка',
    salary: 'Зарплата',
    other: 'Другое',
    initial: 'Начальный баланс'
  };
  return labels[category] || category;
};

const getCategoryColor = (category) => {
  const colors = {
    maintenance: 'info',
    repair: 'warning',
    purchase: 'success',
    salary: 'default',
    other: 'default',
    initial: 'secondary'
  };
  return colors[category] || 'default';
};

function Budget() {
  const { user, hasPermission } = useAuth();
  const canManageBudget = hasPermission('manage_budget');
  const canDeleteTransactions = user?.role === 'admin' || user?.role === 'manager';
  
  const [budget, setBudget] = useState(null);
  const [stats, setStats] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState(0);
  const [openDialog, setOpenDialog] = useState(false);
  const [formData, setFormData] = useState({
    type: 'expense',
    amount: '',
    description: '',
    category: 'other',
    equipmentId: ''
  });
  const [equipmentList, setEquipmentList] = useState([]);

  useEffect(() => {
    loadData();
    loadEquipment();
  }, []);

  const loadEquipment = async () => {
    try {
      const response = await getEquipment();
      // API возвращает объект с полем equipment или data
      const equipment = response.data?.equipment || response.data || [];
      setEquipmentList(Array.isArray(equipment) ? equipment : []);
    } catch (err) {
      console.error('Ошибка загрузки оборудования:', err);
      setEquipmentList([]);
    }
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const [budgetRes, statsRes, transactionsRes] = await Promise.all([
        getBudget(),
        getBudgetStats(),
        getBudgetTransactions()
      ]);
      setBudget(budgetRes.data.budget);
      setStats(statsRes.data);
      setTransactions(transactionsRes.data.transactions || []);
      setError(null);
    } catch (err) {
      setError('Ошибка загрузки данных бюджета');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleTabChange = (event, newValue) => {
    setActiveTab(newValue);
  };

  const handleOpenDialog = () => {
    setFormData({
      type: 'expense',
      amount: '',
      description: '',
      category: 'other',
      equipmentId: ''
    });
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
  };

  const handleSubmit = async () => {
    try {
      const data = {
        ...formData,
        amount: parseFloat(formData.amount)
      };
      // Удаляем equipmentId если не выбрано
      if (!data.equipmentId) delete data.equipmentId;
      
      await addTransaction(data);
      handleCloseDialog();
      await loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Ошибка добавления транзакции');
    }
  };

  const handleDelete = async (transactionId) => {
    if (window.confirm('Удалить эту транзакцию?')) {
      try {
        await deleteTransaction(transactionId);
        await loadData();
      } catch (err) {
        setError(err.response?.data?.error || 'Ошибка удаления');
      }
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">
          Управление бюджетом
        </Typography>
        {canManageBudget && (
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleOpenDialog}
          >
            Добавить транзакцию
          </Button>
        )}
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Карточки статистики */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" mb={1}>
                <BalanceIcon color="primary" sx={{ mr: 1 }} />
                <Typography color="text.secondary" variant="body2">
                  Текущий баланс
                </Typography>
              </Box>
              <Typography variant="h4" color={stats?.currentBalance >= 0 ? 'success.main' : 'error.main'}>
                {stats?.currentBalance?.toLocaleString('ru-RU')} ₽
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" mb={1}>
                <IncomeIcon color="success" sx={{ mr: 1 }} />
                <Typography color="text.secondary" variant="body2">
                  Доходы
                </Typography>
              </Box>
              <Typography variant="h4" color="success.main">
                {stats?.totalIncome?.toLocaleString('ru-RU')} ₽
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" mb={1}>
                <ExpenseIcon color="error" sx={{ mr: 1 }} />
                <Typography color="text.secondary" variant="body2">
                  Расходы
                </Typography>
              </Box>
              <Typography variant="h4" color="error.main">
                {stats?.totalExpenses?.toLocaleString('ru-RU')} ₽
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="text.secondary" variant="body2" gutterBottom>
                Транзакций
              </Typography>
              <Typography variant="h4">
                {stats?.transactionCount || 0}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Расходы по категориям */}
      {stats?.expensesByCategory && Object.keys(stats.expensesByCategory).length > 0 && (
        <Paper sx={{ p: 2, mb: 3 }}>
          <Typography variant="h6" gutterBottom>
            Расходы по категориям
          </Typography>
          <Box display="flex" flexWrap="wrap" gap={1}>
            {Object.entries(stats.expensesByCategory).map(([category, amount]) => (
              <Chip
                key={category}
                label={`${getCategoryLabel(category)}: ${amount.toLocaleString('ru-RU')} ₽`}
                color={getCategoryColor(category)}
                variant="outlined"
              />
            ))}
          </Box>
        </Paper>
      )}

      {/* Таблица транзакций */}
      <Paper>
        <Tabs value={activeTab} onChange={handleTabChange} sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Tab label="Все транзакции" />
          <Tab label="Доходы" />
          <Tab label="Расходы" />
        </Tabs>

        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Дата</TableCell>
                <TableCell>Тип</TableCell>
                <TableCell>Категория</TableCell>
                <TableCell>Описание</TableCell>
                <TableCell>Оборудование</TableCell>
                <TableCell align="right">Сумма</TableCell>
                <TableCell>Пользователь</TableCell>
                {canDeleteTransactions && <TableCell>Действия</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {transactions
                .filter(t => {
                  if (activeTab === 1) return t.type === 'income';
                  if (activeTab === 2) return t.type === 'expense';
                  return true;
                })
                .map((transaction) => (
                  <TableRow key={transaction._id}>
                    <TableCell>
                      {format(new Date(transaction.createdAt), 'dd.MM.yyyy HH:mm')}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={transaction.type === 'income' ? 'Доход' : 'Расход'}
                        color={transaction.type === 'income' ? 'success' : 'error'}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={getCategoryLabel(transaction.category)}
                        color={getCategoryColor(transaction.category)}
                        size="small"
                        variant="outlined"
                      />
                    </TableCell>
                    <TableCell>{transaction.description}</TableCell>
                    <TableCell>
                      {transaction.equipmentId ? (
                        <Chip
                          label={`${transaction.equipmentId.name || 'Оборудование'} (${transaction.equipmentId.inventoryNumber || '-'})`}
                          size="small"
                          color="primary"
                          variant="outlined"
                        />
                      ) : (
                        '-'
                      )}
                    </TableCell>
                    <TableCell align="right" sx={{
                      color: transaction.type === 'income' ? 'success.main' : 'error.main',
                      fontWeight: 'bold'
                    }}>
                      {transaction.type === 'income' ? '+' : '-'}
                      {transaction.amount.toLocaleString('ru-RU')} ₽
                    </TableCell>
                    <TableCell>
                      {transaction.createdBy?.fullName || transaction.createdBy?.username || '-'}
                    </TableCell>
                    {canDeleteTransactions && (
                      <TableCell>
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => handleDelete(transaction._id)}
                        >
                          <DeleteIcon />
                        </IconButton>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Диалог добавления транзакции */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>Добавить транзакцию</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            <FormControl fullWidth>
              <InputLabel>Тип</InputLabel>
              <Select
                value={formData.type}
                label="Тип"
                onChange={(e) => setFormData({ ...formData, type: e.target.value })}
              >
                <MenuItem value="income">Доход</MenuItem>
                <MenuItem value="expense">Расход</MenuItem>
              </Select>
            </FormControl>
            <TextField
              label="Сумма"
              type="number"
              value={formData.amount}
              onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
              fullWidth
              required
            />
            <FormControl fullWidth>
              <InputLabel>Категория</InputLabel>
              <Select
                value={formData.category}
                label="Категория"
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              >
                <MenuItem value="maintenance">Техническое обслуживание</MenuItem>
                <MenuItem value="repair">Ремонт</MenuItem>
                <MenuItem value="purchase">Закупка</MenuItem>
                <MenuItem value="salary">Зарплата</MenuItem>
                <MenuItem value="other">Другое</MenuItem>
              </Select>
            </FormControl>
            <TextField
              label="Описание"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              fullWidth
              required
              multiline
              rows={2}
            />
            {(formData.category === 'maintenance' || formData.category === 'repair') && (
              <FormControl fullWidth>
                <InputLabel>Оборудование</InputLabel>
                <Select
                  value={formData.equipmentId}
                  label="Оборудование"
                  onChange={(e) => setFormData({ ...formData, equipmentId: e.target.value })}
                >
                  <MenuItem value="">
                    <em>Не выбрано</em>
                  </MenuItem>
                  {equipmentList.map((eq) => (
                    <MenuItem key={eq._id} value={eq._id}>
                      {eq.name} ({eq.inventoryNumber})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Отмена</Button>
          <Button onClick={handleSubmit} variant="contained">
            Добавить
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default Budget;

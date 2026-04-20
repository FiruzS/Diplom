import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Grid,
  Card,
  CardContent,
  CircularProgress,
  Alert,
} from '@mui/material';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { getValueReport, getMaintenanceReport } from '../services/api';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8'];

function Reports() {
  const [valueData, setValueData] = useState(null);
  const [maintenanceData, setMaintenanceData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadReports();
  }, []);

  const loadReports = async () => {
    try {
      setLoading(true);
      const [valueResponse, maintenanceResponse] = await Promise.all([
        getValueReport(),
        getMaintenanceReport(),
      ]);
      setValueData(valueResponse.data);
      setMaintenanceData(maintenanceResponse.data);
      setError(null);
    } catch (err) {
      setError('Ошибка загрузки отчётов');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return <Alert severity="error">{error}</Alert>;
  }

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Отчёты
      </Typography>

      <Grid container spacing={3} sx={{ mt: 2 }}>
        {/* Отчёт по стоимости */}
        <Grid item xs={12}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Отчёт по стоимости оборудования
            </Typography>
            {valueData && (
              <Box>
                <Card sx={{ mb: 3 }}>
                  <CardContent>
                    <Typography variant="h5">
                      Общая стоимость: {valueData.total?.toLocaleString('ru-RU')} ₽
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Количество единиц: {valueData.count}
                    </Typography>
                  </CardContent>
                </Card>

                {valueData.byCategory && valueData.byCategory.length > 0 && (
                  <ResponsiveContainer width="100%" height={400}>
                    <BarChart data={valueData.byCategory}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="categoryName" />
                      <YAxis />
                      <Tooltip
                        formatter={(value) => `${value.toLocaleString('ru-RU')} ₽`}
                      />
                      <Legend />
                      <Bar dataKey="total" fill="#8884d8" name="Стоимость" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </Box>
            )}
          </Paper>
        </Grid>

        {/* Отчёт по обслуживанию */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Обслуживание по типам
            </Typography>
            {maintenanceData?.byType && maintenanceData.byType.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={maintenanceData.byType}
                    dataKey="count"
                    nameKey="_id"
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    label
                  >
                    {maintenanceData.byType.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={COLORS[index % COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <Typography color="textSecondary">Нет данных</Typography>
            )}
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Обслуживание по статусам
            </Typography>
            {maintenanceData?.byStatus && maintenanceData.byStatus.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={maintenanceData.byStatus}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="_id" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="count" fill="#00C49F" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <Typography color="textSecondary">Нет данных</Typography>
            )}
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}

export default Reports;

import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  AppBar,
  Box,
  Drawer,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
  useTheme,
  useMediaQuery,
  Chip,
  Button,
  Divider,
  Tooltip,
  Badge,
  Menu,
  ListSubheader,
} from '@mui/material';
import NotificationsIcon from '@mui/icons-material/Notifications';
import SendIcon from '@mui/icons-material/Send';
import MenuIcon from '@mui/icons-material/Menu';
import DashboardIcon from '@mui/icons-material/Dashboard';
import InventoryIcon from '@mui/icons-material/Inventory';
import BuildIcon from '@mui/icons-material/Build';
import AssessmentIcon from '@mui/icons-material/Assessment';
import LogoutIcon from '@mui/icons-material/Logout';
import PersonIcon from '@mui/icons-material/Person';
import PeopleIcon from '@mui/icons-material/People';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import { useAuth } from '../contexts/AuthContext';
import { getUnreadNotifications, markNotificationAsRead, markAllNotificationsAsRead, sendToSuperTechnician } from '../services/api';

const drawerWidth = 240;

const getMenuItems = (hasPermission, user) => {
  const items = [];

  // Панель управления видит только admin
  if (user?.role === 'admin') {
    items.push({ text: 'Панель управления', icon: <DashboardIcon />, path: '/' });
  }

  // Оборудование видят admin, viewer, technician и super_technician
  if (user?.role === 'admin' || user?.role === 'viewer' || user?.role === 'technician' || user?.role === 'super_technician') {
    items.push({ text: 'Оборудование', icon: <InventoryIcon />, path: '/equipment' });
  }

  // Обслуживание видят только viewer
  if (user?.role === 'viewer') {
    items.push({ text: 'Обслуживание', icon: <BuildIcon />, path: '/maintenance' });
  }

  // Мои задачи для technician и super_technician
  if (user?.role === 'technician' || user?.role === 'super_technician') {
    items.push({ text: 'Задачи на ТО', icon: <BuildIcon />, path: '/my-tasks' });
  }

  // Ремонт для super_technician
  if (user?.role === 'super_technician') {
    items.push({ text: 'Ремонт', icon: <BuildIcon />, path: '/super-tech-repairs' });
  }

  // Отчёты только manager
  if (user?.role === 'manager') {
    items.push({ text: 'Отчёты', icon: <AssessmentIcon />, path: '/reports' });
  }

  // Управление пользователями только admin
  if (user?.role === 'admin') {
    items.push({ text: 'Пользователи', icon: <PeopleIcon />, path: '/users' });
  }

  // Бюджет и запросы на обслуживание только для manager
  if (user?.role === 'manager') {
    items.push({ text: 'Бюджет', icon: <AccountBalanceIcon />, path: '/budget' });
    items.push({ text: 'Запросы на ТО', icon: <BuildIcon />, path: '/maintenance-requests' });
    items.push({ text: 'Запросы на ремонт', icon: <BuildIcon />, path: '/repair-approval' });
  }

  return items;
};

const getRoleLabel = (role) => {
  const labels = {
    admin: 'Администратор',
    technician: 'Техник',
    super_technician: 'Супер-техник',
    viewer: 'Наблюдатель'
  };
  return labels[role] || role;
};

const getRoleColor = (role) => {
  const colors = {
    admin: 'error',
    technician: 'success',
    super_technician: 'secondary',
    viewer: 'default'
  };
  return colors[role] || 'default';
};

function Layout({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, hasPermission } = useAuth();

  const menuItems = getMenuItems(hasPermission, user);

  // Загрузка уведомлений
  const loadNotifications = async () => {
    try {
      const response = await getUnreadNotifications();
      setNotifications(response.data);
      setUnreadCount(response.data.length);
    } catch (error) {
      console.error('Error loading notifications:', error);
    }
  };

  // Открытие меню уведомлений
  const handleNotificationMenuOpen = (event) => {
    setAnchorEl(event.currentTarget);
  };

  // Закрытие меню уведомлений
  const handleNotificationMenuClose = () => {
    setAnchorEl(null);
  };

  // Отметить уведомление как прочитанное
  const handleMarkAsRead = async (notificationId) => {
    try {
      await markNotificationAsRead(notificationId);
      // Обновляем список уведомлений
      loadNotifications();
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  // Отметить все уведомления как прочитанные
  const handleMarkAllAsRead = async () => {
    try {
      await markAllNotificationsAsRead();
      // Обновляем список уведомлений
      loadNotifications();
      handleNotificationMenuClose();
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
    }
  };

  // Отправить уведомление супер-технику
  const handleSendToSuperTechnician = async (notification) => {
    try {
      await sendToSuperTechnician(notification._id);
      alert('✅ Уведомление отправлено супер-технику!');
      // Обновляем список уведомлений
      loadNotifications();
    } catch (error) {
      alert('❌ Ошибка: ' + (error.response?.data?.error || error.message));
    }
  };

  useEffect(() => {
    // Загружаем уведомления при монтировании компонента и при изменении пользователя
    if (user) {
      loadNotifications();
    }
  }, [user]);

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  const drawer = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Box>
        <Toolbar>
          <Typography variant="h6" noWrap component="div">
            Учёт оборудования
          </Typography>
        </Toolbar>
        <List>
          {menuItems.map((item) => (
            <ListItem key={item.text} disablePadding>
              <ListItemButton
                selected={location.pathname === item.path}
                onClick={() => {
                  navigate(item.path);
                  if (isMobile) setMobileOpen(false);
                }}
              >
                <ListItemIcon>{item.icon}</ListItemIcon>
                <ListItemText primary={item.text} />
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      </Box>
      
      <Box sx={{ mt: 'auto' }}>
        <Divider />
        {user && (
          <Box sx={{ p: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
              <PersonIcon sx={{ mr: 1, color: 'text.secondary' }} />
              <Typography variant="body2" noWrap sx={{ flexGrow: 1 }}>
                {user.fullName}
              </Typography>
            </Box>
            <Chip
              label={getRoleLabel(user.role)}
              color={getRoleColor(user.role)}
              size="small"
              sx={{ mb: 1 }}
            />
            <Button
              fullWidth
              variant="outlined"
              size="small"
              startIcon={<LogoutIcon />}
              onClick={logout}
            >
              Выйти
            </Button>
          </Box>
        )}
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex' }}>
      <AppBar
        position="fixed"
        sx={{
          width: { sm: `calc(100% - ${drawerWidth}px)` },
          ml: { sm: `${drawerWidth}px` },
        }}
      >
        <Toolbar>
          <IconButton
            color="inherit"
            aria-label="open drawer"
            edge="start"
            onClick={handleDrawerToggle}
            sx={{ mr: 2, display: { sm: 'none' } }}
          >
            <MenuIcon />
          </IconButton>
          <Typography variant="h6" noWrap component="div" sx={{ flexGrow: 1 }}>
            Система учёта промышленного оборудования
          </Typography>
          {user && (
            <Box sx={{ display: { xs: 'none', sm: 'flex' }, alignItems: 'center', gap: 2 }}>
              {/* Кнопка уведомлений */}
              <IconButton 
                color="inherit" 
                onClick={handleNotificationMenuOpen}
                size="large"
              >
                <Badge badgeContent={unreadCount} color="secondary">
                  <NotificationsIcon />
                </Badge>
              </IconButton>
              
              <Tooltip title={user.fullName}>
                <Chip
                  icon={<PersonIcon />}
                  label={getRoleLabel(user.role)}
                  color={getRoleColor(user.role)}
                  size="small"
                />
              </Tooltip>
              <IconButton color="inherit" onClick={logout} size="small">
                <LogoutIcon />
              </IconButton>
            </Box>
          )}
        </Toolbar>
      </AppBar>
      
      {/* Меню уведомлений */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleNotificationMenuClose}
        PaperProps={{
          sx: { minWidth: 350, maxWidth: 400 }
        }}
      >
        <List
          subheader={
            <ListSubheader component="div" sx={{ display: 'flex', justifyContent: 'space-between' }}>
              Уведомления
              {unreadCount > 0 && (
                <Button size="small" onClick={handleMarkAllAsRead}>
                  Отметить все как прочитанные
                </Button>
              )}
            </ListSubheader>
          }
        >
          {notifications.length === 0 ? (
            <ListItem>
              <ListItemText primary="Нет новых уведомлений" />
            </ListItem>
          ) : (
            notifications.map((notification) => (
              <ListItem key={notification._id} divider>
                <ListItemText
                  primary={notification.title}
                  secondary={
                    <>
                      <Typography component="span" variant="body2">
                        {notification.message}
                      </Typography>
                      <br />
                      <Typography variant="caption" color="text.secondary">
                        {new Date(notification.createdAt).toLocaleString('ru-RU')}
                      </Typography>
                    </>
                  }
                />
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, ml: 1 }}>
                  {/* Кнопка "Отправить супер-технику" для уведомлений о поломке */}
                  {user?.role === 'admin' && notification.data?.notificationType === 'equipment_breakdown' && (
                    <Button 
                      size="small" 
                      variant="contained"
                      color="warning"
                      startIcon={<SendIcon />}
                      onClick={() => handleSendToSuperTechnician(notification)}
                      sx={{ fontSize: '0.7rem', whiteSpace: 'nowrap' }}
                    >
                      Супер-технику
                    </Button>
                  )}
                  <Button 
                    size="small" 
                    onClick={() => handleMarkAsRead(notification._id)}
                  >
                    Прочитано
                  </Button>
                </Box>
              </ListItem>
            ))
          )}
        </List>
      </Menu>

      <Box
        component="nav"
        sx={{ width: { sm: drawerWidth }, flexShrink: { sm: 0 } }}
      >
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={handleDrawerToggle}
          ModalProps={{
            keepMounted: true,
          }}
          sx={{
            display: { xs: 'block', sm: 'none' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: drawerWidth },
          }}
        >
          {drawer}
        </Drawer>
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', sm: 'block' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: drawerWidth },
          }}
          open
        >
          {drawer}
        </Drawer>
      </Box>
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: 3,
          width: { sm: `calc(100% - ${drawerWidth}px)` },
          marginTop: '64px',
        }}
      >
        {children}
      </Box>
    </Box>
  );
}

export default Layout;

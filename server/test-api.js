const axios = require('axios');

async function testAPI() {
  try {
    // Логинимся как менеджер
    const loginResponse = await axios.post('http://localhost:5000/api/users/login', {
      username: 'manager', // Или имя пользователя менеджера
      password: 'password123' // Или пароль менеджера
    });
    
    console.log('Менеджер:', loginResponse.data.user);
    const token = loginResponse.data.token;
    
    // Запрашиваем ремонтные запросы для менеджера
    const response = await axios.get('http://localhost:5000/api/repair-requests/for-manager', {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    console.log('\n=== ЗАПРОСЫ ДЛЯ МЕНЕДЖЕРА ===');
    console.log('Найдено:', response.data.length);
    response.data.forEach(r => {
      console.log(`ID: ${r._id} | Статус: "${r.status}" | Оборудование: ${r.equipment?.name} | Стоимость: ${r.estimatedCost}`);
    });
    
  } catch (error) {
    console.error('Ошибка:', error.response?.data || error.message);
  }
  process.exit(0);
}

testAPI();

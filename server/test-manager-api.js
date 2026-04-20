const http = require('http');

// Сначала получим токен менеджера
const loginData = JSON.stringify({
  username: 'manager',
  password: 'manager123'
});

const loginOptions = {
  hostname: 'localhost',
  port: 5000,
  path: '/api/users/login',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': loginData.length
  }
};

const req = http.request(loginOptions, (res) => {
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => {
    const loginResult = JSON.parse(data);
    console.log('Логин успешен:', loginResult.user?.username, loginResult.user?.role);
    
    const token = loginResult.token;
    
    // Теперь запрашиваем ремонтные запросы
    const options = {
      hostname: 'localhost',
      port: 5000,
      path: '/api/repair-requests/for-manager',
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    };
    
    const req2 = http.request(options, (res2) => {
      let data2 = '';
      res2.on('data', (chunk) => { data2 += chunk; });
      res2.on('end', () => {
        const result = JSON.parse(data2);
        console.log('\n=== ОТВЕТ СЕРВЕРА ===');
        console.log('Найдено запросов:', result.length);
        result.forEach(r => {
          console.log(`ID: ${r._id} | Статус: "${r.status}" | Оборудование: ${r.equipment?.name} | Стоимость: ${r.estimatedCost} ₽`);
        });
        process.exit(0);
      });
    });
    
    req2.on('error', (e) => {
      console.error('Ошибка запроса:', e.message);
      process.exit(1);
    });
    
    req2.end();
  });
});

req.on('error', (e) => {
  console.error('Ошибка логина:', e.message);
  process.exit(1);
});

req.write(loginData);
req.end();

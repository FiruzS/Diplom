const http = require('http');
const jwt = require('jsonwebtoken');

// Создаём токен для супер-техника
const token = jwt.sign(
  { userId: '69cbe558cd912c67f416d051', username: 'super_tech', role: 'super_technician' }, 
  'super_secret_key_for_diploma_project_2026', 
  { expiresIn: '1h' }
);

const options = {
  hostname: 'localhost',
  port: 5000,
  path: '/api/notifications/type/repair_task',
  method: 'GET',
  headers: {
    'Authorization': `Bearer ${token}`
  }
};

console.log('=== ТЕСТ API /notifications/type/repair_task ===');
console.log('Токен:', token.substring(0, 50) + '...');

const req = http.request(options, (res) => {
  let data = '';
  
  res.on('data', (chunk) => {
    data += chunk;
  });
  
  res.on('end', () => {
    console.log('\nСтатус:', res.statusCode);
    const tasks = JSON.parse(data);
    console.log('Всего задач:', tasks.length);
    
    tasks.forEach(t => {
      console.log(`  - ${t._id}: status=${t.data?.status}`);
    });
    
    const active = tasks.filter(t => t.data?.status !== 'completed');
    console.log('\nАктивных (status != completed):', active.length);
  });
});

req.on('error', (e) => {
  console.error('Ошибка:', e.message);
});

req.end();

const http = require('http');

// Сначала логинимся как супер-техник
function login() {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      username: 'super_tech',
      password: 'super123'
    });

    const options = {
      hostname: 'localhost',
      port: 5000,
      path: '/api/users/login',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          if (json.token) {
            console.log('✅ Логин успешен!');
            console.log('   Пользователь:', json.user?.username);
            console.log('   Роль:', json.user?.role);
            resolve(json.token);
          } else {
            console.log('❌ Ошибка логина:', json.error || data);
            reject(new Error('Login failed'));
          }
        } catch (e) {
          console.log('❌ Ошибка парсинга:', data);
          reject(e);
        }
      });
    });

    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

// Запрашиваем данные для супер-техника
function getRepairRequests(token) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 5000,
      path: '/api/notifications/type/repair_task',
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    };

    const req = http.request(options, (res) => {
      console.log('\n=== API /repair-requests/for-super-technician ===');
      console.log('Статус:', res.statusCode);
      
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          if (Array.isArray(json)) {
            console.log('Получено запросов:', json.length);
            if (json.length === 0) {
              console.log('\n❌ ПУСТО! API не возвращает запросы.');
            } else {
              json.forEach(r => {
                console.log(`\n  ID: ${r._id}`);
                console.log(`  Оборудование: ${r.equipment?.name || 'N/A'}`);
                console.log(`  Статус: ${r.status}`);
              });
            }
          } else {
            console.log('Ошибка:', json.error || json);
          }
        } catch (e) {
          console.log('Ответ:', data);
        }
        resolve();
      });
    });

    req.on('error', reject);
    req.end();
  });
}

async function main() {
  try {
    console.log('Проверка API для супер-техника...\n');
    const token = await login();
    await getRepairRequests(token);
    console.log('\n✅ Тест завершен');
  } catch (e) {
    console.error('Ошибка:', e.message);
  }
  process.exit(0);
}

main();

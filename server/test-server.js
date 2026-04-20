const http = require('http');

const options = {
  hostname: 'localhost',
  port: 5000,
  path: '/api/repair-requests',
  method: 'GET'
};

console.log('Проверяем сервер на порту 5000...\n');

const req = http.request(options, (res) => {
  console.log('Статус:', res.statusCode);
  
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    try {
      const json = JSON.parse(data);
      console.log('Всего запросов:', json.length);
      json.forEach(r => {
        console.log(`  - ${r._id}: ${r.status} - ${r.equipment?.name || 'N/A'}`);
      });
    } catch (e) {
      console.log('Ответ:', data.substring(0, 200));
    }
    process.exit(0);
  });
});

req.on('error', (e) => {
  console.log('❌ СЕРВЕР НЕ РАБОТАЕТ!');
  console.log('   Ошибка:', e.message);
  console.log('\n   Запустите сервер командой: npm run dev');
  process.exit(1);
});

req.setTimeout(5000, () => {
  console.log('❌ Таймаут - сервер не отвечает');
  req.destroy();
  process.exit(1);
});

req.end();

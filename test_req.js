const http = require('http');

const data = JSON.stringify({
    musicFile: "In the depths of my soul.mp3",
    customLyrics: "In the depths of my soul, a storm is brewing",
    autoImages: true
});

const options = {
    hostname: 'localhost',
    port: 3005,
    path: '/api/generate',
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data)
    }
};

const req = http.request(options, (res) => {
    let responseData = '';
    res.on('data', (d) => responseData += d);
    res.on('end', () => console.log('Response:', responseData));
});

req.on('error', (e) => console.error(e));
req.write(data);
req.end();

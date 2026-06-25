const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');

const PORT = 3001;
const DATA_FILE = path.join(__dirname, 'waitlist-emails.txt');
const FILE_HEADER = 'Project YGC Waitlist\nDate | Name | Email\n\n';

function sendJson(response, statusCode, data) {
  response.writeHead(statusCode, {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json'
  });
  response.end(JSON.stringify(data));
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let body = '';

    request.on('data', (chunk) => {
      body += chunk;
    });

    request.on('end', () => resolve(body));
    request.on('error', reject);
  });
}

async function ensureDataFile() {
  try {
    await fs.access(DATA_FILE);
  } catch {
    await fs.writeFile(DATA_FILE, FILE_HEADER, 'utf8');
  }
}

const server = http.createServer(async (request, response) => {
  if (request.method === 'OPTIONS') {
    sendJson(response, 204, {});
    return;
  }

  if (request.method !== 'POST' || request.url !== '/api/waitlist') {
    sendJson(response, 404, { message: 'Not found' });
    return;
  }

  try {
    const body = await readBody(request);
    const { name, email } = JSON.parse(body);
    const trimmedName = String(name || '').trim();
    const trimmedEmail = String(email || '').trim();
    const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);

    if (!trimmedName || !isValidEmail) {
      sendJson(response, 400, { message: 'Invalid waitlist entry' });
      return;
    }

    await ensureDataFile();

    const line = `${new Date().toLocaleString()} | ${trimmedName} | ${trimmedEmail}\n`;
    await fs.appendFile(DATA_FILE, line, 'utf8');

    sendJson(response, 200, { success: true });
  } catch (error) {
    console.error(error);
    sendJson(response, 500, { message: 'Could not save waitlist entry' });
  }
});

server.listen(PORT, () => {
  console.log(`Waitlist server running on http://localhost:${PORT}`);
  console.log(`Waitlist entries will save to: ${DATA_FILE}`);
});

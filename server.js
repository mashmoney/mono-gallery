import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import db from './db.js';

const PORT = Number(process.env.PORT) || 3000;
const uploadsDir = path.resolve(process.cwd(), 'uploads');
const sessions = new Map();

const app = express();
app.use(express.json());

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 МБ
});

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function checkPassword(password, saved) {
  const [salt, hash] = saved.split(':');
  if (!salt || !hash) return false;
  const oldBuf = Buffer.from(hash, 'hex');
  const newBuf = crypto.scryptSync(password, salt, 64);
  if (oldBuf.length !== newBuf.length) return false;
  return crypto.timingSafeEqual(oldBuf, newBuf);
}

// Проверяем формат файла по первым байтам (JPG, PNG, GIF)
function getExt(buf) {
  if (!buf || buf.length < 8) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return '.jpg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return '.png';
  const head = buf.subarray(0, 6).toString('ascii');
  if (head === 'GIF87a' || head === 'GIF89a') return '.gif';
  return null;
}

function getUserFile(userId, filename) {
  const name = path.basename(filename);
  const userDir = path.resolve(uploadsDir, String(userId));
  const fullPath = path.resolve(userDir, name);
  if (!userDir.startsWith(uploadsDir + path.sep)) return null;
  if (!fullPath.startsWith(userDir + path.sep)) return null;
  return fullPath;
}

function saveFile(userId, buffer, ext) {
  const userDir = path.resolve(uploadsDir, String(userId));
  fs.mkdirSync(userDir, { recursive: true });
  const filename = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`;
  const fullPath = getUserFile(userId, filename);
  fs.writeFileSync(fullPath, buffer);
  return filename;
}

function deleteFile(userId, filename) {
  const fullPath = getUserFile(userId, filename);
  if (fullPath && fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
}

function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const user = sessions.get(token);

  if (!user) {
    return res.status(401).json({ error: 'Нужно войти в аккаунт' });
  }

  req.user = user;
  req.token = token;
  next();
}

app.post('/api/register', (req, res) => {
  const name = (req.body.name || '').trim();
  const email = (req.body.email || '').trim().toLowerCase();
  const password = req.body.password || '';

  if (!name || !email || !email.includes('@') || password.length < 4) {
    return res.status(400).json({ error: 'Заполните имя, почту и пароль (от 4 символов)' });
  }

  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (exists) {
    return res.status(409).json({ error: 'Такая почта уже занята' });
  }

  const resDb = db
    .prepare('INSERT INTO users (name, email, password) VALUES (?, ?, ?)')
    .run(name, email, hashPassword(password));

  const user = { id: Number(resDb.lastInsertRowid), name, email };
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, user);

  res.status(201).json({ token, user });
});

app.post('/api/login', (req, res) => {
  const email = (req.body.email || '').trim().toLowerCase();
  const password = req.body.password || '';

  const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!userRow || !checkPassword(password, userRow.password)) {
    return res.status(401).json({ error: 'Неверная почта или пароль' });
  }

  const user = { id: userRow.id, name: userRow.name, email: userRow.email };
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, user);

  res.json({ token, user });
});

app.post('/api/logout', auth, (req, res) => {
  sessions.delete(req.token);
  res.json({ ok: true });
});


app.get('/api/categories', auth, (req, res) => {
  const rows = db
    .prepare('SELECT * FROM categories WHERE user_id = ? ORDER BY id ASC')
    .all(req.user.id);
  res.json(rows);
});

app.post('/api/categories', auth, (req, res) => {
  const name = (req.body.name || '').trim();
  if (!name) {
    return res.status(400).json({ error: 'Введите название категории' });
  }

  const exists = db
    .prepare('SELECT id FROM categories WHERE user_id = ? AND lower(name) = lower(?)')
    .get(req.user.id, name);

  if (exists) {
    return res.status(409).json({ error: 'Такая категория уже есть' });
  }

  const resDb = db
    .prepare('INSERT INTO categories (user_id, name) VALUES (?, ?)')
    .run(req.user.id, name);

  res.status(201).json({
    id: Number(resDb.lastInsertRowid),
    user_id: req.user.id,
    name,
  });
});

app.get('/api/images', auth, (req, res) => {
  const catId = req.query.category_id ? Number(req.query.category_id) : null;

  let sql = `
    SELECT images.*, categories.name AS category_name
    FROM images
    LEFT JOIN categories ON categories.id = images.category_id AND categories.user_id = images.user_id
    WHERE images.user_id = ?
  `;
  const params = [req.user.id];

  if (catId) {
    sql += ' AND images.category_id = ?';
    params.push(catId);
  }

  sql += ' ORDER BY images.id DESC';
  const rows = db.prepare(sql).all(...params);
  res.json(rows);
});

app.post('/api/images', auth, upload.single('file'), (req, res) => {
  const title = (req.body.title || '').trim();
  const catId = req.body.category_id ? Number(req.body.category_id) : null;

  if (!title) {
    return res.status(400).json({ error: 'Введите название изображения' });
  }
  if (!req.file) {
    return res.status(400).json({ error: 'Выберите файл (JPG, PNG, GIF)' });
  }

  const ext = getExt(req.file.buffer);
  if (!ext) {
    return res.status(400).json({ error: 'Разрешены только JPG, PNG и GIF' });
  }

  if (catId) {
    const cat = db
      .prepare('SELECT id FROM categories WHERE id = ? AND user_id = ?')
      .get(catId, req.user.id);
    if (!cat) {
      return res.status(400).json({ error: 'Категория не найдена' });
    }
  }

  const filename = saveFile(req.user.id, req.file.buffer, ext);
  const date = new Date().toISOString();

  const resDb = db
    .prepare(
      'INSERT INTO images (user_id, category_id, title, filename, upload_date) VALUES (?, ?, ?, ?, ?)'
    )
    .run(req.user.id, catId, title, filename, date);

  res.status(201).json({ id: Number(resDb.lastInsertRowid) });
});

app.put('/api/images/:id', auth, upload.single('file'), (req, res) => {
  const id = Number(req.params.id);
  const title = (req.body.title || '').trim();
  const catId = req.body.category_id ? Number(req.body.category_id) : null;

  const oldImg = db
    .prepare('SELECT * FROM images WHERE id = ? AND user_id = ?')
    .get(id, req.user.id);

  if (!oldImg) {
    return res.status(404).json({ error: 'Изображение не найдено' });
  }
  if (!title) {
    return res.status(400).json({ error: 'Введите название изображения' });
  }

  if (catId) {
    const cat = db
      .prepare('SELECT id FROM categories WHERE id = ? AND user_id = ?')
      .get(catId, req.user.id);
    if (!cat) {
      return res.status(400).json({ error: 'Категория не найдена' });
    }
  }

  let filename = oldImg.filename;
  if (req.file) {
    const ext = getExt(req.file.buffer);
    if (!ext) {
      return res.status(400).json({ error: 'Разрешены только JPG, PNG и GIF' });
    }
    filename = saveFile(req.user.id, req.file.buffer, ext);
    deleteFile(req.user.id, oldImg.filename);
  }

  db.prepare(
    'UPDATE images SET title = ?, category_id = ?, filename = ? WHERE id = ? AND user_id = ?'
  ).run(title, catId, filename, id, req.user.id);

  res.json({ ok: true });
});

app.delete('/api/images/:id', auth, (req, res) => {
  const id = Number(req.params.id);
  const img = db
    .prepare('SELECT * FROM images WHERE id = ? AND user_id = ?')
    .get(id, req.user.id);

  if (!img) {
    return res.status(404).json({ error: 'Изображение не найдено' });
  }

  db.prepare('DELETE FROM images WHERE id = ? AND user_id = ?').run(id, req.user.id);
  deleteFile(req.user.id, img.filename);
  res.json({ ok: true });
});

app.get('/api/images/:id/file', auth, (req, res) => {
  const id = Number(req.params.id);
  const img = db
    .prepare('SELECT * FROM images WHERE id = ? AND user_id = ?')
    .get(id, req.user.id);

  if (!img) {
    return res.status(404).json({ error: 'Не найдено' });
  }

  const fullPath = getUserFile(req.user.id, img.filename);
  if (!fullPath || !fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'Файл не найден' });
  }

  const ext = path.extname(img.filename).toLowerCase();
  const mime = ext === '.png' ? 'image/png' : ext === '.gif' ? 'image/gif' : 'image/jpeg';
  res.setHeader('Content-Type', mime);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(fullPath);
});

app.use((err, _req, res, next) => {
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'Файл больше 10 МБ' });
  }
  if (err) {
    return res.status(400).json({ error: 'Ошибка загрузки' });
  }
  next();
});

async function start() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  };

  app.listen(PORT, () => {
    console.log(`сайтик запущен тута http://localhost:${PORT}`);
  });
}

start();

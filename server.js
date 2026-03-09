require('dotenv').config();
const express    = require('express');
const Database   = require('better-sqlite3');
const nodemailer = require('nodemailer');
const twilio     = require('twilio');
const cors       = require('cors');
const rateLimit  = require('express-rate-limit');
const path       = require('path');

const app  = express();
const PORT = process.env.PORT || 3000;

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Rate limiting — spam se bachao
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20 });
app.use('/api/', limiter);

// ─── Database Setup ───────────────────────────────────────────────────────────
const db = new Database('shanti_niwas.db');

db.exec(`
  CREATE TABLE IF NOT EXISTS enquiries (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    name      TEXT NOT NULL,
    phone     TEXT NOT NULL,
    room_type TEXT,
    message   TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT NOT NULL,
    stars      INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5),
    review     TEXT NOT NULL,
    approved   INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Pre-populate with default reviews if empty
const reviewCount = db.prepare('SELECT COUNT(*) as c FROM reviews').get();
if (reviewCount.c === 0) {
  const insert = db.prepare('INSERT INTO reviews (name, stars, review, approved) VALUES (?,?,?,1)');
  insert.run('Aman',  5, 'Very clean rooms and peaceful environment.');
  insert.run('Rohit', 5, 'Best furnished rooms near Chandigarh.');
  insert.run('Neha',  5, 'Parking and AC facilities are excellent.');
}

// ─── Email Setup ──────────────────────────────────────────────────────────────
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_FROM,
    pass: process.env.EMAIL_PASS,
  },
});

async function sendEmail(subject, htmlBody) {
  try {
    await transporter.sendMail({
      from: `"Shanti Niwas Website" <${process.env.EMAIL_FROM}>`,
      to:   process.env.EMAIL_TO,
      subject,
      html: htmlBody,
    });
    console.log('✅ Email sent:', subject);
  } catch (err) {
    console.error('❌ Email error:', err.message);
  }
}

// ─── WhatsApp Setup (Twilio) ──────────────────────────────────────────────────
const twilioClient = (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN)
  ? twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN)
  : null;

async function sendWhatsApp(message) {
  if (!twilioClient) { console.log('⚠️  WhatsApp not configured, skipping.'); return; }
  try {
    await twilioClient.messages.create({
      from: process.env.TWILIO_WHATSAPP_FROM,
      to:   process.env.TWILIO_WHATSAPP_TO,
      body: message,
    });
    console.log('✅ WhatsApp sent');
  } catch (err) {
    console.error('❌ WhatsApp error:', err.message);
  }
}

// ─── API Routes ───────────────────────────────────────────────────────────────

// POST /api/enquiry — enquiry form submit
app.post('/api/enquiry', async (req, res) => {
  const { name, phone, room_type, message } = req.body;

  if (!name || !phone) {
    return res.status(400).json({ success: false, message: 'Name and phone are required.' });
  }

  // Save to DB
  db.prepare('INSERT INTO enquiries (name, phone, room_type, message) VALUES (?,?,?,?)')
    .run(name.trim(), phone.trim(), room_type || '', message || '');

  const time = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

  // Send Email
  await sendEmail(
    `📩 New Enquiry from ${name} — Shanti Niwas`,
    `
    <div style="font-family:Arial,sans-serif;max-width:500px;padding:24px;border:1px solid #eee;border-radius:8px">
      <h2 style="color:#2d4a3e;margin-bottom:16px">New Room Enquiry</h2>
      <table style="width:100%;border-collapse:collapse">
        <tr><td style="padding:8px 0;color:#666;width:120px"><strong>Name</strong></td><td style="padding:8px 0">${name}</td></tr>
        <tr><td style="padding:8px 0;color:#666"><strong>Phone</strong></td><td style="padding:8px 0"><a href="tel:${phone}">${phone}</a></td></tr>
        <tr><td style="padding:8px 0;color:#666"><strong>Room Type</strong></td><td style="padding:8px 0">${room_type || 'Not specified'}</td></tr>
        <tr><td style="padding:8px 0;color:#666"><strong>Message</strong></td><td style="padding:8px 0">${message || '—'}</td></tr>
        <tr><td style="padding:8px 0;color:#666"><strong>Time</strong></td><td style="padding:8px 0">${time}</td></tr>
      </table>
      <a href="https://wa.me/91${phone.replace(/\D/g,'')}" style="display:inline-block;margin-top:16px;background:#25D366;color:white;padding:10px 20px;border-radius:4px;text-decoration:none;font-weight:bold">Reply on WhatsApp</a>
    </div>
    `
  );

  // Send WhatsApp
  await sendWhatsApp(
    `🏠 *Shanti Niwas — New Enquiry!*\n\n` +
    `👤 Name: ${name}\n` +
    `📞 Phone: ${phone}\n` +
    `🛏️ Room: ${room_type || 'Not specified'}\n` +
    `💬 Message: ${message || '—'}\n` +
    `🕐 Time: ${time}`
  );

  res.json({ success: true, message: 'Enquiry submitted successfully!' });
});

// POST /api/review — submit a review
app.post('/api/review', async (req, res) => {
  const { name, stars, review } = req.body;

  if (!name || !stars || !review) {
    return res.status(400).json({ success: false, message: 'All fields are required.' });
  }
  if (stars < 1 || stars > 5) {
    return res.status(400).json({ success: false, message: 'Stars must be between 1 and 5.' });
  }

  // Save to DB (approved=0, you approve manually or auto-approve)
  db.prepare('INSERT INTO reviews (name, stars, review, approved) VALUES (?,?,?,1)')
    .run(name.trim(), parseInt(stars), review.trim());

  const time = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  const starsStr = '⭐'.repeat(stars);

  // Send Email
  await sendEmail(
    `⭐ New Review from ${name} — Shanti Niwas`,
    `
    <div style="font-family:Arial,sans-serif;max-width:500px;padding:24px;border:1px solid #eee;border-radius:8px">
      <h2 style="color:#2d4a3e;margin-bottom:16px">New Tenant Review</h2>
      <table style="width:100%;border-collapse:collapse">
        <tr><td style="padding:8px 0;color:#666;width:120px"><strong>Name</strong></td><td>${name}</td></tr>
        <tr><td style="padding:8px 0;color:#666"><strong>Rating</strong></td><td>${starsStr} (${stars}/5)</td></tr>
        <tr><td style="padding:8px 0;color:#666"><strong>Review</strong></td><td><em>"${review}"</em></td></tr>
        <tr><td style="padding:8px 0;color:#666"><strong>Time</strong></td><td>${time}</td></tr>
      </table>
    </div>
    `
  );

  // Send WhatsApp
  await sendWhatsApp(
    `⭐ *Shanti Niwas — New Review!*\n\n` +
    `👤 Name: ${name}\n` +
    `${starsStr} Rating: ${stars}/5\n` +
    `💬 "${review}"\n` +
    `🕐 Time: ${time}`
  );

  res.json({ success: true, message: 'Review submitted! Thank you.' });
});

// GET /api/reviews — fetch all approved reviews
app.get('/api/reviews', (req, res) => {
  const reviews = db.prepare(
    'SELECT id, name, stars, review, created_at FROM reviews WHERE approved=1 ORDER BY id DESC'
  ).all();
  res.json({ success: true, reviews });
});

// GET /api/enquiries — fetch all enquiries (protected, simple token)
app.get('/api/enquiries', (req, res) => {
  const token = req.headers['x-admin-token'];
  if (token !== process.env.ADMIN_TOKEN) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }
  const enquiries = db.prepare('SELECT * FROM enquiries ORDER BY created_at DESC').all();
  res.json({ success: true, enquiries });
});

// Catch-all — serve index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ─── Start Server ─────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🏠 Shanti Niwas Backend running on http://localhost:${PORT}`);
  console.log(`📁 Database: shanti_niwas.db`);
  console.log(`📧 Email: ${process.env.EMAIL_FROM || 'Not configured'}`);
  console.log(`📱 WhatsApp: ${process.env.TWILIO_WHATSAPP_TO || 'Not configured'}\n`);
});

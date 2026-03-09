# 🏠 Shanti Niwas — Backend Setup Guide

## Kya kya milega isme
- ✅ Node.js + Express server
- ✅ SQLite database (enquiries + reviews save hoge)
- ✅ Email notification (Gmail se)
- ✅ WhatsApp notification (Twilio se)
- ✅ Rate limiting (spam protection)

---

## Step 1 — Node.js Install karo
Download: https://nodejs.org (LTS version lo)

---

## Step 2 — Project folder setup

```bash
# Ye folder apne computer pe kahi rakh lo
cd shanti-niwas-backend

# Dependencies install karo
npm install
```

---

## Step 3 — .env file banao

`.env.example` file ko copy karke `.env` naam do:

```
PORT=3000

EMAIL_FROM=tumhara_gmail@gmail.com
EMAIL_PASS=xxxx xxxx xxxx xxxx       ← Gmail App Password (neeche bataya hai)
EMAIL_TO=jis_email_pe_chahiye@gmail.com

TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=xxxxxxxxxxxxxxxxx
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
TWILIO_WHATSAPP_TO=whatsapp:+919223900001

ADMIN_TOKEN=koi_bhi_secret_password_rakho
```

---

## Step 4 — Gmail App Password kaise banaye

1. Google Account kholo → **Security**
2. **2-Step Verification** ON karo (agar nahi hai)
3. Neeche **App Passwords** pe click karo
4. App: **Mail**, Device: **Windows Computer** → Generate
5. Jo 16-digit password aaye wo `EMAIL_PASS` mein daalo

---

## Step 5 — Twilio WhatsApp Setup

1. https://twilio.com pe free account banao
2. Console pe jaao → **Account SID** aur **Auth Token** copy karo
3. **Messaging → Try it out → Send a WhatsApp message**
4. Apne WhatsApp se `join <word>` message bhejo sandbox number pe
5. Done! Ab notifications aayenge

---

## Step 6 — HTML file move karo

```
shanti_niwas_final.html  →  shanti-niwas-backend/public/index.html
vid1.mp4 to vid6.mp4     →  shanti-niwas-backend/public/
```

---

## Step 7 — Server start karo

```bash
node server.js
```

Browser mein kholo: **http://localhost:3000**

---

## Step 8 — Live pe deploy karna (Hostinger / VPS)

```bash
# Server pe copy karo sab files
# Node.js install karo server pe
npm install
npm install -g pm2        # background mein chalaane ke liye

pm2 start server.js --name shanti-niwas
pm2 save
pm2 startup
```

---

## Database dekho (enquiries/reviews)

SQLite file: `shanti_niwas.db`

```bash
# Enquiries dekhne ke liye:
curl -H "x-admin-token: TUMHARA_ADMIN_TOKEN" http://localhost:3000/api/enquiries
```

---

## API Endpoints

| Method | URL | Kaam |
|--------|-----|------|
| POST | /api/enquiry | Enquiry submit |
| POST | /api/review | Review submit |
| GET  | /api/reviews | Saare reviews fetch |
| GET  | /api/enquiries | Saari enquiries (admin token chahiye) |

import nodemailer from 'nodemailer'

// Sends emails through Ihle's mail server (SMTP). Settings come from the environment (backend/.env.example);
// without them the shop still runs, it just can't send emails (mailReady() is false).
const { SMTP_HOST, SMTP_USER, SMTP_PASSWORD, MAIL_FROM } = process.env
const SMTP_PORT = Number(process.env.SMTP_PORT) || 587
const production = process.env.NODE_ENV === 'production'

// Where the links in emails lead. Always from the settings, never from the request (a forged Host header could
// otherwise put a stranger's address into an email from Ihle).
const SHOP_URL = (process.env.SHOP_URL || (production ? '' : 'http://localhost:5173')).replace(/\/+$/, '')
export const shopUrl = (path) => (SHOP_URL ? `${SHOP_URL}${path}` : null)

export const mailReady = () => Boolean(SMTP_HOST && MAIL_FROM && SHOP_URL)

let transport
const getTransport = () =>
  (transport ??= nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_PORT === 465, // 465 = encrypted from the start; 587 switches to encryption (STARTTLS)
    requireTLS: production && SMTP_PORT !== 465, // never send the password or a link unencrypted online
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASSWORD } : undefined,
    pool: true, // several emails over one connection
    maxConnections: 2,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  }))

export const sendMail = ({ to, subject, text, html }) => getTransport().sendMail({ from: MAIL_FROM, to, subject, text, html })

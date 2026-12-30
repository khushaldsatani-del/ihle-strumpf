import { escapeHtml, SENDER } from './accessMail.js'

// The email with the code for a new admin password. No link in it: the code is typed into the form of the admin panel.
const TEXTS = {
  de: {
    subject: 'Code für Ihr Admin-Passwort',
    hello: 'Guten Tag,',
    intro: 'hier ist der Code, um ein neues Passwort für den Ihle Admin-Bereich festzulegen. Benutzername: {{username}}',
    valid: 'Der Code ist {{minutes}} Minuten gültig und funktioniert einmal.',
    ignore: 'Sie haben keinen Code angefordert? Dann können Sie diese E-Mail ignorieren. Geben Sie den Code nicht weiter.',
    bye: 'Freundliche Grüße',
  },
  en: {
    subject: 'Code for your admin password',
    hello: 'Hello,',
    intro: 'here is the code to set a new password for the Ihle admin area. Username: {{username}}',
    valid: 'The code is valid for {{minutes}} minutes and works once.',
    ignore: 'You did not request a code? Then you can ignore this email. Do not share the code.',
    bye: 'Kind regards',
  },
}

export function adminCodeMail({ language, username, code, minutes }) {
  const lang = Object.hasOwn(TEXTS, language) ? language : 'de'
  const text = TEXTS[lang]
  const intro = text.intro.replace('{{username}}', () => username)
  const valid = text.valid.replace('{{minutes}}', minutes)
  return {
    subject: text.subject,
    text: [text.hello, '', intro, '', code, '', valid, text.ignore, '', text.bye, ...SENDER].join('\n'),
    html: `<!doctype html><html lang="${lang}"><body style="margin:0;padding:24px;background:#f4f6f9;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.55;color:#16355b">
<div style="max-width:560px;margin:0 auto;padding:32px;background:#ffffff;border-radius:12px">
<p style="margin:0 0 16px">${escapeHtml(text.hello)}</p>
<p style="margin:0 0 24px">${escapeHtml(intro)}</p>
<p style="margin:0 0 24px;font-size:32px;font-weight:bold;letter-spacing:6px">${escapeHtml(code)}</p>
<p style="margin:0 0 24px;font-size:14px">${escapeHtml(valid)}<br>${escapeHtml(text.ignore)}</p>
<p style="margin:0;font-size:14px">${escapeHtml(text.bye)}<br>${SENDER.map(escapeHtml).join('<br>')}</p>
</div></body></html>`,
  }
}

// The email with the link to set a shop password, in the languages of the shop.
const TEXTS = {
  de: {
    subject: 'Ihr Zugang zum Ihle Shop',
    hello: 'Guten Tag,',
    intro: 'bitte legen Sie hier Ihr Passwort für den Ihle Shop fest. Ihre Kundennummer: {{number}}',
    button: 'Passwort festlegen',
    valid: 'Der Link ist {{hours}} Stunden gültig und funktioniert einmal.',
    ignore: 'Sie haben keinen Link angefordert? Dann können Sie diese E-Mail ignorieren.',
    fallback: 'Falls der Button nicht funktioniert, öffnen Sie diese Adresse:',
    bye: 'Freundliche Grüße',
  },
  en: {
    subject: 'Your access to the Ihle shop',
    hello: 'Hello,',
    intro: 'please set your password for the Ihle shop here. Your customer number: {{number}}',
    button: 'Set password',
    valid: 'The link is valid for {{hours}} hours and works once.',
    ignore: 'You did not request a link? Then you can ignore this email.',
    fallback: 'If the button does not work, open this address:',
    bye: 'Kind regards',
  },
  fr: {
    subject: 'Votre accès à la boutique Ihle',
    hello: 'Bonjour,',
    intro: 'veuillez définir ici votre mot de passe pour la boutique Ihle. Votre numéro client : {{number}}',
    button: 'Définir le mot de passe',
    valid: 'Le lien est valable {{hours}} heures et ne fonctionne qu’une seule fois.',
    ignore: 'Vous n’avez pas demandé de lien ? Vous pouvez ignorer cet e-mail.',
    fallback: 'Si le bouton ne fonctionne pas, ouvrez cette adresse :',
    bye: 'Cordialement',
  },
  it: {
    subject: 'Il tuo accesso al negozio Ihle',
    hello: 'Buongiorno,',
    intro: 'imposta qui la tua password per il negozio Ihle. Il tuo numero cliente: {{number}}',
    button: 'Imposta password',
    valid: 'Il link è valido per {{hours}} ore e funziona una sola volta.',
    ignore: 'Non hai richiesto un link? Puoi ignorare questa e-mail.',
    fallback: 'Se il pulsante non funziona, apri questo indirizzo:',
    bye: 'Cordiali saluti',
  },
  es: {
    subject: 'Tu acceso a la tienda Ihle',
    hello: 'Hola:',
    intro: 'Establece aquí tu contraseña para la tienda Ihle. Tu número de cliente: {{number}}',
    button: 'Establecer contraseña',
    valid: 'El enlace es válido durante {{hours}} horas y funciona una sola vez.',
    ignore: '¿No has solicitado ningún enlace? Entonces puedes ignorar este correo.',
    fallback: 'Si el botón no funciona, abre esta dirección:',
    bye: 'Saludos cordiales',
  },
  nl: {
    subject: 'Je toegang tot de Ihle-shop',
    hello: 'Hallo,',
    intro: 'stel hier je wachtwoord voor de Ihle-shop in. Je klantnummer: {{number}}',
    button: 'Wachtwoord instellen',
    valid: 'De link is {{hours}} uur geldig en werkt één keer.',
    ignore: 'Heb je geen link aangevraagd? Dan kun je deze e-mail negeren.',
    fallback: 'Werkt de knop niet? Open dan dit adres:',
    bye: 'Met vriendelijke groet',
  },
  cs: {
    subject: 'Váš přístup do e-shopu Ihle',
    hello: 'Dobrý den,',
    intro: 'zde si prosím nastavte heslo do e-shopu Ihle. Vaše zákaznické číslo: {{number}}',
    button: 'Nastavit heslo',
    valid: 'Odkaz platí {{hours}} hodin a funguje jednou.',
    ignore: 'O odkaz jste nežádali? Pak můžete tento e-mail ignorovat.',
    fallback: 'Pokud tlačítko nefunguje, otevřete tuto adresu:',
    bye: 'S pozdravem',
  },
  ru: {
    subject: 'Ваш доступ к магазину Ihle',
    hello: 'Здравствуйте!',
    intro: 'Пожалуйста, задайте здесь пароль для магазина Ihle. Ваш номер клиента: {{number}}',
    button: 'Задать пароль',
    valid: 'Срок действия ссылки (в часах): {{hours}}. Она работает один раз.',
    ignore: 'Вы не запрашивали ссылку? Тогда просто проигнорируйте это письмо.',
    fallback: 'Если кнопка не работает, откройте этот адрес:',
    bye: 'С уважением',
  },
  sv: {
    subject: 'Din åtkomst till Ihles butik',
    hello: 'Hej!',
    intro: 'Välj ditt lösenord till Ihles butik här. Ditt kundnummer: {{number}}',
    button: 'Välj lösenord',
    valid: 'Länken gäller i {{hours}} timmar och fungerar en gång.',
    ignore: 'Har du inte begärt någon länk? Då kan du bortse från det här mejlet.',
    fallback: 'Om knappen inte fungerar, öppna den här adressen:',
    bye: 'Vänliga hälsningar',
  },
}

export const SENDER = ['Ihle Strumpf', 'Telefon: +49 37369 84690', 'info@ihle-strumpf.de']

export const escapeHtml = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function accessMail({ language, number, link, hours }) {
  const text = Object.hasOwn(TEXTS, language) ? TEXTS[language] : TEXTS.de
  const fill = (line) => line.replace('{{number}}', number).replace('{{hours}}', hours)
  const url = escapeHtml(link)
  return {
    subject: text.subject,
    text: [text.hello, '', fill(text.intro), '', `${text.button}: ${link}`, '', fill(text.valid), text.ignore, '', text.bye, ...SENDER].join('\n'),
    // plain table-free HTML with inline styles: what every mail program shows
    html: `<!doctype html><html lang="${Object.hasOwn(TEXTS, language) ? language : 'de'}"><body style="margin:0;padding:24px;background:#f4f6f9;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.55;color:#16355b">
<div style="max-width:560px;margin:0 auto;padding:32px;background:#ffffff;border-radius:12px">
<p style="margin:0 0 16px">${escapeHtml(text.hello)}</p>
<p style="margin:0 0 24px">${escapeHtml(fill(text.intro))}</p>
<p style="margin:0 0 24px"><a href="${url}" style="display:inline-block;padding:14px 28px;background:#B64558;color:#ffffff;text-decoration:none;border-radius:999px;font-weight:bold">${escapeHtml(text.button)}</a></p>
<p style="margin:0 0 16px;font-size:14px">${escapeHtml(fill(text.valid))}<br>${escapeHtml(text.ignore)}</p>
<p style="margin:0 0 24px;font-size:13px;color:#5c728c">${escapeHtml(text.fallback)}<br><a href="${url}" style="color:#16355b;word-break:break-all">${url}</a></p>
<p style="margin:0;font-size:14px">${escapeHtml(text.bye)}<br>${SENDER.map(escapeHtml).join('<br>')}</p>
</div></body></html>`,
  }
}

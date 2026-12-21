// Privacy policy: a DRAFT written from what the shop's code does, not yet approved by Ihle. Until then the page is only
// shown on the local dev server (see routes.jsx). Text in [square brackets] is information Ihle must still give;
// the page highlights it. A string is a paragraph, an array is a bullet list.
// When Ihle approves: fill in the brackets, add the other languages, remove the `draft` lines (the notice on the page) and switch
// the page on in routes.jsx.
export const PRIVACY = {
  de: {
    draft: 'Entwurf: noch nicht von Ihle freigegeben. Markierte Stellen fehlen noch.',
    status: 'Stand: [Datum]',
    sections: [
      {
        title: 'Verantwortlicher',
        blocks: [
          'Ihle Strumpf GmbH, Reuterweg 1, Gewerbepark Heinzebank, 09429 Wolkenstein',
          'Geschäftsführer: Alexander Burow',
          'Telefon: +49 (0) 37369 84690, E-Mail: info@ihle-strumpf.de',
        ],
      },
      {
        title: 'Datenschutzbeauftragter',
        blocks: ['[Name und E-Mail, oder Abschnitt streichen, wenn keiner bestellt ist]'],
      },
      {
        title: 'Aufruf der Website und Hosting',
        blocks: [
          'Beim Aufruf unserer Website werden technisch notwendige Daten verarbeitet, zum Beispiel IP-Adresse, Datum und Uhrzeit, aufgerufene Seite sowie Browser und Betriebssystem. Das ist nötig, um die Website sicher und zuverlässig bereitzustellen (Art. 6 Abs. 1 lit. f DSGVO).',
          'Wir nutzen dafür diese Dienstleister:',
          [
            'Vercel (USA): Auslieferung der Website',
            'Render (USA): Betrieb des Servers, Standort Frankfurt am Main',
            'Neon (USA): Datenbank, Standort Frankfurt am Main',
          ],
          '[Verträge zur Auftragsverarbeitung, Grundlage für die Übermittlung in die USA und Speicherdauer der Protokolle bestätigen]',
        ],
      },
      {
        title: 'Cookies und Speicherung im Browser',
        blocks: [
          'Wir verwenden nur technisch notwendige Speicherungen, keine Analyse- oder Werbe-Cookies:',
          [
            'Anmelde-Cookie: hält Sie angemeldet, höchstens 12 Stunden',
            'Warenkorb: bis zum Schließen des Browser-Tabs',
            'Sprache und Anzeigeeinstellungen: bis Sie sie im Browser löschen',
          ],
          'Rechtsgrundlage ist § 25 Abs. 2 Nr. 2 TDDDG, für die weitere Verarbeitung Art. 6 Abs. 1 lit. b und f DSGVO.',
        ],
      },
      {
        title: 'Kundenkonto und Bestellungen',
        blocks: [
          'Für Fachhändler verarbeiten wir Kundennummer, Firma, Ansprechpartner, Rechnungs- und Lieferadressen, Telefon, E-Mail, USt-IdNr., Zahlungsart und Preisgruppe. Bei Bestellungen kommen die bestellten Artikel, der Name des Bestellers oder sein Zeichen und Ihre Belegnummer hinzu. Passwörter speichern wir nur verschlüsselt (als Hash).',
          'Zweck ist die Abwicklung Ihrer Bestellungen (Art. 6 Abs. 1 lit. b DSGVO). Bei Ansprechpartnern von Unternehmen ist die Grundlage unser berechtigtes Interesse an der Geschäftsbeziehung (Art. 6 Abs. 1 lit. f DSGVO).',
          'Die Bestelldaten übernehmen wir in unser Warenwirtschaftssystem. Soweit nötig, geben wir Daten an Versand- und Zahlungsdienstleister weiter. [Namen ergänzen]',
        ],
      },
      {
        title: 'Schutz der Anmeldung',
        blocks: [
          'Bei fehlgeschlagenen Anmeldungen speichern wir vorübergehend die Kundennummer, die übermittelte IP-Adresse und die Zahl der Versuche. So schützen wir Konten vor unbefugtem Zugriff (Art. 6 Abs. 1 lit. f DSGVO).',
        ],
      },
      {
        title: 'Karte und Händlersuche',
        blocks: [
          'Unsere Karten nutzen Kartendaten von OpenFreeMap. Dabei wird Ihre IP-Adresse an diesen Dienst übertragen. Wenn Sie einen Ort oder eine Postleitzahl suchen, wird die Eingabe zusammen mit Ihrer IP-Adresse an den Dienst Nominatim der OpenStreetMap Foundation (Großbritannien) gesendet.',
          'Ihren Standort verwenden wir nur, wenn Sie das im Browser erlauben. Sie können die Erlaubnis dort jederzeit widerrufen.',
          '[Rechtsgrundlage bestätigen: Einwilligung oder berechtigtes Interesse]',
        ],
      },
      {
        title: 'Kontakt',
        blocks: [
          'Wenn Sie uns per E-Mail oder Telefon kontaktieren, verarbeiten wir Ihre Angaben, um Ihre Anfrage zu beantworten (Art. 6 Abs. 1 lit. b oder f DSGVO).',
        ],
      },
      {
        title: 'Bewerbungen',
        blocks: [
          'Bewerbungen per E-Mail verarbeiten wir nur für das Bewerbungsverfahren (Art. 6 Abs. 1 lit. b DSGVO). Bei einer Absage löschen wir die Unterlagen spätestens nach [6 Monaten].',
        ],
      },
      {
        title: 'Links zu anderen Anbietern',
        blocks: [
          'Unsere Website enthält Links zu Instagram und Google Maps. Daten werden erst übertragen, wenn Sie den Link anklicken. Es gilt dann die Datenschutzerklärung des jeweiligen Anbieters.',
        ],
      },
      {
        title: 'Speicherdauer',
        blocks: [
          'Wir löschen Daten, sobald sie nicht mehr benötigt werden. Für Geschäftsunterlagen gelten gesetzliche Aufbewahrungsfristen von 6 bis 10 Jahren (§ 257 HGB, § 147 AO).',
        ],
      },
      {
        title: 'Ihre Rechte',
        blocks: [
          'Sie haben das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung und Datenübertragbarkeit (Art. 15 bis 20 DSGVO). Eine Einwilligung können Sie jederzeit für die Zukunft widerrufen.',
          'Widerspruchsrecht: Verarbeiten wir Daten auf Grundlage von Art. 6 Abs. 1 lit. f DSGVO, können Sie aus Gründen, die sich aus Ihrer besonderen Situation ergeben, jederzeit widersprechen (Art. 21 DSGVO).',
          'Sie können sich außerdem bei einer Aufsichtsbehörde beschweren, zum Beispiel bei der Sächsischen Datenschutz- und Transparenzbeauftragten.',
        ],
      },
      {
        title: 'Pflicht zur Angabe und automatisierte Entscheidungen',
        blocks: [
          'Ohne die Daten für Konto und Bestellung können wir Ihre Bestellung nicht bearbeiten. Eine automatisierte Entscheidungsfindung findet nicht statt.',
        ],
      },
    ],
  },
  en: {
    draft: 'Draft: not yet approved by Ihle. Highlighted parts are still missing.',
    status: 'Last updated: [date]',
    sections: [
      {
        title: 'Controller',
        blocks: [
          'Ihle Strumpf GmbH, Reuterweg 1, Gewerbepark Heinzebank, 09429 Wolkenstein, Germany',
          'Managing Director: Alexander Burow',
          'Phone: +49 (0) 37369 84690, e-mail: info@ihle-strumpf.de',
        ],
      },
      {
        title: 'Data protection officer',
        blocks: ['[Name and e-mail, or remove this section if none is appointed]'],
      },
      {
        title: 'Visiting the website and hosting',
        blocks: [
          'When you visit our website, technically necessary data is processed, for example IP address, date and time, the page you open, and your browser and operating system. This is needed to provide the website securely and reliably (Art. 6(1)(f) GDPR).',
          'We use these service providers:',
          [
            'Vercel (USA): delivery of the website',
            'Render (USA): operation of the server, located in Frankfurt am Main',
            'Neon (USA): database, located in Frankfurt am Main',
          ],
          '[Confirm the data processing agreements, the basis for transfers to the USA and how long logs are kept]',
        ],
      },
      {
        title: 'Cookies and browser storage',
        blocks: [
          'We only store what is technically necessary and use no analytics or advertising cookies:',
          [
            'Login cookie: keeps you logged in, for 12 hours at most',
            'Shopping cart: until you close the browser tab',
            'Language and display settings: until you delete them in your browser',
          ],
          'The legal basis is Section 25(2) no. 2 TDDDG, and Art. 6(1)(b) and (f) GDPR for further processing.',
        ],
      },
      {
        title: 'Customer account and orders',
        blocks: [
          'For specialist retailers, we process customer number, company, contact person, billing and delivery addresses, phone, e-mail, VAT ID, payment method and price group. Orders also include the articles ordered, the name or reference of the person ordering, and your document number. We only store passwords in encrypted form (as a hash).',
          'The purpose is to process your orders (Art. 6(1)(b) GDPR). For contact persons at companies, the basis is our legitimate interest in the business relationship (Art. 6(1)(f) GDPR).',
          'We transfer order data to our merchandise management system. Where necessary, we pass data on to shipping and payment service providers. [Add names]',
        ],
      },
      {
        title: 'Protecting the login',
        blocks: [
          'If a login fails, we temporarily store the customer number, the transmitted IP address and the number of attempts. This protects accounts from unauthorised access (Art. 6(1)(f) GDPR).',
        ],
      },
      {
        title: 'Map and dealer search',
        blocks: [
          'Our maps use map data from OpenFreeMap. Your IP address is sent to this service. If you search for a place or postcode, your entry is sent together with your IP address to the Nominatim service of the OpenStreetMap Foundation (United Kingdom).',
          'We only use your location if you allow this in your browser. You can withdraw this permission there at any time.',
          '[Confirm the legal basis: consent or legitimate interest]',
        ],
      },
      {
        title: 'Contact',
        blocks: [
          'If you contact us by e-mail or phone, we process your details to answer your enquiry (Art. 6(1)(b) or (f) GDPR).',
        ],
      },
      {
        title: 'Job applications',
        blocks: [
          'We process applications sent by e-mail only for the application procedure (Art. 6(1)(b) GDPR). If we reject an application, we delete the documents after [6 months] at the latest.',
        ],
      },
      {
        title: 'Links to other providers',
        blocks: [
          'Our website contains links to Instagram and Google Maps. Data is only transferred when you click the link. The privacy policy of that provider then applies.',
        ],
      },
      {
        title: 'Storage period',
        blocks: [
          'We delete data as soon as it is no longer needed. Statutory retention periods of 6 to 10 years apply to business records (Section 257 HGB, Section 147 AO).',
        ],
      },
      {
        title: 'Your rights',
        blocks: [
          'You have the right to access, rectification, erasure, restriction of processing and data portability (Art. 15 to 20 GDPR). You can withdraw consent at any time with effect for the future.',
          'Right to object: if we process data on the basis of Art. 6(1)(f) GDPR, you can object at any time on grounds relating to your particular situation (Art. 21 GDPR).',
          'You can also lodge a complaint with a supervisory authority, for example the Saxon Data Protection and Transparency Commissioner.',
        ],
      },
      {
        title: 'Obligation to provide data and automated decisions',
        blocks: [
          'Without the data for your account and order, we cannot process your order. There is no automated decision-making.',
        ],
      },
    ],
  },
}

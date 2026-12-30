// Addresses of the old website that Google still lists: frontend/vercel.json sends them to the matching new page
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const { redirects } = JSON.parse(readFileSync(new URL('../../frontend/vercel.json', import.meta.url), 'utf8'))

// The sources hold only plain text and groups, so they can be read as regular expressions
const target = (path) => redirects.find(({ source }) => new RegExp(`^${source}$`).test(path))?.destination

test('old addresses lead to the matching new page', () => {
  const expected = {
    '/de': '/',
    '/de/': '/',
    '/en/': '/',
    '/en/startseite.html': '/',
    '/de/startseite/32-nicht-kategorisiert/2-made-in-germany.html': '/',
    '/de/kontakt.html': '/contact',
    '/en/contact.html': '/contact',
    '/de/ansprechpartner.html': '/contact',
    '/de/impressum.html': '/imprint',
    '/en/site-notice.html': '/imprint',
    '/impressum/': '/imprint',
    '/de/privatkunden.html': '/#haendler',
    '/de/struempfe-textilien/diabetes-problemfuss.html': '/products',
    '/de/produkte/diabetes-a-problemfuss.html': '/products',
    '/en/product-details.html': '/products',
    '/en/massanfertigungen/61-ref-no-22-700.html': '/products',
    '/de/unterschenkel-stumpfstrumpf/32-artikel-nr-25-000.html': '/products',
    '/en/kinderarm-stumpfstrumpf.html': '/products',
    '/en/stumpfstrumpf-varianten.html': '/products',
  }
  for (const [path, page] of Object.entries(expected)) assert.equal(target(path), page, path)
})

test('pages, files and the API of the new shop are not redirected', () => {
  const routes = readFileSync(new URL('../../frontend/src/routes.jsx', import.meta.url), 'utf8')
  const pages = [...routes.matchAll(/path="(\/[^"]*)"/g)].map(([, path]) => path.replace(':id', '40000'))
  assert.ok(pages.length > 20)
  for (const path of [...pages, '/api/shop/products', '/assets/index.js', '/assets/es-1.js', '/favicon.svg', '/robots.txt', '/images/hero/slides/diabetic-1000.webp']) {
    assert.equal(target(path), undefined, path)
  }
})

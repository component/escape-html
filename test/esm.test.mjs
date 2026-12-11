import assert from 'assert'
import { describe, it } from 'node:test'
import { createRequire } from 'node:module'

// `require` here resolves through the "require" condition of the `exports`
// map, while the static import below loads index.mjs directly.
const require = createRequire(import.meta.url)

const escapeHtmlEsm = (await import('../index.mjs')).default
const escapeHtmlCjs = require('..')

var singleCharacters = ['&', '<', '>', '"', "'"]
var mixedCharacters = [
  '&foo <> bar "fizz" l\'a',
  '<<>>&&""\'\'',
  'a&b<c>d"e\'f',
  '"bar',
  'foo"',
  "'bar",
  "foo'",
  '<bar',
  'foo<',
  '>bar',
  'foo>',
  '&bar',
  'foo&'
]

var passthrough = [
  '',
  'plain text',
  'Hello, World!',
  'Hello, World&!'
]

// Already-escaped input keeps its existing entities untouched while the
// ampersands themselves are escaped exactly once.
var alreadyEscaped = [
  '&amp;',
  '&quot;',
  '&#39;',
  '&lt;',
  '&gt;',
  '&amp;lt;',
  'foo &amp; bar &lt;b&gt;'
]

var unicode = [
  'äöü',
  '¡Hola!',
  '日本語のテキスト',
  'Ω≈ç√∫˜µ≤≥÷',
  '💩 < 💖',
  '👨‍👩‍👧‍👦 & family',
  // lone surrogates must survive string coercion byte for byte
  '\uD83D',
  'a\uDCA9b',
  // characters adjacent to the escaped set, including other quotes
  '`~!@#$%^*()_+={}[]|\\:;/.'
]

var nonString = [
  undefined,
  0,
  42,
  -1,
  NaN,
  Infinity,
  false,
  true,
  {},
  [],
  { toString: function () { return '<custom & "coercion">' } }
]

var cases = [singleCharacters, mixedCharacters, passthrough, alreadyEscaped,
  unicode, nonString].flat()

var expected = [
  '&amp;', '&lt;', '&gt;', '&quot;', '&#39;',
  '&amp;foo &lt;&gt; bar &quot;fizz&quot; l&#39;a',
  '&lt;&lt;&gt;&gt;&amp;&amp;&quot;&quot;&#39;&#39;',
  'a&amp;b&lt;c&gt;d&quot;e&#39;f',
  '&quot;bar',
  'foo&quot;',
  '&#39;bar',
  'foo&#39;',
  '&lt;bar',
  'foo&lt;',
  '&gt;bar',
  'foo&gt;',
  '&amp;bar',
  'foo&amp;',
  '', 'plain text', 'Hello, World!', 'Hello, World&amp;!',
  '&amp;amp;', '&amp;quot;', '&amp;#39;', '&amp;lt;', '&amp;gt;',
  '&amp;amp;lt;',
  'foo &amp;amp; bar &amp;lt;b&amp;gt;',
  'äöü', '¡Hola!', '日本語のテキスト', 'Ω≈ç√∫˜µ≤≥÷', '💩 &lt; 💖',
  '👨‍👩‍👧‍👦 &amp; family', '\uD83D', 'a\uDCA9b',
  '`~!@#$%^*()_+={}[]|\\:;/.',
  'undefined', '0', '42', '-1', 'NaN', 'Infinity', 'false', 'true',
  '[object Object]', '',
  '&lt;custom &amp; &quot;coercion&quot;&gt;'
]

describe('CommonJS and ESM entry points', function () {
  it('expose a function from both', function () {
    assert.strictEqual(typeof escapeHtmlCjs, 'function')
    assert.strictEqual(typeof escapeHtmlEsm, 'function')
  })

  it('expose the same function', function () {
    assert.strictEqual(escapeHtmlCjs, escapeHtmlEsm)
  })

  it('have an expectation for every case', function () {
    assert.strictEqual(cases.length, expected.length)
  })

  // The `exports` map is a resolution gate, so these deep paths have to be
  // listed explicitly to stay reachable for existing consumers.
  it('keep deep paths and package.json resolvable', function () {
    assert.strictEqual(require('escape-html/index.js'), escapeHtmlCjs)
    assert.strictEqual(typeof require('escape-html/package.json').version,
      'string')
  })

  cases.forEach(function (input, i) {
    var want = expected[i]

    describe('with ' + label(input), function () {
      it('require() matches the expected output', function () {
        assert.strictEqual(escapeHtmlCjs(input), want)
      })

      it('import matches the expected output', function () {
        assert.strictEqual(escapeHtmlEsm(input), want)
      })

      it('both entry points agree', function () {
        assert.strictEqual(escapeHtmlCjs(input), escapeHtmlEsm(input))
      })
    })
  })
})

function label (input) {
  return typeof input === 'string'
    ? JSON.stringify(input)
    : String(input) + ' (' + typeof input + ')'
}

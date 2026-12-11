/**
 * Compares the shipped character-loop implementation (index.js, loaded as-is)
 * against a single-regex replace for the same escaping rules, as proposed in
 * issue #28.
 *
 * Usage: node benchmark/compare.js [iterations]
 */

'use strict'

var charLoop = require('..')

var ITERATIONS = Number(process.argv[2]) || 1e6
var SAMPLES = 7
var REGEXP = /["&'<>]/g
var REPLACEMENTS = {
  '"': '&quot;',
  '&': '&amp;',
  "'": '&#39;',
  '<': '&lt;',
  '>': '&gt;'
}

function replaceFn (c) {
  return REPLACEMENTS[c]
}

function regex (string) {
  return ('' + string).replace(REGEXP, replaceFn)
}

var corpus = {
  'no special characters': 'Hello, World!',
  'single special character': 'Hello, World&!',
  'many special characters': "'&quot;'&>h<e>&<y>"
}

var implementations = {
  'char loop (current)': charLoop,
  'single regex (#28)': regex
}

// Both candidates must agree before any timing is worth reading.
Object.keys(corpus).forEach(function (name) {
  var input = corpus[name]
  if (charLoop(input) !== regex(input)) {
    throw new Error('implementations disagree on "' + name + '": ' +
      charLoop(input) + ' !== ' + regex(input))
  }
})

function measure (fn, input) {
  var sink = 0
  var best = Infinity

  // Warm up so the numbers reflect steady state, not interpreter start-up.
  for (var w = 0; w < 2; w++) {
    for (var i = 0; i < ITERATIONS; i++) sink += fn(input).length
  }

  for (var sample = 0; sample < SAMPLES; sample++) {
    var start = process.hrtime.bigint()
    for (var j = 0; j < ITERATIONS; j++) sink += fn(input).length
    var elapsed = Number(process.hrtime.bigint() - start) / 1e9
    if (elapsed < best) best = elapsed
  }

  return { opsPerSec: ITERATIONS / best, sink: sink }
}

console.log(
  'node %s, %d iterations per sample, best of %d samples, ops/sec\n',
  process.versions.node, ITERATIONS, SAMPLES)

var rows = Object.keys(corpus).map(function (name) {
  var input = corpus[name]
  var row = { case: name }

  Object.keys(implementations).forEach(function (label) {
    row[label] = measure(implementations[label], input).opsPerSec
  })

  var base = row['char loop (current)']
  row['regex speedup'] = (row['single regex (#28)'] / base).toFixed(2) + 'x'
  return row
})

var columns = ['case'].concat(Object.keys(implementations), 'regex speedup')

console.table(rows, columns)

var labels = Object.keys(implementations)
var overall = labels.reduce(function (acc, label) {
  acc[label] = rows.reduce(function (sum, row) { return sum + row[label] }, 0) /
    rows.length
  return acc
}, {})

console.log('\nmean throughput across all cases -> %s',
  (overall['single regex (#28)'] / overall['char loop (current)'])
    .toFixed(2) + 'x')

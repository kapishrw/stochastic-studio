// The Studio loads classic scripts into the same global environment. Use the
// real application code in isolated canvas/DOM fixtures, and fail immediately
// when a boundary moves rather than silently slicing at index -1.
const assert = require('node:assert/strict')
const { Script } = require('node:vm')
function between(source, from, to) {
  const start = source.indexOf(from)
  const end = source.indexOf(to, start + from.length)
  assert.ok(start >= 0 && end > start, 'Missing source boundary ' + from + ' … ' + to)
  return source.slice(start, end)
}

// Read a declaration or handler across line breaks, including nested bodies.
function statement(source, marker) {
  const start = source.indexOf(marker)
  assert.notEqual(start, -1, 'Missing statement ' + marker)
  const lines = source.slice(start).split('\n')
  let body = ''
  for (const line of lines) {
    body += line + '\n'
    try {
      new Script(body)
      return body
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
    }
  }
  throw new Error('Incomplete statement ' + marker)
}
module.exports = { between, statement }

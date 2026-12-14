const assert = require('node:assert/strict')
const fs = require('node:fs')
const test = require('node:test')
const ts = require('typescript')
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')

for (const extension of ['.ts', '.tsx']) {
	require.extensions[extension] = (module, filename) => {
		const source = fs.readFileSync(filename, 'utf8')
		const { outputText } = ts.transpileModule(source, {
			compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
			fileName: filename,
		})
		module._compile(outputText, filename)
	}
}

const { isDebugEnabled, isWindowDebugEnabled, completeDebugDeck } = require('../src/player/debug.ts')
const { createRoundDeck } = require('../src/game/roundFlow.ts')

test('debug controls require the opt-in parameter on a local host', () => {
	for (const hostname of ['localhost', '127.0.0.1', '[::1]']) {
		assert.equal(isDebugEnabled({ hostname, search: '?debug=1' }), true)
		assert.equal(isDebugEnabled({ hostname, search: '?debug=0' }), false)
		assert.equal(isDebugEnabled({ hostname, search: '' }), false)
	}
	assert.equal(isDebugEnabled({ hostname: 'example.com', search: '?debug=1' }), false)
	assert.equal(isDebugEnabled({ hostname: 'localhost.example.com', search: '?debug=1' }), false)
	assert.equal(isDebugEnabled({ hostname: 'localhost', search: '' }, { hostname: 'localhost', search: '?debug=1' }), true)
	assert.equal(isDebugEnabled({ hostname: 'localhost', search: '' }, { hostname: 'example.com', search: '?debug=1' }), false)
	assert.equal(isDebugEnabled({ hostname: 'example.com', search: '' }, { hostname: 'localhost', search: '?debug=1' }), false)
})

test('cross-origin parent access cannot break or enable debug mode', () => {
	const parent = { location: { get hostname() { throw new Error('cross-origin') } } }
	assert.equal(isWindowDebugEnabled({ location: { hostname: 'localhost', search: '' }, parent }), false)
	assert.equal(isWindowDebugEnabled({ location: { hostname: 'localhost', search: '?debug=1' }, parent }), true)
})

test('debug completion retains existing matches and numbers all remaining pairs', () => {
	const pairs = [
		{ id: 'a', left: 'a1', right: 'a2' },
		{ id: 'b', left: 'b1', right: 'b2' },
		{ id: 'c', left: 'c1', right: 'c2' },
	]
	const deck = createRoundDeck(3, pairs, () => 0).map((card) => card.pairId === 'b'
		? { ...card, matched: true, revealed: true, matchNumber: 1 }
		: card)
	const completed = completeDebugDeck(deck)
	assert.ok(completed.every((card) => card.revealed && card.matched))
	assert.ok(deck.some((card) => !card.matched), 'the original deck is not mutated')
	const numbers = pairs.map((pair) => completed.filter((card) => card.pairId === pair.id).map((card) => card.matchNumber))
	assert.deepEqual(numbers[1], [1, 1])
	assert.equal(numbers[0][0], numbers[0][1])
	assert.equal(numbers[2][0], numbers[2][1])
	assert.equal(new Set(numbers.map((pair) => pair[0])).size, 3)
})

test('the initial player screen does not expose debug controls', () => {
	const PlayerApp = require('../src/player/App.tsx').default
	const { DEFAULT_SETTINGS, emptyPairs } = require('../src/game/qset.ts')
	const markup = renderToStaticMarkup(React.createElement(PlayerApp, {
		title: 'Example', pairs: emptyPairs(), settings: DEFAULT_SETTINGS,
	}))
	assert.doesNotMatch(markup, /Debug controls/)
})

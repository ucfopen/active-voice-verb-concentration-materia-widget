const assert = require('node:assert/strict')
const fs = require('node:fs')
const test = require('node:test')
const ts = require('typescript')
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')

// Transpile the project's TypeScript for Node without adding a separate test runner.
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

const { DEFAULT_SETTINGS, emptyPairs, parsePairs, parsePlayablePairs, parseSettings, serializePairs } = require('../src/game/qset.ts')
const RoundComplete = require('../src/player/screens/RoundComplete.tsx').default
const GameComplete = require('../src/player/screens/GameComplete.tsx').default
const Instructions = require('../src/player/screens/Instructions.tsx').default

const pairs = emptyPairs().map((pair, index) => ({
	...pair, itemId: index + 1, left: `Question ${index + 1}`, right: `Answer ${index + 1}`,
}))
const legacy = {
	...serializePairs(pairs, 'Example', DEFAULT_SETTINGS),
	options: { format: 'concentration-pairs-v1' },
}

test('legacy games keep their visible timer and pairs when migrated', () => {
	assert.deepEqual(parseSettings(legacy), { showTimer: true, mismatchHideSeconds: null })
	assert.equal(parsePlayablePairs(legacy, 1).length, 8)
	const migrated = serializePairs(parsePairs(legacy), 'Example', parseSettings(legacy))
	assert.deepEqual(parseSettings(migrated), { showTimer: true, mismatchHideSeconds: null })
	assert.deepEqual(parsePairs(migrated).map((pair) => pair.itemId), pairs.map((pair) => pair.itemId))
})

test('timer preference survives save and load for both values', () => {
	for (const showTimer of [true, false]) {
		const saved = serializePairs(pairs, 'Example', { showTimer })
		assert.deepEqual(parseSettings(saved), { showTimer, mismatchHideSeconds: null })
		assert.equal(parsePlayablePairs(saved, 2).length, 8)
	}
})

test('mismatch delay supports previous games and the full allowed range', () => {
	const earlierV2 = serializePairs(pairs, 'Example', { showTimer: false })
	assert.deepEqual(parseSettings(earlierV2), { showTimer: false, mismatchHideSeconds: null })
	for (const mismatchHideSeconds of [null, 1, 5, 10]) {
		const settings = { showTimer: true, mismatchHideSeconds }
		assert.deepEqual(parseSettings(serializePairs(pairs, 'Example', settings)), settings)
	}
	for (const mismatchHideSeconds of [0, 11, 1.5, '3', false]) {
		const saved = serializePairs(pairs, 'Example', { showTimer: true, mismatchHideSeconds })
		assert.equal(parseSettings(saved), null)
		assert.equal(parsePlayablePairs(saved, 2), null)
	}
})

test('instructions explain the configured mismatch behavior', () => {
	const untimed = renderToStaticMarkup(React.createElement(Instructions, { mismatchHideSeconds: null, onStart() {} }))
	const timed = renderToStaticMarkup(React.createElement(Instructions, { mismatchHideSeconds: 3, onStart() {} }))
	assert.match(untimed, /Non-matches flip back when you choose another card/)
	assert.match(timed, /Non-matches flip back after 3 seconds, or when you choose another card/)
})

test('malformed settings and unsupported versions are rejected', () => {
	const saved = serializePairs(pairs, 'Example', { showTimer: false })
	saved.options.settings.showTimer = 'false'
	assert.equal(parseSettings(saved), null)
	assert.equal(parsePairs(saved), null)
	assert.equal(parsePlayablePairs(legacy, 999), null)
})

test('round completion and results hide all time readouts when disabled', () => {
	const roundProps = { level: 1, minutes: 1, seconds: 23, isFinalRound: false, onViewAnswers() {}, onNextLevel() {} }
	const resultProps = { levelTimes: [83], onPlayAgain() {} }
	const hiddenRound = renderToStaticMarkup(React.createElement(RoundComplete, { ...roundProps, showTimer: false }))
	const visibleRound = renderToStaticMarkup(React.createElement(RoundComplete, { ...roundProps, showTimer: true }))
	const hiddenResults = renderToStaticMarkup(React.createElement(GameComplete, { ...resultProps, showTimer: false }))
	const visibleResults = renderToStaticMarkup(React.createElement(GameComplete, { ...resultProps, showTimer: true }))
	assert.match(hiddenRound, /You finished Level 1\./)
	assert.doesNotMatch(hiddenRound, /seconds|minute/)
	assert.match(visibleRound, /23 seconds/)
	assert.doesNotMatch(hiddenResults, /Time for each level|1:23/)
	assert.match(visibleResults, /1:23/)
})

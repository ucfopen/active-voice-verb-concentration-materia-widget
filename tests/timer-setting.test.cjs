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

const { DEFAULT_SETTINGS, buildPairSchedule, defaultPairsPerLevel, emptyPairs, inferPairRule, parsePairs, parsePlayablePairs, parseSettings, serializeExplicitPairs, serializePairs } = require('../src/game/qset.ts')
const RoundComplete = require('../src/player/screens/RoundComplete.tsx').default
const GameComplete = require('../src/player/screens/GameComplete.tsx').default
const GameCounters = require('../src/player/components/GameCounters.tsx').default
const Instructions = require('../src/player/screens/Instructions.tsx').default
const SettingInfo = require('../src/creator/SettingInfo.tsx').default
const CreatorApp = require('../src/creator/App.tsx').default
const ExplicitCreator = require('../src/creator/ExplicitCreator.tsx').default
const PlayerApp = require('../src/player/App.tsx').default
const { createRoundDeck, selectLevelPairs, shufflePairs } = require('../src/game/roundFlow.ts')

const pairs = emptyPairs().map((pair, index) => ({
	...pair, itemId: index + 1, left: `Question ${index + 1}`, right: `Answer ${index + 1}`,
}))
const legacy = {
	...serializePairs(pairs, 'Example', DEFAULT_SETTINGS),
	options: { format: 'concentration-pairs-v1' },
}

test('setting information starts collapsed with an accessible button', () => {
	const markup = renderToStaticMarkup(React.createElement(SettingInfo, { label: 'elapsed time' }, 'More details'))
	assert.match(markup, /aria-label="More information about elapsed time"/)
	assert.match(markup, /aria-expanded="false"/)
	assert.doesNotMatch(markup, /More details/)
})

test('legacy games keep their visible timer and pairs when migrated', () => {
	assert.deepEqual(parseSettings(legacy), { ...DEFAULT_SETTINGS, pairOrder: 'ordered' })
	assert.equal(parsePlayablePairs(legacy, 1).length, 8)
	const migrated = serializePairs(parsePairs(legacy), 'Example', parseSettings(legacy))
	assert.deepEqual(parseSettings(migrated), { ...DEFAULT_SETTINGS, pairOrder: 'ordered' })
	assert.deepEqual(parsePairs(migrated).map((pair) => pair.itemId), pairs.map((pair) => pair.itemId))
})

test('timer preference survives save and load for both values', () => {
	for (const showTimer of [true, false]) {
		const saved = serializePairs(pairs, 'Example', { ...DEFAULT_SETTINGS, showTimer })
		assert.deepEqual(parseSettings(saved), { ...DEFAULT_SETTINGS, showTimer })
		assert.equal(parsePlayablePairs(saved, 2).length, 8)
	}
})

test('legacy miss-scoring options are ignored; games use completion-only credit', () => {
	const oldAutomatic = serializePairs(pairs, 'Example', DEFAULT_SETTINGS)
	oldAutomatic.options.settings.scoringMode = 'attempts'
	oldAutomatic.options.settings.freeMismatchesPerPair = 5
	assert.deepEqual(parseSettings(oldAutomatic), DEFAULT_SETTINGS)

	const oldExplicit = serializeExplicitPairs(pairs, 'Example', DEFAULT_SETTINGS, 'separate', [[0, 1]])
	oldExplicit.options.settings.scoringMode = 'attempts'
	oldExplicit.options.settings.freeMismatchesPerLevel = 5
	const parsedExplicit = parseSettings(oldExplicit)
	assert.ok(parsedExplicit)
	assert.equal('scoringMode' in parsedExplicit, false)
	assert.equal('freeMismatchesPerPair' in parsedExplicit, false)
})

test('mismatch delay supports previous games and the full allowed range', () => {
	const earlierV2 = serializePairs(pairs, 'Example', { showTimer: false })
	assert.deepEqual(parseSettings(earlierV2), { ...DEFAULT_SETTINGS, showTimer: false, pairOrder: 'ordered' })
	for (const mismatchHideSeconds of [null, 1, 5, 10]) {
		const settings = { ...DEFAULT_SETTINGS, mismatchHideSeconds }
		assert.deepEqual(parseSettings(serializePairs(pairs, 'Example', settings)), settings)
	}
	for (const mismatchHideSeconds of [0, 11, 1.5, '3', false]) {
		const saved = serializePairs(pairs, 'Example', { showTimer: true, mismatchHideSeconds })
		assert.equal(parseSettings(saved), null)
		assert.equal(parsePlayablePairs(saved, 2), null)
	}
})

test('level count defaults for previous games and supports the full range', () => {
	const earlierV2 = serializePairs(pairs, 'Example', { showTimer: false, mismatchHideSeconds: 2 })
	assert.equal(parseSettings(earlierV2).levelCount, 6)
	for (const levelCount of [1, 6, 10]) {
		const settings = { ...DEFAULT_SETTINGS, levelCount, pairsPerLevel: defaultPairsPerLevel(levelCount) }
		assert.deepEqual(parseSettings(serializePairs(pairs, 'Example', settings)), settings)
	}
	for (const levelCount of [0, 11, 1.5, '3', null, false]) {
		const saved = serializePairs(pairs, 'Example', { ...DEFAULT_SETTINGS, levelCount })
		assert.equal(parseSettings(saved), null)
	}
})

test('level count controls the player progress bar and game instructions', () => {
	for (const levelCount of [1, 6, 10]) {
		const markup = renderToStaticMarkup(React.createElement(PlayerApp, {
			title: 'Example', pairs, settings: { ...DEFAULT_SETTINGS, levelCount },
		}))
		assert.equal((markup.match(/class="round inactive"/g) || []).length, levelCount)
		assert.match(markup, levelCount === 1 ? /Complete the level to finish/ : new RegExp(`Complete all ${levelCount} levels`))
	}
})

test('extra levels continue with all eight pairs', () => {
	assert.equal(createRoundDeck(3, pairs).length, 6)
	assert.equal(createRoundDeck(8, pairs).length, 16)
	assert.equal(createRoundDeck(8, pairs).length, 16)
})

test('pair schedules save custom cumulative counts and reject invalid schedules', () => {
	const settings = { ...DEFAULT_SETTINGS, levelCount: 3, pairsPerLevel: [2, 4, 4], pairRule: null }
	assert.deepEqual(parseSettings(serializePairs(pairs, 'Example', settings)), settings)
	assert.deepEqual(settings.pairsPerLevel.map((count) => createRoundDeck(count, pairs).length), [4, 8, 8])
	for (const pairsPerLevel of [[2, 4], [2, 4, 3], [1, 3, 4], [2, 4, 9], [2, 3.5, 4]]) {
		assert.equal(parseSettings(serializePairs(pairs, 'Example', { ...settings, pairsPerLevel })), null)
	}
})

test('simple rules produce equal or increasing levels and stop at eight pairs', () => {
	assert.deepEqual(buildPairSchedule(4, { startingPairs: 3, increase: 0 }), [3, 3, 3, 3])
	assert.deepEqual(buildPairSchedule(5, { startingPairs: 2, increase: 2 }), [2, 4, 6, 8, 8])
	assert.deepEqual(inferPairRule([3, 4, 5, 6, 7, 8, 8]), { startingPairs: 3, increase: 1 })
	assert.equal(inferPairRule([2, 4, 4]), null)
})

test('rules and selection modes survive saving, including one-level games', () => {
	for (const pairSelection of ['cumulative', 'random']) {
		for (const increase of [0, 1]) {
			const pairRule = { startingPairs: 3, increase }
			const settings = { ...DEFAULT_SETTINGS, levelCount: 1, pairSelection, pairRule, pairsPerLevel: buildPairSchedule(1, pairRule) }
			assert.deepEqual(parseSettings(serializePairs(pairs, 'Example', settings)), settings)
		}
	}
	const invalid = { ...DEFAULT_SETTINGS, pairSelection: 'unknown' }
	assert.equal(parseSettings(serializePairs(pairs, 'Example', invalid)), null)
	const inconsistent = { ...DEFAULT_SETTINGS, pairRule: { startingPairs: 4, increase: 0 } }
	assert.equal(parseSettings(serializePairs(pairs, 'Example', inconsistent)), null)
})

test('creator shows simple settings and preserves older custom schedules', () => {
	const normal = renderToStaticMarkup(React.createElement(CreatorApp, { initialTitle: 'Example', initialPairs: pairs, initialSettings: DEFAULT_SETTINGS }))
	assert.match(normal, /Starting pairs/)
	assert.match(normal, /Increase pairs in each level/)
	assert.match(normal, /Keep earlier pairs/)
	assert.match(normal, /Choose randomly each level/)
	assert.doesNotMatch(normal, /Pairs per level<\/summary>/)
	const equalSettings = { ...DEFAULT_SETTINGS, pairRule: { startingPairs: 3, increase: 0 }, pairsPerLevel: [3, 3, 3, 3, 3, 3] }
	const equal = renderToStaticMarkup(React.createElement(CreatorApp, { initialTitle: 'Example', initialPairs: pairs, initialSettings: equalSettings }))
	assert.match(equal, /Pairs per level/)
	assert.match(equal, /Use the same pairs/)
	assert.doesNotMatch(equal, /Starting pairs/)
	const customSettings = { ...DEFAULT_SETTINGS, levelCount: 3, pairsPerLevel: [2, 4, 4], pairRule: null }
	const custom = renderToStaticMarkup(React.createElement(CreatorApp, { initialTitle: 'Example', initialPairs: pairs, initialSettings: customSettings }))
	assert.match(custom, /custom pair count for each level: 2, 4, 4/)
	assert.match(custom, /Replace with standard settings/)
})

test('both creator flows do not offer miss-based grading', () => {
	const completion = renderToStaticMarkup(React.createElement(CreatorApp, { initialTitle: 'Example', initialPairs: pairs, initialSettings: DEFAULT_SETTINGS }))
	assert.doesNotMatch(completion, /Score based on mismatches|free-mismatches|attempt-scoring/)
	const explicit = renderToStaticMarkup(React.createElement(ExplicitCreator, {
		initialTitle: 'Example', initialPairs: pairs.slice(0, 3), initialSettings: DEFAULT_SETTINGS,
		initialLevels: [['pair-1', 'pair-2']], initialLevelMode: 'separate',
	}))
	assert.doesNotMatch(explicit, /Score based on mismatches|free-mismatches|attempt-scoring/)
})

test('explicit levels save and reload exact selected pairs in either mode', () => {
	for (const mode of ['additive', 'separate']) {
		const levels = mode === 'additive' ? [[0, 2], [0, 2, 4]] : [[0, 2], [1, 3]]
		const saved = serializeExplicitPairs(pairs, 'Example', DEFAULT_SETTINGS, mode, levels)
		const parsed = parseSettings(saved)
		assert.equal(parsed.levelMode, mode)
		assert.deepEqual(parsed.manualLevels, levels)
		assert.deepEqual(parsed.pairsPerLevel, levels.map((level) => level.length))
		assert.equal(parsePlayablePairs(saved, 3).length, 8)
		for (const level of levels) {
			const selected = level.map((index) => parsePairs(saved)[index])
			const deck = createRoundDeck(selected.length, selected, () => 0)
			assert.deepEqual(new Set(deck.map((card) => card.pairId)), new Set(selected.map((pair) => pair.id)))
		}
	}
})

test('explicit levels reject invalid references, sizes and broken carry-over', () => {
	for (const levels of [[[0]], [[0, 0]], [[0, 8]], [[0, 1], [1, 2]], [[0, 1, 2, 3, 4, 5, 6, 7, 0]]]) {
		assert.equal(parseSettings(serializeExplicitPairs(pairs, 'Example', DEFAULT_SETTINGS, 'additive', levels)), null)
	}
	assert.notEqual(parseSettings(serializeExplicitPairs(pairs, 'Example', DEFAULT_SETTINGS, 'separate', [[0, 1], [1, 2]])), null)
})

test('explicit levels allow a larger library but at most eight pairs per level', () => {
	const library = Array.from({ length: 80 }, (_, index) => ({ id: `pair-${index + 1}`, itemId: null, left: `First ${index}`, right: `Match ${index}` }))
	const saved = serializeExplicitPairs(library, 'Example', DEFAULT_SETTINGS, 'separate', [[0, 1], [78, 79]])
	assert.equal(parsePlayablePairs(saved, 3).length, 80)
	assert.equal(parsePlayablePairs(serializeExplicitPairs([...library, { id: 'pair-81', itemId: null, left: 'a', right: 'b' }], 'Example', DEFAULT_SETTINGS, 'separate', [[0, 1]]), 3), null)
})

test('manual creator shows pair library and exact level selections without a dot separator', () => {
	const initialPairs = pairs.slice(0, 3)
	const markup = renderToStaticMarkup(React.createElement(ExplicitCreator, { initialTitle: 'Example', initialPairs, initialSettings: DEFAULT_SETTINGS, initialLevels: [['pair-1', 'pair-3']], initialLevelMode: 'separate' }))
	assert.match(markup, /Matching pairs/)
	assert.match(markup, /Level 1/)
	assert.match(markup, /Level 1: 2 pairs/)
	assert.match(markup, /Choose separately/)
	assert.match(markup, /Show in levels/)
	assert.doesNotMatch(markup, /aria-labelledby="levels-heading"/)
	assert.match(markup, /3 pairs in the library/)
	assert.match(markup, /Each level can use 2 to 8 pairs/)
	assert.match(markup, /1 pair is not used in any level/)
	assert.match(markup, /Not used in any level/)
	assert.match(markup, /<details class="game-settings optional-settings">/)
	assert.doesNotMatch(markup, /\u00b7/)
})

test('additive games show each pair’s first level inside its editor', () => {
	const initialPairs = pairs.slice(0, 3)
	const markup = renderToStaticMarkup(React.createElement(ExplicitCreator, {
		initialTitle: 'Example', initialPairs, initialSettings: DEFAULT_SETTINGS,
		initialLevels: [['pair-1', 'pair-2'], ['pair-1', 'pair-2', 'pair-3']], initialLevelMode: 'additive',
	}))
	assert.match(markup, /First appears in/)
	assert.match(markup, /name="first-level-pair-3"/)
	assert.match(markup, /Level 2: 3 pairs/)
	assert.match(markup, /It will also appear in later levels/)
})

test('creator explains the whole-game limit for additive levels with a larger library', () => {
	const library = Array.from({ length: 9 }, (_, index) => ({ id: `pair-${index + 1}`, itemId: null, left: `First ${index}`, right: `Match ${index}` }))
	const props = { initialTitle: 'Example', initialPairs: library, initialSettings: DEFAULT_SETTINGS, initialLevels: [['pair-1', 'pair-2']] }
	const additive = renderToStaticMarkup(React.createElement(ExplicitCreator, { ...props, initialLevelMode: 'additive' }))
	const separate = renderToStaticMarkup(React.createElement(ExplicitCreator, { ...props, initialLevelMode: 'separate' }))
	assert.match(additive, /at most 8 different pairs can appear across the game/)
	assert.match(additive, /7 pairs are not used in any level/)
	assert.doesNotMatch(separate, /at most 8 different pairs can appear across the game/)
})

test('variable pair lists save and play when the schedule fits the available pairs', () => {
	for (const count of [2, 3, 5, 8]) {
		const pairRule = { startingPairs: 2, increase: 1 }
		const settings = { ...DEFAULT_SETTINGS, pairRule, pairsPerLevel: buildPairSchedule(6, pairRule, count) }
		const saved = serializePairs(pairs.slice(0, count), 'Example', settings)
		assert.deepEqual(parseSettings(saved), settings)
		assert.equal(parsePlayablePairs(saved, 2).length, count)
		assert.equal(settings.pairsPerLevel.at(-1), Math.min(count, 7))
		assert.equal(createRoundDeck(settings.pairsPerLevel.at(-1), parsePairs(saved)).length, Math.min(count, 7) * 2)
	}
})

test('invalid pair counts and schedules that require unavailable pairs are rejected', () => {
	const validRule = { startingPairs: 2, increase: 1 }
	for (const count of [0, 1]) {
		const saved = serializePairs(pairs.slice(0, count), 'Example', { ...DEFAULT_SETTINGS, pairRule: validRule, pairsPerLevel: [2, 2, 2, 2, 2, 2] })
		assert.equal(parsePlayablePairs(saved, 2), null)
	}
	const tooFew = serializePairs(pairs.slice(0, 3), 'Example', DEFAULT_SETTINGS)
	assert.equal(parsePlayablePairs(tooFew, 2), null)
	assert.equal(parsePairs({ ...legacy, items: legacy.items.slice(0, 3) }), null)
})

test('pair editor displays character limits without truncating older card text', () => {
	const longText = 'x'.repeat(501)
	const olderPairs = pairs.map((pair, index) => index === 0 ? { ...pair, left: longText } : pair)
	const oldQset = { ...legacy, items: serializePairs(olderPairs, 'Example', DEFAULT_SETTINGS).items }
	assert.equal(parsePlayablePairs(oldQset, 1)[0].left, longText)
	const markup = renderToStaticMarkup(React.createElement(CreatorApp, { initialTitle: 'Example', initialPairs: olderPairs, initialSettings: DEFAULT_SETTINGS }))
	assert.match(markup, /501 \/ 500/)
	assert.match(markup, /Shorten this card to 500 characters or fewer/)
	assert.match(markup, /maxlength="500"/i)
	assert.match(markup, new RegExp(longText))
	const variableMarkup = renderToStaticMarkup(React.createElement(CreatorApp, { initialTitle: 'Example', initialPairs: olderPairs.slice(0, 3), initialSettings: DEFAULT_SETTINGS }))
	assert.match(variableMarkup, /Remove pair 1/)
	assert.match(variableMarkup, /Add a pair/)
})

test('the standard creator uses the original eight-pair layout with game settings', () => {
	const markup = renderToStaticMarkup(React.createElement(CreatorApp, { initialTitle: 'Example', initialPairs: pairs, initialSettings: DEFAULT_SETTINGS }))
	assert.doesNotMatch(markup, /Enter matching pairs for your game/)
	assert.doesNotMatch(markup, /Enter eight matching pairs/)
	assert.match(markup, /Game settings/)
	assert.equal((markup.match(/class="pair-editor"/g) || []).length, 8)
	assert.doesNotMatch(markup, /Add a pair|Remove pair 1|First appears in/)
})

test('older saved games preserve their original pair introduction order', () => {
	for (const saved of [legacy, serializePairs(pairs, 'Example', { showTimer: true, mismatchHideSeconds: null, levelCount: 6 })]) {
		const settings = parseSettings(saved)
		assert.equal(settings.pairOrder, 'ordered')
		assert.deepEqual(settings.pairsPerLevel, [3, 4, 5, 6, 7, 8])
		const firstDeck = createRoundDeck(settings.pairsPerLevel[0], parsePairs(saved), () => 0)
		assert.deepEqual(new Set(firstDeck.map((card) => card.pairId)), new Set(['pair-1', 'pair-2', 'pair-3']))
	}
})

test('shuffled pair pool stays cumulative and does not change the source', () => {
	const pool = shufflePairs(pairs, () => 0)
	assert.notDeepEqual(pool.map((pair) => pair.id), pairs.map((pair) => pair.id))
	const firstDeck = createRoundDeck(2, pool, () => 0)
	const laterDeck = createRoundDeck(4, pool, () => 0)
	assert.deepEqual(new Set(firstDeck.map((card) => card.pairId)), new Set(pool.slice(0, 2).map((pair) => pair.id)))
	assert.deepEqual(new Set(laterDeck.map((card) => card.pairId)), new Set(pool.slice(0, 4).map((pair) => pair.id)))
	assert.equal(pairs[0].id, 'pair-1')
})

test('random level selection draws independently while cumulative selection keeps its pool', () => {
	const cumulative = selectLevelPairs(pairs, 'cumulative', () => 0)
	const firstRandom = selectLevelPairs(pairs, 'random', () => 0)
	const secondRandom = selectLevelPairs(pairs, 'random', () => 0.99)
	assert.deepEqual(cumulative.map((pair) => pair.id), pairs.map((pair) => pair.id))
	assert.notDeepEqual(firstRandom.slice(0, 3).map((pair) => pair.id), secondRandom.slice(0, 3).map((pair) => pair.id))
	assert.equal(pairs[0].id, 'pair-1')
})

test('instructions explain the configured mismatch and pair-selection behavior', () => {
	const untimed = renderToStaticMarkup(React.createElement(Instructions, { levelCount: 6, pairSelection: 'cumulative', mismatchHideSeconds: null, onStart() {} }))
	const timed = renderToStaticMarkup(React.createElement(Instructions, { levelCount: 6, pairSelection: 'random', mismatchHideSeconds: 3, onStart() {} }))
	assert.match(untimed, /Non-matches flip back when you choose another card/)
	assert.match(timed, /Non-matches flip back after 3 seconds, or when you choose another card/)
	assert.match(untimed, /Pairs carry over/)
	assert.match(timed, /Pairs are chosen at random for each level and may repeat/)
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
	const resultProps = { levelTimes: [83, 120], levelTurns: [5, 6], levelMisses: [2, 1], onViewScore() {} }
	const hiddenRound = renderToStaticMarkup(React.createElement(RoundComplete, { ...roundProps, showTimer: false }))
	const visibleRound = renderToStaticMarkup(React.createElement(RoundComplete, { ...roundProps, showTimer: true }))
	const hiddenResults = renderToStaticMarkup(React.createElement(GameComplete, { ...resultProps, showTimer: false }))
	const visibleResults = renderToStaticMarkup(React.createElement(GameComplete, { ...resultProps, showTimer: true }))
	assert.match(hiddenRound, /You finished Level 1\./)
	assert.doesNotMatch(hiddenRound, /seconds|minute/)
	assert.match(visibleRound, /23 seconds/)
	assert.doesNotMatch(hiddenResults, /<th[^>]*>Time<\/th>|1:23|3:23/)
	assert.match(hiddenResults, /<th scope="row">Total<\/th>/)
	assert.match(hiddenResults, /<td>11<\/td><td>3<\/td>/)
	assert.match(visibleResults, /1:23/)
	assert.match(visibleResults, /2:00/)
	assert.match(visibleResults, /3:23/)
	assert.match(visibleResults, /<td>11<\/td><td>3<\/td>/)
	assert.match(visibleResults, /View Score/)
	assert.doesNotMatch(visibleResults, /Play Again/)
})

test('live game counters clearly report turns and misses', () => {
	const markup = renderToStaticMarkup(React.createElement(GameCounters, { turns: 7, misses: 3 }))
	assert.match(markup, /Turns/)
	assert.match(markup, /Misses/)
	assert.match(markup, /<dd>7<\/dd>/)
	assert.match(markup, /<dd>3<\/dd>/)
})

test('instructions define turns and misses', () => {
	const markup = renderToStaticMarkup(React.createElement(Instructions, {
		levelCount: 6, pairSelection: 'cumulative', mismatchHideSeconds: null,
		onStart() {},
	}))
	assert.match(markup, /A turn is one comparison of two cards/)
	assert.match(markup, /A miss is a comparison that is not a match/)
	assert.doesNotMatch(markup, /These counts do not reduce your score/)
})

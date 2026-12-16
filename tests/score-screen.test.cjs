const assert = require('node:assert/strict')
const fs = require('node:fs')
const test = require('node:test')
const vm = require('node:vm')

const source = fs.readFileSync('src/scoreScreen.js', 'utf8')

function renderScoreTable(scoreTable, instance = {}) {
	const elements = {
		'final-score': { textContent: '' },
		'completion-message': { textContent: '' },
		'play-again': { href: '' },
	}
	const calls = { hiddenOverview: false, hiddenDetails: false, height: 0 }
	const context = {
		Array,
		Number,
		String,
		encodeURIComponent,
		location: { hostname: 'localhost', origin: 'http://localhost:8118' },
		window: { parent: { document: { getElementById: (id) => elements[id] } } },
		document: {
			documentElement: { scrollHeight: 240 },
			getElementById: (id) => elements[id],
		},
		Materia: {
			ScoreCore: {
				hideScoresOverview() { calls.hiddenOverview = true },
				hideResultsTable() { calls.hiddenDetails = true },
				setHeight(height) { calls.height = height },
				start(callbacks) { this.callbacks = callbacks },
			},
		},
	}

	vm.runInNewContext(source, context)
	context.Materia.ScoreCore.callbacks.start(instance, {}, scoreTable, false, 1)
	return { elements, calls }
}

test('score screen displays Materia score module output and hides the generic tables', () => {
	const { elements, calls } = renderScoreTable([{
		overview: { complete: true, score: 87.5 },
		details: [],
	}], { id: 'demo', play_url: '' })

	assert.equal(elements['final-score'].textContent, '88%')
	assert.equal(elements['completion-message'].textContent, 'You completed the game. Your final result is shown below.')
	assert.equal(calls.hiddenOverview, true)
	assert.equal(calls.hiddenDetails, true)
	assert.equal(calls.height, 240)
	assert.equal(elements['play-again'].href, 'http://localhost:8118/embed/demo')
})

test('score screen leaves replay to Materia when a platform play URL exists', () => {
	const { elements } = renderScoreTable([{ score: 91 }], {
		id: 'instance-id', play_url: 'https://materia.example/play/instance-id',
	})

	assert.equal(elements['play-again'].href, '')
})

test('score screen supports score values provided only in the overview rows', () => {
	const { elements } = renderScoreTable([{
		overview: {
			complete: false,
			table: [{ message: 'Final score', value: 62 }],
		},
		details: [],
	}])

	assert.equal(elements['final-score'].textContent, '62%')
	assert.equal(elements['completion-message'].textContent, 'Thanks for playing. Your current result is shown below.')
})

test('score screen reads the summary row provided by Materia ScoreCore', () => {
	const { elements } = renderScoreTable([{
		data: ['Final score'],
		data_style: ['summary'],
		score: 73.25,
	}])

	assert.equal(elements['final-score'].textContent, '73%')
	assert.equal(elements['completion-message'].textContent, 'You completed the game. Your final result is shown below.')
})

test('score screen reads completion state from Materia summary rows', () => {
	const { elements } = renderScoreTable([{
		complete: false,
		score: 35,
	}])

	assert.equal(elements['final-score'].textContent, '35%')
	assert.equal(elements['completion-message'].textContent, 'Thanks for playing. Your current result is shown below.')
})

test('score screen handles missing scores without displaying NaN', () => {
	const { elements } = renderScoreTable([{}])

	assert.equal(elements['final-score'].textContent, 'Score unavailable')
	assert.equal(elements['completion-message'].textContent, 'We could not load a score for this play.')
})

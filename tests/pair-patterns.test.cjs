const assert = require('node:assert/strict')
const fs = require('node:fs')
const test = require('node:test')
const ts = require('typescript')
const sass = require('sass')

require.extensions['.ts'] = (module, filename) => {
	const source = fs.readFileSync(filename, 'utf8')
	const { outputText } = ts.transpileModule(source, {
		compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
		fileName: filename,
	})
	module._compile(outputText, filename)
}

const { MAX_PAIRS_PER_LEVEL } = require('../src/game/qset.ts')

function contrast(first, second) {
	const luminance = (channels) => channels.map((channel) => {
		const value = channel / 255
		return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
	}).reduce((total, value, index) => total + value * [0.2126, 0.7152, 0.0722][index], 0)
	const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a)
	return (lighter + 0.05) / (darker + 0.05)
}

function hexChannels(value) {
	return value.match(/[a-f\d]{2}/gi).map((channel) => parseInt(channel, 16))
}

test('every supported matched pair has its own background pattern', () => {
	const css = sass.compile('src/player/styles/player.scss', { logger: sass.Logger.silent }).css
	const patterns = []
	for (let number = 1; number <= MAX_PAIRS_PER_LEVEL; number += 1) {
		const rule = css.match(new RegExp(`\\.card-revealed--matched\\[data-match-number="${number}"\\] \\{([^}]+)\\}`))
		assert.ok(rule, `missing matched pair ${number} rule`)
		const image = rule[1].match(/background-image:\s*([^;]+);/)
		assert.ok(image, `missing matched pair ${number} pattern`)
		patterns.push(image[1])
	}
	assert.equal(new Set(patterns).size, MAX_PAIRS_PER_LEVEL)
})

test('pair colors keep card text and number badges readable', () => {
	const css = sass.compile('src/player/styles/player.scss', { logger: sass.Logger.silent }).css
	const text = hexChannels(css.match(/body \{[^}]*color:\s*(#[\da-f]{6});/i)[1])
	const accents = []
	const surfaces = []
	for (let number = 1; number <= MAX_PAIRS_PER_LEVEL; number += 1) {
		const rule = css.match(new RegExp(`\\.card-revealed--matched\\[data-match-number="${number}"\\] \\{([^}]+)\\}`))[1]
		const accent = hexChannels(rule.match(/--pair-accent:\s*(#[\da-f]{6});/i)[1])
		const surface = hexChannels(rule.match(/--pair-surface:\s*(#[\da-f]{6});/i)[1])
		const image = rule.match(/background-image:\s*([^;]+);/)[1]
		const ink = image.match(/rgba\((\d+), (\d+), (\d+), ([\d.]+)\)/)
		assert.ok(ink, `missing pair ${number} pattern ink`)
		const inkChannels = ink.slice(1, 4).map(Number)
		// Overlapping gradient layers can make the pattern darker.
		const layers = (image.match(/gradient\(/g) || []).length
		const opacity = 1 - (1 - Number(ink[4])) ** layers
		const patterned = surface.map((channel, index) => channel * (1 - opacity) + inkChannels[index] * opacity)
		assert.ok(contrast([255, 255, 255], accent) >= 4.5, `pair ${number} badge contrast`)
		assert.ok(contrast(text, patterned) >= 4.5, `pair ${number} patterned text contrast`)
		assert.ok(contrast(accent, surface) >= 3, `pair ${number} border contrast`)
		accents.push(accent.join(','))
		surfaces.push(surface.join(','))
	}
	assert.equal(new Set(accents).size, MAX_PAIRS_PER_LEVEL)
	assert.equal(new Set(surfaces).size, MAX_PAIRS_PER_LEVEL)
})

export const PAIR_COUNT = 8
export const DEFAULT_GAME_TITLE = 'My concentration game'
const LEGACY_QSET_FORMAT = 'concentration-pairs-v1'
const AUTOMATIC_QSET_FORMAT = 'concentration-pairs-v2'
const EXPLICIT_QSET_FORMAT = 'concentration-explicit-v3'
export const LEGACY_QSET_VERSION = 2
export const QSET_VERSION = 3
export const MIN_MISMATCH_SECONDS = 1
export const MAX_MISMATCH_SECONDS = 10
export const DEFAULT_MISMATCH_SECONDS = 3
export const MIN_LEVEL_COUNT = 1
export const MAX_LEVEL_COUNT = 10
export const DEFAULT_LEVEL_COUNT = 6
export const MIN_PAIRS_PER_LEVEL = 2
export const MAX_PAIRS_PER_LEVEL = PAIR_COUNT
export const MAX_PAIR_INCREASE = MAX_PAIRS_PER_LEVEL - MIN_PAIRS_PER_LEVEL
export const MAX_CARD_CHARACTERS = 500
export const MAX_LIBRARY_PAIRS = 80

export interface PairRule {
	startingPairs: number
	increase: number
}

export function buildPairSchedule(levelCount: number, rule: PairRule, availablePairs: number = MAX_PAIRS_PER_LEVEL): number[] {
	return Array.from({ length: levelCount }, (_, index) => Math.min(availablePairs, rule.startingPairs + index * rule.increase))
}

export function defaultPairsPerLevel(levelCount: number): number[] {
	return buildPairSchedule(levelCount, { startingPairs: 3, increase: 1 })
}

export function isValidPairSchedule(schedule: unknown, levelCount: number): boolean {
	return Array.isArray(schedule) && schedule.length === levelCount && schedule.every((count, index) =>
		Number.isInteger(count) && count >= MIN_PAIRS_PER_LEVEL && count <= MAX_PAIRS_PER_LEVEL &&
		(index === 0 || count >= schedule[index - 1]),
	)
}

/** Return null for older custom schedules that cannot be represented by one rule. */
export function inferPairRule(schedule: number[], availablePairs: number = MAX_PAIRS_PER_LEVEL): PairRule | null {
	if (!isValidPairSchedule(schedule, schedule.length) || !schedule.length) return null
	const increase = schedule.length === 1 ? 1 : schedule[1] - schedule[0]
	const rule = { startingPairs: schedule[0], increase }
	if (increase < 0 || increase > MAX_PAIR_INCREASE) return null
	return buildPairSchedule(schedule.length, rule, availablePairs).every((count, index) => count === schedule[index]) ? rule : null
}

export interface GameSettings {
	showTimer: boolean
	// Null preserves the original behavior: hide when another card is selected.
	mismatchHideSeconds: number | null
	levelCount: number
	pairsPerLevel: number[]
	pairOrder: 'ordered' | 'random'
	pairSelection: 'cumulative' | 'random'
	pairRule: PairRule | null
	levelMode?: 'additive' | 'separate'
	manualLevels?: number[][]
}

export const DEFAULT_SETTINGS: GameSettings = {
	showTimer: true, mismatchHideSeconds: null, levelCount: DEFAULT_LEVEL_COUNT,
	pairsPerLevel: defaultPairsPerLevel(DEFAULT_LEVEL_COUNT), pairOrder: 'random',
	pairSelection: 'cumulative', pairRule: { startingPairs: 3, increase: 1 },
}

export function isSupportedQsetVersion(version: unknown): boolean {
	return version === 1 || version === '1' || version === LEGACY_QSET_VERSION || version === String(LEGACY_QSET_VERSION) || version === QSET_VERSION || version === String(QSET_VERSION)
}

/** Old and empty question sets keep the original game behavior. */
export function parseSettings(qset: Materia.Qset): GameSettings | null {
	if (qset && typeof qset === 'object' && !Array.isArray(qset) && Object.keys(qset).length === 0) {
		return { ...DEFAULT_SETTINGS }
	}
	if (qset?.options?.format === LEGACY_QSET_FORMAT) return { ...DEFAULT_SETTINGS, pairOrder: 'ordered' }
	if (qset?.options?.format === EXPLICIT_QSET_FORMAT) {
		const settings = qset.options.settings
		if (typeof settings?.showTimer !== 'boolean' || (settings.mismatchHideSeconds !== null &&
			(!Number.isInteger(settings.mismatchHideSeconds) || settings.mismatchHideSeconds < MIN_MISMATCH_SECONDS || settings.mismatchHideSeconds > MAX_MISMATCH_SECONDS))) return null
		if (settings.levelMode !== 'additive' && settings.levelMode !== 'separate') return null
		const pairCount = Array.isArray(qset.items) ? qset.items.length : 0
		const levels = settings.levels
		if (pairCount < MIN_PAIRS_PER_LEVEL || pairCount > MAX_LIBRARY_PAIRS || !Array.isArray(levels) ||
			levels.length < MIN_LEVEL_COUNT || levels.length > MAX_LEVEL_COUNT) return null
		for (let index = 0; index < levels.length; index += 1) {
			const level = levels[index]
			if (!Array.isArray(level) || level.length < MIN_PAIRS_PER_LEVEL || level.length > MAX_PAIRS_PER_LEVEL ||
				new Set(level).size !== level.length || level.some((pairIndex: unknown) => !Number.isInteger(pairIndex) || (pairIndex as number) < 0 || (pairIndex as number) >= pairCount) ||
				(settings.levelMode === 'additive' && index > 0 && levels[index - 1].some((pairIndex: number) => !level.includes(pairIndex)))) return null
		}
		return {
			showTimer: settings.showTimer, mismatchHideSeconds: settings.mismatchHideSeconds,
			levelCount: levels.length, pairsPerLevel: levels.map((level: number[]) => level.length),
			pairOrder: 'ordered', pairSelection: 'cumulative', pairRule: null,
			levelMode: settings.levelMode, manualLevels: levels.map((level: number[]) => [...level]),
		}
	}
	if (qset?.options?.format !== AUTOMATIC_QSET_FORMAT || typeof qset.options.settings?.showTimer !== 'boolean') return null
	const mismatchHideSeconds = qset.options.settings.mismatchHideSeconds ?? null
	if (mismatchHideSeconds !== null && (!Number.isInteger(mismatchHideSeconds) ||
		mismatchHideSeconds < MIN_MISMATCH_SECONDS || mismatchHideSeconds > MAX_MISMATCH_SECONDS)) return null
	const levelCount = qset.options.settings.levelCount === undefined ? DEFAULT_LEVEL_COUNT : qset.options.settings.levelCount
	if (!Number.isInteger(levelCount) || levelCount < MIN_LEVEL_COUNT || levelCount > MAX_LEVEL_COUNT) return null
	const pairsPerLevel = qset.options.settings.pairsPerLevel === undefined
		? defaultPairsPerLevel(levelCount) : qset.options.settings.pairsPerLevel
	if (!isValidPairSchedule(pairsPerLevel, levelCount)) return null
	const availablePairs = Array.isArray(qset.items) ? qset.items.length : PAIR_COUNT
	if (availablePairs < MIN_PAIRS_PER_LEVEL || availablePairs > PAIR_COUNT || pairsPerLevel.some((count: number) => count > availablePairs)) return null
	const pairOrder = qset.options.settings.pairOrder === undefined ? 'ordered' : qset.options.settings.pairOrder
	if (pairOrder !== 'ordered' && pairOrder !== 'random') return null
	const pairSelection = qset.options.settings.pairSelection === undefined ? 'cumulative' : qset.options.settings.pairSelection
	if (pairSelection !== 'cumulative' && pairSelection !== 'random') return null
	const savedRule = qset.options.settings.pairRule
	let pairRule: PairRule | null = null
	if (savedRule === undefined) {
		pairRule = inferPairRule(pairsPerLevel, availablePairs)
	} else if (savedRule !== null) {
		if (typeof savedRule !== 'object' || !Number.isInteger(savedRule.startingPairs) ||
			savedRule.startingPairs < MIN_PAIRS_PER_LEVEL || savedRule.startingPairs > availablePairs ||
			!Number.isInteger(savedRule.increase) || savedRule.increase < 0 || savedRule.increase > MAX_PAIR_INCREASE) return null
		pairRule = { startingPairs: savedRule.startingPairs, increase: savedRule.increase }
		if (!buildPairSchedule(levelCount, pairRule, availablePairs).every((count, index) => count === pairsPerLevel[index])) return null
	}
	return { showTimer: qset.options.settings.showTimer, mismatchHideSeconds, levelCount, pairsPerLevel: [...pairsPerLevel], pairOrder, pairSelection, pairRule }
}

export function getGameTitle(qset: Materia.Qset | null | undefined, instanceTitle: unknown): string {
	const savedTitle = typeof qset?.name === 'string' ? qset.name.trim() : ''
	const fallbackTitle = typeof instanceTitle === 'string' ? instanceTitle.trim() : ''
	return savedTitle || fallbackTitle || DEFAULT_GAME_TITLE
}

export interface Pair {
	// This local ID keeps React fields stable even before Materia assigns an item ID.
	id: string
	itemId: string | number | null
	left: string
	right: string
}

export function emptyPairs(): Pair[] {
	return Array.from({ length: PAIR_COUNT }, (_, index) => ({
		id: `pair-${index + 1}`,
		itemId: null,
		left: '',
		right: '',
	}))
}

export function serializePairs(pairs: Pair[], title: string, settings: GameSettings): Materia.Qset {
	return {
		name: title,
		options: { format: AUTOMATIC_QSET_FORMAT, settings: { ...settings } },
		items: pairs.map((pair) => ({
			id: pair.itemId,
			materiaType: 'question',
			type: 'QA',
			questions: [{ text: pair.left }],
			answers: [{ text: pair.right, value: 100 }],
		})),
	}
}

export function serializeExplicitPairs(pairs: Pair[], title: string, settings: Pick<GameSettings, 'showTimer' | 'mismatchHideSeconds'>, levelMode: 'additive' | 'separate', levels: number[][]): Materia.Qset {
	return {
		...serializePairs(pairs, title, DEFAULT_SETTINGS),
		options: { format: EXPLICIT_QSET_FORMAT, settings: { ...settings, levelMode, levels } },
	}
}

/** Open a genuinely empty qset as a new editor; reject unsupported content. */
export function parsePairs(qset: Materia.Qset): Pair[] | null {
	if (qset && typeof qset === 'object' && !Array.isArray(qset) && Object.keys(qset).length === 0) {
		return emptyPairs()
	}

	if (!parseSettings(qset) || !Array.isArray(qset.items) || qset.items.length < MIN_PAIRS_PER_LEVEL || qset.items.length > (qset.options?.format === EXPLICIT_QSET_FORMAT ? MAX_LIBRARY_PAIRS : PAIR_COUNT) ||
		(qset.options?.format === LEGACY_QSET_FORMAT && qset.items.length !== PAIR_COUNT)) {
		return null
	}

	const pairs: Pair[] = []
	for (const [index, item] of qset.items.entries()) {
		if (!item || typeof item !== 'object' || item.type !== 'QA' || !Array.isArray(item.questions) || item.questions.length !== 1 ||
			!Array.isArray(item.answers) || item.answers.length !== 1 ||
			typeof item.questions[0]?.text !== 'string' || typeof item.answers[0]?.text !== 'string' ||
			(item.id != null && typeof item.id !== 'string' && typeof item.id !== 'number')) {
			return null
		}
		pairs.push({
			id: `pair-${index + 1}`,
			itemId: item.id ?? null,
			left: item.questions[0].text,
			right: item.answers[0].text,
		})
	}
	return pairs
}

/** A playable qset needs a complete set of non-empty cards. */
export function parsePlayablePairs(qset: Materia.Qset, version: unknown): Pair[] | null {
	if (!isSupportedQsetVersion(version)) return null
	const pairs = parsePairs(qset)
	return pairs && pairs.every((pair) => pair.left.trim() && pair.right.trim()) ? pairs : null
}

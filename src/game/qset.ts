export const PAIR_COUNT = 8
export const DEFAULT_GAME_TITLE = 'My concentration game'
const LEGACY_QSET_FORMAT = 'concentration-pairs-v1'
const QSET_FORMAT = 'concentration-pairs-v2'
export const QSET_VERSION = 2
export const MIN_MISMATCH_SECONDS = 1
export const MAX_MISMATCH_SECONDS = 10
export const DEFAULT_MISMATCH_SECONDS = 3

export interface GameSettings {
	showTimer: boolean
	// Null preserves the original behavior: hide when another card is selected.
	mismatchHideSeconds: number | null
}

export const DEFAULT_SETTINGS: GameSettings = { showTimer: true, mismatchHideSeconds: null }

export function isSupportedQsetVersion(version: unknown): boolean {
	return version === 1 || version === '1' || version === QSET_VERSION || version === String(QSET_VERSION)
}

/** Old and empty question sets keep the original game behavior. */
export function parseSettings(qset: Materia.Qset): GameSettings | null {
	if (qset && typeof qset === 'object' && !Array.isArray(qset) && Object.keys(qset).length === 0) {
		return { ...DEFAULT_SETTINGS }
	}
	if (qset?.options?.format === LEGACY_QSET_FORMAT) return { ...DEFAULT_SETTINGS }
	if (qset?.options?.format !== QSET_FORMAT || typeof qset.options.settings?.showTimer !== 'boolean') return null
	const mismatchHideSeconds = qset.options.settings.mismatchHideSeconds ?? null
	if (mismatchHideSeconds !== null && (!Number.isInteger(mismatchHideSeconds) ||
		mismatchHideSeconds < MIN_MISMATCH_SECONDS || mismatchHideSeconds > MAX_MISMATCH_SECONDS)) return null
	return { showTimer: qset.options.settings.showTimer, mismatchHideSeconds }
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
		options: { format: QSET_FORMAT, settings: { ...settings } },
		items: pairs.map((pair) => ({
			id: pair.itemId,
			materiaType: 'question',
			type: 'QA',
			questions: [{ text: pair.left }],
			answers: [{ text: pair.right, value: 100 }],
		})),
	}
}

/** Open a genuinely empty qset as a new editor; reject unsupported content. */
export function parsePairs(qset: Materia.Qset): Pair[] | null {
	if (qset && typeof qset === 'object' && !Array.isArray(qset) && Object.keys(qset).length === 0) {
		return emptyPairs()
	}

	if (!parseSettings(qset) || !Array.isArray(qset.items) || qset.items.length !== PAIR_COUNT) {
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

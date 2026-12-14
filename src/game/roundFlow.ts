import type { Pair } from './qset'

export interface PlayingCard {
	id: string
	pairId: string
	matchNumber?: number
	content: string
	revealed: boolean
	matched: boolean
}

export interface RoundAnswerCard {
	matchNumber: number
	content: string
}

/** Use one consistent pair order across a game, shuffled independently of each deck. */
export function shufflePairs(pairs: Pair[], random: () => number = Math.random): Pair[] {
	const shuffled = [...pairs]
	for (let index = shuffled.length - 1; index > 0; index -= 1) {
		const swapIndex = Math.floor(random() * (index + 1))
		;[shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]]
	}
	return shuffled
}

/** Random selection redraws the pair pool for each level; cumulative selection keeps it. */
export function selectLevelPairs(pairs: Pair[], selection: 'cumulative' | 'random', random: () => number = Math.random): Pair[] {
	return selection === 'random' ? shufflePairs(pairs, random) : pairs
}

export function createRoundDeck(pairCount: number, pairs: Pair[], random: () => number = Math.random): PlayingCard[] {
	const cards: PlayingCard[] = pairs.slice(0, pairCount).flatMap((pair) => [
		{
			id: `${pair.id}-left`,
			pairId: pair.id,
			content: pair.left,
			revealed: false,
			matched: false,
		},
		{
			id: `${pair.id}-right`,
			pairId: pair.id,
			content: pair.right,
			revealed: false,
			matched: false,
		},
	])

	// Fisher-Yates shuffle. Copy the new deck so the source pairs stay unchanged.
	for (let index = cards.length - 1; index > 0; index -= 1) {
		const swapIndex = Math.floor(random() * (index + 1))
		;[cards[index], cards[swapIndex]] = [cards[swapIndex], cards[index]]
	}

	return cards
}

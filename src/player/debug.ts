import type { PlayingCard } from '../game/roundFlow'

/** Debugging is opt-in and limited to the local development server. */
export function isDebugEnabled(location: Pick<Location, 'hostname' | 'search'>, parentLocation?: Pick<Location, 'hostname' | 'search'>): boolean {
	const isLocal = (hostname: string) => ['localhost', '127.0.0.1', '[::1]'].includes(hostname)
	const requested = (search: string) => new URLSearchParams(search).get('debug') === '1'
	return isLocal(location.hostname) && (requested(location.search) ||
		!!parentLocation && isLocal(parentLocation.hostname) && requested(parentLocation.search))
}

/** The local MDK puts the player in a same-origin iframe; other embeds may not. */
export function isWindowDebugEnabled(playerWindow: Window): boolean {
	let parentLocation: Location | undefined
	try {
		if (playerWindow.parent !== playerWindow) parentLocation = playerWindow.parent.location
		// Reading a cross-origin Location property throws even if obtaining Location succeeds.
		if (parentLocation) return isDebugEnabled(playerWindow.location, {
			hostname: parentLocation.hostname,
			search: parentLocation.search,
		})
	} catch {
		// A cross-origin parent cannot opt the player into debug mode.
	}
	return isDebugEnabled(playerWindow.location)
}

/** Complete only unmatched pairs, preserving the order of pairs already matched. */
export function completeDebugDeck(cards: PlayingCard[]): PlayingCard[] {
	let nextMatch = Math.max(0, ...cards.map((card) => card.matchNumber ?? 0))
	const numbers = new Map<string, number>()
	return cards.map((card) => {
		if (card.matched) return card
		if (!numbers.has(card.pairId)) numbers.set(card.pairId, ++nextMatch)
		return { ...card, revealed: true, matched: true, matchNumber: numbers.get(card.pairId)! }
	})
}

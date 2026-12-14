import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Board from '../components/Board'
import Card from '../components/Card'
import { createRoundDeck, selectLevelPairs, type PlayingCard, type RoundAnswerCard } from '../../game/roundFlow'
import type { Pair } from '../../game/qset'
import { completeDebugDeck } from '../debug'

interface GameScreenProps {
	round: number
	pairs: Pair[]
	pairCount: number
	pairSelection: 'cumulative' | 'random'
	mismatchHideSeconds: number | null
	onRoundMatched: (answers: RoundAnswerCard[]) => void
	onRoundReady: () => void
	debug?: boolean
	onRestartRound?: () => void
}

export default function GameScreen({ round, pairs, pairCount, pairSelection, mismatchHideSeconds, onRoundMatched, onRoundReady, debug = false, onRestartRound }: GameScreenProps) {
	const [cards, setCards] = useState<PlayingCard[]>(() => createRoundDeck(pairCount, selectLevelPairs(pairs, pairSelection)))
	const [selectedCardIds, setSelectedCardIds] = useState<string[]>([])
	const [feedback, setFeedback] = useState('')
	const [lastComparison, setLastComparison] = useState('')
	const [detailsOpen, setDetailsOpen] = useState(false)
	const boardRef = useRef<HTMLDivElement>(null)
	const completionShown = useRef(false)
	const mismatchTimeout = useRef<number | null>(null)
	const focusAfterHide = useRef<string | null>(null)
	const matchedPairs = cards.filter((card) => card.matched).length / 2
	const roundMatched = cards.every((card) => card.matched)

	useEffect(() => { boardRef.current?.focus() }, [])

	useLayoutEffect(() => {
		const cardId = focusAfterHide.current
		if (!cardId) return
		focusAfterHide.current = null
		const hiddenCards = boardRef.current?.querySelectorAll<HTMLButtonElement>('button[data-card-id]')
		Array.from(hiddenCards ?? []).find((card) => card.dataset.cardId === cardId)?.focus()
	}, [cards])

	useEffect(() => {
		if (mismatchHideSeconds === null || selectedCardIds.length !== 2 || detailsOpen) return

		const mismatchIds = selectedCardIds
		mismatchTimeout.current = window.setTimeout(() => {
			mismatchTimeout.current = null
			const focusedCard = document.activeElement instanceof Element
				? document.activeElement.closest<HTMLElement>('[data-card-id]')
				: null
			if (focusedCard && boardRef.current?.contains(focusedCard) && mismatchIds.includes(focusedCard.dataset.cardId ?? '')) {
				focusAfterHide.current = focusedCard.dataset.cardId ?? null
			}
			const numbers = mismatchIds.map((id) => cards.findIndex((card) => card.id === id) + 1)
			setCards((current) => current.map((card) =>
				mismatchIds.includes(card.id) && !card.matched ? { ...card, revealed: false } : card,
			))
			setSelectedCardIds([])
			setFeedback(`Cards ${numbers.join(' and ')} turned face down.`)
		}, mismatchHideSeconds * 1000)
		return () => {
			if (mismatchTimeout.current !== null) window.clearTimeout(mismatchTimeout.current)
			mismatchTimeout.current = null
		}
	}, [selectedCardIds, mismatchHideSeconds, detailsOpen])

	useEffect(() => {
		if (roundMatched && !completionShown.current) {
			completionShown.current = true
			onRoundReady()
		}
	}, [roundMatched, onRoundReady])

	function handleCardReveal(cardId: string) {
		if (roundMatched) return
		const clickedCard = cards.find((card) => card.id === cardId)
		if (!clickedCard || clickedCard.revealed || clickedCard.matched) return
		if (mismatchTimeout.current !== null) {
			window.clearTimeout(mismatchTimeout.current)
			mismatchTimeout.current = null
		}
		const cardNumber = cards.findIndex((card) => card.id === cardId) + 1

		// Choosing another card always hides a mismatch immediately.
		const turningDown = selectedCardIds.length === 2 ? selectedCardIds : []
		const nextCards = cards.map((card) => {
			if (turningDown.includes(card.id)) return { ...card, revealed: false }
			if (card.id === cardId) return { ...card, revealed: true }
			return card
		})
		const turnedDownMessage = turningDown.length
			? `Cards ${turningDown.map((id) => cards.findIndex((card) => card.id === id) + 1).join(' and ')} turned face down. `
			: ''

		if (selectedCardIds.length !== 1) {
			setCards(nextCards)
			setSelectedCardIds([cardId])
			setFeedback(`${turnedDownMessage}Card ${cardNumber} turned face up.`)
			return
		}

		const firstCardId = selectedCardIds[0]
		const firstCard = cards.find((card) => card.id === firstCardId)
		if (!firstCard) return
		const firstCardNumber = cards.findIndex((card) => card.id === firstCardId) + 1

		if (firstCard.pairId === clickedCard.pairId) {
			const matchNumber = matchedPairs + 1
			const matchedCards = nextCards.map((card) =>
				card.pairId === clickedCard.pairId
					? { ...card, revealed: true, matched: true, matchNumber }
					: card,
			)
			const complete = matchedCards.every((card) => card.matched)
			setCards(matchedCards)
			setSelectedCardIds([])
			setFeedback(`Card ${cardNumber} turned face up. Match, pair ${matchNumber}.${complete ? ' Round complete.' : ''}`)
			setLastComparison(`Match. Card ${firstCardNumber}: ${firstCard.content}. Card ${cardNumber}: ${clickedCard.content}.`)

			if (complete) {
				const answers: RoundAnswerCard[] = matchedCards.map((card) => ({
					content: card.content,
					matchNumber: card.matchNumber!,
				}))
				onRoundMatched(answers)
			}
			return
		}

		setCards(nextCards)
		setSelectedCardIds([firstCardId, cardId])
		setFeedback(`Card ${cardNumber} turned face up. No match. ${mismatchHideSeconds === null
			? 'Select another hidden card to continue.'
			: `Cards will turn face down after ${mismatchHideSeconds} ${mismatchHideSeconds === 1 ? 'second' : 'seconds'}, or when you select another card.`}`)
		setLastComparison(`No match. Card ${firstCardNumber}: ${firstCard.content}. Card ${cardNumber}: ${clickedCard.content}.`)
	}

	function handleDebugComplete() {
		if (roundMatched) return
		if (mismatchTimeout.current !== null) {
			window.clearTimeout(mismatchTimeout.current)
			mismatchTimeout.current = null
		}
		const completedCards = completeDebugDeck(cards)
		setSelectedCardIds([])
		setCards(completedCards)
		onRoundMatched(completedCards.map((card) => ({ content: card.content, matchNumber: card.matchNumber! })))
	}

	return (
		<>
		{debug && (
			<aside className="debug-controls" aria-label="Debug controls">
				<strong>Debug controls — scores are not submitted</strong>
				<div className="debug-actions">
					<button type="button" onClick={onRestartRound}>Restart level</button>
					<button type="button" onClick={handleDebugComplete}>Complete level</button>
				</div>
				<details>
					<summary>Show matching card numbers</summary>
					<ul>
						{Array.from(new Set(cards.map((card) => card.pairId))).map((pairId, index) => (
							<li key={pairId}>Pair {index + 1}: cards {cards.map((card, cardIndex) => card.pairId === pairId ? cardIndex + 1 : null).filter((number) => number !== null).join(' and ')}</li>
						))}
					</ul>
				</details>
			</aside>
		)}
		<Board
			ref={boardRef}
			label={`Round ${round} game board. ${matchedPairs} of ${cards.length / 2} pairs matched.`}
		>
			<span className="visually-hidden" role="status" aria-live="polite">{feedback}</span>
			{lastComparison && (
				<section className="visually-hidden" aria-label="Last cards compared">
					{lastComparison}
				</section>
			)}
			{cards.map((card, index) => (
				<Card
					key={card.id}
					cardNumber={index + 1}
					cardId={card.id}
					revealed={card.revealed || card.matched}
					matched={card.matched}
					matchNumber={card.matchNumber}
					mismatch={selectedCardIds.length === 2 && selectedCardIds.includes(card.id)}
					content={card.content}
					onReveal={() => handleCardReveal(card.id)}
					onDetailsOpenChange={(open) => {
						if (open && mismatchTimeout.current !== null) {
							window.clearTimeout(mismatchTimeout.current)
							mismatchTimeout.current = null
						}
						setDetailsOpen(open)
					}}
				/>
			))}
		</Board>
		</>
	)
}

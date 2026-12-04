import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import { emptyPairs, parsePairs, QSET_VERSION, serializePairs, type GameSettings, type Pair } from '../game/qset'

type CardSide = 'left' | 'right'

interface CreatorProps {
	initialTitle: string
	initialPairs: Pair[] | null
	initialSettings: GameSettings
}

export interface CreatorHandle {
	save: () => void
	onSaveComplete: (qset: Materia.Qset) => void
}

const App = forwardRef<CreatorHandle, CreatorProps>(function App({ initialTitle, initialPairs, initialSettings }, ref) {
	const [title, setTitle] = useState(initialTitle)
	const [pairs, setPairs] = useState<Pair[]>(() => initialPairs ?? emptyPairs())
	const [settings, setSettings] = useState<GameSettings>(initialSettings)
	const [touched, setTouched] = useState<Set<string>>(() => new Set())
	const [titleTouched, setTitleTouched] = useState(false)
	const [reorderMessage, setReorderMessage] = useState('')
	const pairHeadings = useRef(new Map<string, HTMLHeadingElement>())
	const focusPairId = useRef<string | null>(null)
	const titleRef = useRef<HTMLInputElement>(null)
	const savedPairOrder = useRef<string[]>([])

	useImperativeHandle(ref, () => ({
		save() {
			if (initialPairs === null) {
				Materia.CreatorCore.cancelSave('This widget uses an unsupported question set and cannot be saved here.')
				return
			}

			const invalidPair = pairs.find((pair) => !pair.left.trim() || !pair.right.trim())
			if (!title.trim() || invalidPair) {
				setTitleTouched(true)
				setTouched(new Set(pairs.flatMap((pair) => [`${pair.id}-left`, `${pair.id}-right`])))
				if (!title.trim()) titleRef.current?.focus()
				else if (invalidPair) {
					const side = invalidPair.left.trim() ? 'right' : 'left'
					document.getElementById(`${invalidPair.id}-${side}`)?.focus()
				}
				Materia.CreatorCore.cancelSave('Enter a title and text for both cards in all eight pairs.')
				return
			}

			savedPairOrder.current = pairs.map((pair) => pair.id)
			Materia.CreatorCore.save(title.trim(), serializePairs(pairs, title.trim(), settings), QSET_VERSION)
		},
		onSaveComplete(qset) {
			const savedPairs = parsePairs(qset)
			if (!savedPairs || savedPairOrder.current.length !== savedPairs.length) return
			const itemIds = new Map(savedPairOrder.current.map((id, index) => [id, savedPairs[index].itemId]))
			setPairs((current) => current.map((pair) => ({
				...pair,
				itemId: itemIds.get(pair.id) ?? pair.itemId,
			})))
		},
	}), [initialPairs, pairs, settings, title])

	useLayoutEffect(() => {
		if (focusPairId.current) {
			pairHeadings.current.get(focusPairId.current)?.focus()
			focusPairId.current = null
		}
	}, [pairs])

	function updateCard(id: string, side: CardSide, value: string) {
		setPairs((current) => current.map((pair) =>
			pair.id === id ? { ...pair, [side]: value } : pair,
		))
	}

	function markTouched(id: string, side: CardSide) {
		setTouched((current) => new Set(current).add(`${id}-${side}`))
	}

	function movePair(index: number, direction: -1 | 1) {
		const destination = index + direction
		if (destination < 0 || destination >= pairs.length) return

		const pair = pairs[index]
		const reordered = [...pairs]
		;[reordered[index], reordered[destination]] = [reordered[destination], reordered[index]]
		focusPairId.current = pair.id
		setPairs(reordered)
		setReorderMessage(`Pair moved to position ${destination + 1} of ${pairs.length}.`)
	}

	return (
		<main className="creator">
			<h1>Concentration Creator</h1>
			{initialPairs === null ? (
				<p className="creator-notice" role="alert">
					This widget’s question set is not supported by this creator. It has not been changed.
				</p>
			) : (
			<>
			<p>Enter eight matching pairs. The first three appear in round 1, then one is added each round.</p>
			<div className="card-field title-field">
				<label htmlFor="widget-title">Game title</label>
				<input
					id="widget-title"
					ref={titleRef}
					value={title}
					required
					aria-invalid={titleTouched && !title.trim() || undefined}
					aria-describedby={titleTouched && !title.trim() ? 'widget-title-error' : undefined}
					onChange={(event) => setTitle(event.target.value)}
					onBlur={() => setTitleTouched(true)}
				/>
				{titleTouched && !title.trim() && <p className="field-error" id="widget-title-error">Enter a game title.</p>}
			</div>
			<section className="game-settings" aria-labelledby="game-settings-heading">
				<h2 id="game-settings-heading">Game settings</h2>
				<div className="setting-checkbox">
					<input
						id="show-timer"
						type="checkbox"
						checked={settings.showTimer}
						aria-describedby="show-timer-help"
						onChange={(event) => setSettings((current) => ({ ...current, showTimer: event.target.checked }))}
					/>
					<div>
						<label htmlFor="show-timer">Show elapsed time</label>
						<p id="show-timer-help">Show how long each level takes during play and in the results. There is no time limit.</p>
					</div>
				</div>
			</section>
			<p className="visually-hidden" role="status">{reorderMessage}</p>
			<div className="pair-list">
				{pairs.map((pair, index) => (
					<section className="pair-editor" aria-labelledby={`${pair.id}-heading`} key={pair.id}>
						<div className="pair-header">
							<h2
								id={`${pair.id}-heading`}
								tabIndex={-1}
								ref={(heading) => {
									if (heading) pairHeadings.current.set(pair.id, heading)
									else pairHeadings.current.delete(pair.id)
								}}
							>
								Pair {index + 1}
							</h2>
							<div className="pair-actions" aria-label={`Move pair ${index + 1}`}>
								<button
									type="button"
									disabled={index === 0}
									aria-label={`Move pair ${index + 1} up`}
									onClick={() => movePair(index, -1)}
								>
									Move up
								</button>
								<button
									type="button"
									disabled={index === pairs.length - 1}
									aria-label={`Move pair ${index + 1} down`}
									onClick={() => movePair(index, 1)}
								>
									Move down
								</button>
							</div>
						</div>
						<div className="pair-fields">
							{(['left', 'right'] as const).map((side, sideIndex) => {
								const fieldId = `${pair.id}-${side}`
								const invalid = touched.has(fieldId) && !pair[side].trim()
								return (
									<div className="card-field" key={side}>
										<label id={`${fieldId}-label`} htmlFor={fieldId}>{sideIndex === 0 ? 'First card' : 'Matching card'}</label>
										<textarea
											id={fieldId}
											aria-labelledby={`${pair.id}-heading ${fieldId}-label`}
											value={pair[side]}
											rows={2}
											required
											aria-invalid={invalid || undefined}
											aria-describedby={invalid ? `${fieldId}-error` : undefined}
											onChange={(event) => updateCard(pair.id, side, event.target.value)}
											onBlur={() => markTouched(pair.id, side)}
										/>
										{invalid && <p className="field-error" id={`${fieldId}-error`}>Enter card text.</p>}
									</div>
								)
							})}
						</div>
					</section>
				))}
			</div>
			</>
			)}
		</main>
	)
})

export default App

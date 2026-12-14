import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { buildPairSchedule, DEFAULT_MISMATCH_SECONDS, emptyPairs, MAX_LEVEL_COUNT, MAX_MISMATCH_SECONDS, MAX_PAIRS_PER_LEVEL, MAX_PAIR_INCREASE, MIN_LEVEL_COUNT, MIN_MISMATCH_SECONDS, MIN_PAIRS_PER_LEVEL, parsePairs, QSET_VERSION, serializePairs, type GameSettings, type Pair } from '../game/qset'
import SettingInfo from './SettingInfo'
import NumberStepper from './NumberStepper'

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
	const [mismatchSeconds, setMismatchSeconds] = useState(() => String(initialSettings.mismatchHideSeconds ?? DEFAULT_MISMATCH_SECONDS))
	const [mismatchSecondsTouched, setMismatchSecondsTouched] = useState(false)
	const [levelCount, setLevelCount] = useState(() => String(initialSettings.levelCount))
	const [levelCountTouched, setLevelCountTouched] = useState(false)
	const [customSchedule, setCustomSchedule] = useState<number[] | null>(() => initialSettings.pairRule === null ? initialSettings.pairsPerLevel : null)
	const [startingPairs, setStartingPairs] = useState(() => String(initialSettings.pairRule?.startingPairs ?? initialSettings.pairsPerLevel[0]))
	const [increasePairs, setIncreasePairs] = useState(() => initialSettings.pairRule?.increase !== 0)
	const [pairIncrease, setPairIncrease] = useState(() => String(initialSettings.pairRule?.increase || 1))
	const [startingPairsTouched, setStartingPairsTouched] = useState(false)
	const [pairIncreaseTouched, setPairIncreaseTouched] = useState(false)
	const [touched, setTouched] = useState<Set<string>>(() => new Set())
	const [titleTouched, setTitleTouched] = useState(false)
	const titleRef = useRef<HTMLInputElement>(null)
	const mismatchSecondsRef = useRef<HTMLInputElement>(null)
	const levelCountRef = useRef<HTMLInputElement>(null)
	const startingPairsRef = useRef<HTMLInputElement>(null)
	const pairIncreaseRef = useRef<HTMLInputElement>(null)
	const savedPairOrder = useRef<string[]>([])
	const secondsValue = Number(mismatchSeconds)
	const secondsValid = mismatchSeconds.trim() !== '' && Number.isInteger(secondsValue) &&
		secondsValue >= MIN_MISMATCH_SECONDS && secondsValue <= MAX_MISMATCH_SECONDS
	const levelsValue = Number(levelCount)
	const levelsValid = levelCount.trim() !== '' && Number.isInteger(levelsValue) &&
		levelsValue >= MIN_LEVEL_COUNT && levelsValue <= MAX_LEVEL_COUNT
	const startingValue = Number(startingPairs)
	const startingValid = startingPairs.trim() !== '' && Number.isInteger(startingValue) && startingValue >= MIN_PAIRS_PER_LEVEL && startingValue <= MAX_PAIRS_PER_LEVEL
	const increaseValue = Number(pairIncrease)
	const increaseValid = pairIncrease.trim() !== '' && Number.isInteger(increaseValue) && increaseValue >= 1 && increaseValue <= MAX_PAIR_INCREASE
	const pairsGrow = customSchedule
		? customSchedule.slice(0, settings.levelCount).some((count, index, counts) => index > 0 && count > counts[index - 1])
		: increasePairs
	const pairCountLabel = increasePairs ? 'Starting pairs' : 'Pairs per level'

	useImperativeHandle(ref, () => ({
		save() {
			if (initialPairs === null) {
				Materia.CreatorCore.cancelSave('This widget uses an unsupported question set and cannot be saved here.')
				return
			}
			if (settings.mismatchHideSeconds !== null && !secondsValid) {
				setMismatchSecondsTouched(true)
				mismatchSecondsRef.current?.focus()
				Materia.CreatorCore.cancelSave(`Enter a whole number from ${MIN_MISMATCH_SECONDS} to ${MAX_MISMATCH_SECONDS} for the card hide delay.`)
				return
			}
			if (!levelsValid) {
				setLevelCountTouched(true)
				levelCountRef.current?.focus()
				Materia.CreatorCore.cancelSave(`Enter a whole number from ${MIN_LEVEL_COUNT} to ${MAX_LEVEL_COUNT} for the number of levels.`)
				return
			}
			if (!customSchedule && !startingValid) {
				setStartingPairsTouched(true)
				startingPairsRef.current?.focus()
				Materia.CreatorCore.cancelSave(`Enter a whole number from ${MIN_PAIRS_PER_LEVEL} to ${MAX_PAIRS_PER_LEVEL} for starting pairs.`)
				return
			}
			if (!customSchedule && increasePairs && !increaseValid) {
				setPairIncreaseTouched(true)
				pairIncreaseRef.current?.focus()
				Materia.CreatorCore.cancelSave(`Enter a whole number from 1 to ${MAX_PAIR_INCREASE} for pairs added per level.`)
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
			const pairRule = customSchedule ? null : { startingPairs: startingValue, increase: increasePairs ? increaseValue : 0 }
			const pairsPerLevel = customSchedule ? customSchedule.slice(0, settings.levelCount) : buildPairSchedule(settings.levelCount, pairRule!)
			Materia.CreatorCore.save(title.trim(), serializePairs(pairs, title.trim(), { ...settings, pairsPerLevel, pairRule }), QSET_VERSION)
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
	}), [customSchedule, increasePairs, increaseValid, increaseValue, initialPairs, levelsValid, pairs, secondsValid, settings, startingValid, startingValue, title])

	function updateCard(id: string, side: CardSide, value: string) {
		setPairs((current) => current.map((pair) =>
			pair.id === id ? { ...pair, [side]: value } : pair,
		))
	}

	function markTouched(id: string, side: CardSide) {
		setTouched((current) => new Set(current).add(`${id}-${side}`))
	}

	function updateLevelCount(count: number) {
		setSettings((current) => ({ ...current, levelCount: count }))
		setCustomSchedule((current) => {
			if (!current) return null
			const next = [...current]
			while (next.length < count) {
				next.push(next[next.length - 1])
			}
			return next
		})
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
			<p>Enter eight matching pairs.{settings.pairOrder === 'ordered' && settings.pairSelection === 'cumulative' ? ' This existing game keeps its original pair order.' : ''}</p>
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
				<div className="setting-row">
					<div className="setting-label">
						<label htmlFor="show-timer">Show elapsed time</label>
					</div>
					<input
						id="show-timer"
						className="setting-switch"
						type="checkbox"
						role="switch"
						checked={settings.showTimer}
						onChange={(event) => setSettings((current) => ({ ...current, showTimer: event.target.checked }))}
					/>
				</div>
				<div className="mismatch-setting">
					<div className="setting-row">
						<div className="setting-label">
							<label htmlFor="mismatch-timed">Automatically hide mismatched cards</label>
							<SettingInfo label="mismatched cards">When off, mismatched cards stay face up until another card is selected. Matched cards always stay face up.</SettingInfo>
						</div>
						<input id="mismatch-timed" className="setting-switch" type="checkbox" role="switch"
							checked={settings.mismatchHideSeconds !== null}
							onChange={(event) => {
								if (!event.target.checked) {
									setSettings((current) => ({ ...current, mismatchHideSeconds: null }))
									return
								}
								const seconds = secondsValid ? secondsValue : DEFAULT_MISMATCH_SECONDS
								setMismatchSeconds(String(seconds))
								setMismatchSecondsTouched(false)
								setSettings((current) => ({ ...current, mismatchHideSeconds: seconds }))
							}} />
					</div>
					{settings.mismatchHideSeconds !== null && (
						<div className="mismatch-delay">
							<div className="setting-row">
								<div className="setting-label">
									<label htmlFor="mismatch-seconds">Seconds before hiding</label>
								</div>
								<div className={`number-stepper${mismatchSecondsTouched && !secondsValid ? ' number-stepper--invalid' : ''}`}>
									<button type="button" aria-label="Decrease seconds before hiding"
										disabled={!secondsValid || secondsValue <= MIN_MISMATCH_SECONDS}
										onClick={() => {
											const seconds = secondsValue - 1
											setMismatchSeconds(String(seconds))
											setSettings((current) => ({ ...current, mismatchHideSeconds: seconds }))
										}}>−</button>
									<input id="mismatch-seconds" ref={mismatchSecondsRef} type="number"
										min={MIN_MISMATCH_SECONDS} max={MAX_MISMATCH_SECONDS} step={1} required
										value={mismatchSeconds}
										aria-invalid={mismatchSecondsTouched && !secondsValid || undefined}
										aria-describedby={mismatchSecondsTouched && !secondsValid ? 'mismatch-seconds-error' : undefined}
										onChange={(event) => {
											const value = event.target.value
											setMismatchSeconds(value)
											const seconds = Number(value)
											if (value.trim() !== '' && Number.isInteger(seconds) && seconds >= MIN_MISMATCH_SECONDS && seconds <= MAX_MISMATCH_SECONDS) {
												setSettings((current) => ({ ...current, mismatchHideSeconds: seconds }))
											}
										}}
										onBlur={() => setMismatchSecondsTouched(true)} />
									<button type="button" aria-label="Increase seconds before hiding"
										disabled={!secondsValid || secondsValue >= MAX_MISMATCH_SECONDS}
										onClick={() => {
											const seconds = secondsValue + 1
											setMismatchSeconds(String(seconds))
											setSettings((current) => ({ ...current, mismatchHideSeconds: seconds }))
										}}>+</button>
								</div>
							</div>
							{mismatchSecondsTouched && !secondsValid && <p className="field-error" id="mismatch-seconds-error">Enter a whole number from {MIN_MISMATCH_SECONDS} to {MAX_MISMATCH_SECONDS}.</p>}
						</div>
					)}
				</div>
				<div className="level-setting">
					<div className="setting-row">
						<div className="setting-label">
							<label htmlFor="level-count">Number of levels</label>
						</div>
						<div className={`number-stepper${levelCountTouched && !levelsValid ? ' number-stepper--invalid' : ''}`}>
							<button type="button" aria-label="Decrease number of levels"
								disabled={!levelsValid || levelsValue <= MIN_LEVEL_COUNT}
								onClick={() => {
									const count = levelsValue - 1
									setLevelCount(String(count))
									updateLevelCount(count)
								}}>−</button>
							<input id="level-count" ref={levelCountRef} type="number"
								min={MIN_LEVEL_COUNT} max={MAX_LEVEL_COUNT} step={1} required
								value={levelCount}
								aria-invalid={levelCountTouched && !levelsValid || undefined}
								aria-describedby={levelCountTouched && !levelsValid ? 'level-count-error' : undefined}
								onChange={(event) => {
									const value = event.target.value
									setLevelCount(value)
									const count = Number(value)
									if (value.trim() !== '' && Number.isInteger(count) && count >= MIN_LEVEL_COUNT && count <= MAX_LEVEL_COUNT) {
										updateLevelCount(count)
									}
								}}
								onBlur={() => setLevelCountTouched(true)} />
							<button type="button" aria-label="Increase number of levels"
								disabled={!levelsValid || levelsValue >= MAX_LEVEL_COUNT}
								onClick={() => {
									const count = levelsValue + 1
									setLevelCount(String(count))
									updateLevelCount(count)
								}}>+</button>
						</div>
					</div>
					{levelCountTouched && !levelsValid && <p className="field-error" id="level-count-error">Enter a whole number from {MIN_LEVEL_COUNT} to {MAX_LEVEL_COUNT}.</p>}
				</div>
				{customSchedule ? (
					<div className="custom-schedule-notice">
						<p>This game has a custom pair count for each level: {customSchedule.slice(0, settings.levelCount).join(', ')}. These counts will be preserved.</p>
						<button type="button" onClick={() => {
							if (window.confirm('Replace the custom pair counts with the standard starting and increase settings?')) setCustomSchedule(null)
						}}>Replace with standard settings</button>
					</div>
				) : (
					<>
						<div>
							<div className="setting-row">
								<div className="setting-label">
									<label htmlFor="starting-pairs">{pairCountLabel}{startingValid && <span className="pair-card-count"> ({startingValue * 2} cards)</span>}</label>
								</div>
								<NumberStepper id="starting-pairs" label={pairCountLabel.toLowerCase()} inputRef={startingPairsRef}
									value={startingPairs} min={MIN_PAIRS_PER_LEVEL} max={MAX_PAIRS_PER_LEVEL}
									invalid={startingPairsTouched && !startingValid} onChange={setStartingPairs} onBlur={() => setStartingPairsTouched(true)} />
							</div>
							{startingPairsTouched && !startingValid && <p className="field-error" id="starting-pairs-error">Enter a whole number from {MIN_PAIRS_PER_LEVEL} to {MAX_PAIRS_PER_LEVEL}.</p>}
						</div>
						<div className="setting-row">
							<div className="setting-label">
								<label htmlFor="increase-pairs">Increase pairs in each level</label>
								<SettingInfo label="increasing pairs">Levels increase until they reach eight pairs (16 cards). Later levels stay at eight pairs.</SettingInfo>
							</div>
							<input id="increase-pairs" className="setting-switch" type="checkbox" role="switch"
								checked={increasePairs} onChange={(event) => setIncreasePairs(event.target.checked)} />
						</div>
						{increasePairs && (
							<div>
								<div className="setting-row">
									<div className="setting-label"><label htmlFor="pair-increase">Pairs to add per level</label></div>
									<NumberStepper id="pair-increase" label="pairs to add per level" inputRef={pairIncreaseRef}
										value={pairIncrease} min={1} max={MAX_PAIR_INCREASE}
										invalid={pairIncreaseTouched && !increaseValid} onChange={setPairIncrease} onBlur={() => setPairIncreaseTouched(true)} />
								</div>
								{pairIncreaseTouched && !increaseValid && <p className="field-error" id="pair-increase-error">Enter a whole number from 1 to {MAX_PAIR_INCREASE}.</p>}
							</div>
						)}
					</>
				)}
				<fieldset className="pair-selection">
					<legend>Which pairs should appear in each level?</legend>
					<div className="pair-selection-options">
						<label className={`pair-option${settings.pairSelection === 'cumulative' ? ' pair-option--selected' : ''}`}>
							<span className="pair-option-text">
								<strong>{pairsGrow ? 'Keep earlier pairs' : 'Use the same pairs'}</strong>
								<span>{pairsGrow ? 'Each level keeps the previous pairs and adds new ones as needed.' : 'Every level uses the same pairs.'}</span>
							</span>
							<input type="radio" name="pair-selection" value="cumulative"
								checked={settings.pairSelection === 'cumulative'} onChange={() => setSettings((current) => ({ ...current, pairSelection: 'cumulative' }))} />
						</label>
						<label className={`pair-option${settings.pairSelection === 'random' ? ' pair-option--selected' : ''}`}>
							<span className="pair-option-text">
								<strong>Choose randomly each level</strong>
								<span>Each level draws from all pairs; some may repeat.</span>
							</span>
							<input type="radio" name="pair-selection" value="random"
								checked={settings.pairSelection === 'random'} onChange={() => setSettings((current) => ({ ...current, pairSelection: 'random' }))} />
						</label>
					</div>
				</fieldset>
			</section>
			<div className="pair-list">
				{pairs.map((pair, index) => (
					<section className="pair-editor" aria-labelledby={`${pair.id}-heading`} key={pair.id}>
						<div className="pair-header">
							<h2 id={`${pair.id}-heading`}>Pair {index + 1}</h2>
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

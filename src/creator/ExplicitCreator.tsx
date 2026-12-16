import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { DEFAULT_MISMATCH_SECONDS, MAX_CARD_CHARACTERS, MAX_LEVEL_COUNT, MAX_LIBRARY_PAIRS, MAX_MISMATCH_SECONDS, MAX_PAIRS_PER_LEVEL, MIN_LEVEL_COUNT, MIN_MISMATCH_SECONDS, MIN_PAIRS_PER_LEVEL, parsePairs, QSET_VERSION, serializeExplicitPairs, type GameSettings, type Pair } from '../game/qset'
import type { CreatorHandle } from './App'
import NumberStepper from './NumberStepper'
import SettingInfo from './SettingInfo'

type LevelMode = 'additive' | 'separate'
type CardSide = 'left' | 'right'

interface ExplicitCreatorProps {
	initialTitle: string
	initialPairs: Pair[]
	initialSettings: GameSettings
	initialLevels: string[][]
	initialLevelMode: LevelMode
}

const ExplicitCreator = forwardRef<CreatorHandle, ExplicitCreatorProps>(function ExplicitCreator({ initialTitle, initialPairs, initialSettings, initialLevels, initialLevelMode }, ref) {
	const [title, setTitle] = useState(initialTitle)
	const [pairs, setPairs] = useState(initialPairs)
	const [levels, setLevels] = useState(initialLevels)
	const [levelMode, setLevelMode] = useState<LevelMode>(initialLevelMode)
	const [levelCountInput, setLevelCountInput] = useState(() => String(initialLevels.length))
	const [levelCountTouched, setLevelCountTouched] = useState(false)
	const [showTimer, setShowTimer] = useState(initialSettings.showTimer)
	const [mismatchSeconds, setMismatchSeconds] = useState<string>(() => String(initialSettings.mismatchHideSeconds ?? DEFAULT_MISMATCH_SECONDS))
	const [autoHide, setAutoHide] = useState(initialSettings.mismatchHideSeconds !== null)
	const [secondsTouched, setSecondsTouched] = useState(false)
	const [titleTouched, setTitleTouched] = useState(false)
	const [touched, setTouched] = useState<Set<string>>(() => new Set())
	const [showLevelErrors, setShowLevelErrors] = useState(false)
	const [message, setMessage] = useState('')
	const [levelNotice, setLevelNotice] = useState('')
	const titleRef = useRef<HTMLInputElement>(null)
	const secondsRef = useRef<HTMLInputElement>(null)
	const levelCountRef = useRef<HTMLInputElement>(null)
	const settingsRef = useRef<HTMLDetailsElement>(null)
	const nextPairId = useRef(Math.max(0, ...initialPairs.map((pair) => Number(/^pair-(\d+)$/.exec(pair.id)?.[1] ?? 0))) + 1)
	const focusId = useRef<string | null>(null)
	const savedPairOrder = useRef<string[]>([])
	const secondsValue = Number(mismatchSeconds)
	const secondsValid = mismatchSeconds.trim() !== '' && Number.isInteger(secondsValue) && secondsValue >= MIN_MISMATCH_SECONDS && secondsValue <= MAX_MISMATCH_SECONDS
	const levelCountValue = Number(levelCountInput)
	const levelCountValid = levelCountInput.trim() !== '' && Number.isInteger(levelCountValue) && levelCountValue >= MIN_LEVEL_COUNT && levelCountValue <= MAX_LEVEL_COUNT
	const pairUsage = new Map<string, number[]>()
	levels.forEach((level, index) => level.forEach((id) => {
		const usedIn = pairUsage.get(id) ?? []
		usedIn.push(index + 1)
		pairUsage.set(id, usedIn)
	}))
	const unusedPairs = pairs.filter((pair) => !pairUsage.has(pair.id)).length

	useEffect(() => {
		if (focusId.current) {
			document.getElementById(focusId.current)?.focus()
			focusId.current = null
		}
	}, [pairs.length])

	useImperativeHandle(ref, () => ({
		save() {
			if (!levelCountValid) {
				setLevelCountTouched(true)
				if (settingsRef.current) settingsRef.current.open = true
				requestAnimationFrame(() => levelCountRef.current?.focus())
				Materia.CreatorCore.cancelSave(`Enter a whole number from ${MIN_LEVEL_COUNT} to ${MAX_LEVEL_COUNT} for the number of levels.`)
				return
			}
			if (autoHide && !secondsValid) {
				setSecondsTouched(true)
				if (settingsRef.current) settingsRef.current.open = true
				requestAnimationFrame(() => secondsRef.current?.focus())
				Materia.CreatorCore.cancelSave(`Enter a whole number from ${MIN_MISMATCH_SECONDS} to ${MAX_MISMATCH_SECONDS} for the card hide delay.`)
				return
			}
			let levelsToSave = levels
			if (levelCountValue !== levels.length) {
				const next = resizedLevels(levelCountValue)
				if (!next) {
					setLevelCountInput(String(levels.length))
					Materia.CreatorCore.cancelSave('The number of levels was not changed.')
					return
				}
				levelsToSave = next
				setLevels(next)
			}
			const invalidField = pairs.flatMap((pair) => (['left', 'right'] as const).map((side) => ({ pair, side })))
				.find(({ pair, side }) => !pair[side].trim() || pair[side].length > MAX_CARD_CHARACTERS)
			if (!title.trim() || invalidField) {
				setTitleTouched(true)
				setTouched(new Set(pairs.flatMap((pair) => [`${pair.id}-left`, `${pair.id}-right`])))
				if (!title.trim()) titleRef.current?.focus()
				else if (invalidField) document.getElementById(`${invalidField.pair.id}-${invalidField.side}`)?.focus()
				Materia.CreatorCore.cancelSave(`Enter a title and text of up to ${MAX_CARD_CHARACTERS} characters for both cards in each pair.`)
				return
			}
			const invalidLevel = levelsToSave.findIndex((level) => level.length < MIN_PAIRS_PER_LEVEL || level.length > MAX_PAIRS_PER_LEVEL || level.some((id) => !pairs.some((pair) => pair.id === id)))
			if (invalidLevel !== -1) {
				setShowLevelErrors(true)
				requestAnimationFrame(() => document.getElementById(`level-${invalidLevel + 1}-summary`)?.focus())
				Materia.CreatorCore.cancelSave(`Choose ${MIN_PAIRS_PER_LEVEL} to ${MAX_PAIRS_PER_LEVEL} pairs for each level.`)
				return
			}
			const pairIndexes = new Map(pairs.map((pair, index) => [pair.id, index]))
			const savedLevels = levelsToSave.map((level) => level.map((id) => pairIndexes.get(id)!))
			savedPairOrder.current = pairs.map((pair) => pair.id)
			Materia.CreatorCore.save(title.trim(), serializeExplicitPairs(pairs, title.trim(), {
				showTimer, mismatchHideSeconds: autoHide ? secondsValue : null,
			}, levelMode, savedLevels), QSET_VERSION)
		},
		onSaveComplete(qset) {
			const savedPairs = parsePairs(qset)
			if (!savedPairs || savedPairs.length !== savedPairOrder.current.length) return
			const itemIds = new Map(savedPairOrder.current.map((id, index) => [id, savedPairs[index].itemId]))
			setPairs((current) => current.map((pair) => ({ ...pair, itemId: itemIds.get(pair.id) ?? pair.itemId })))
		},
	}), [autoHide, levelCountValid, levelCountValue, levelMode, levels, pairs, secondsValid, secondsValue, showTimer, title])

	function addPair() {
		if (pairs.length >= MAX_LIBRARY_PAIRS) return
		const id = `pair-${nextPairId.current++}`
		focusId.current = `${id}-left`
		setPairs((current) => [...current, { id, itemId: null, left: '', right: '' }])
		setMessage(`Pair ${pairs.length + 1} added. Choose which levels will use it.`)
	}

	function removePair(index: number) {
		if (pairs.length <= MIN_PAIRS_PER_LEVEL) return
		const pair = pairs[index]
		const used = levels.filter((level) => level.includes(pair.id)).length
		if ((pair.left || pair.right || used > 0) && !window.confirm(`Remove pair ${index + 1}${used ? ` from ${used} ${used === 1 ? 'level' : 'levels'}` : ''}? Both cards will be removed.`)) return
		const remaining = pairs.filter((_, pairIndex) => pairIndex !== index)
		focusId.current = `${remaining[Math.min(index, remaining.length - 1)].id}-heading`
		setPairs(remaining)
		setLevels((current) => current.map((level) => level.filter((id) => id !== pair.id)))
		setMessage(`Pair ${index + 1} removed. ${remaining.length} pairs remaining.`)
	}

	function setMode(mode: LevelMode) {
		if (mode === levelMode) return
		if (mode === 'additive') {
			let inherited: string[] = []
			const combined = levels.map((level) => {
				inherited = Array.from(new Set([...inherited, ...level]))
				return inherited
			})
			if (combined.some((level) => level.length > MAX_PAIRS_PER_LEVEL)) {
				setLevelNotice(`Cannot build on earlier levels because a level would have more than ${MAX_PAIRS_PER_LEVEL} pairs. Remove some selections first.`)
				return
			}
			if (combined.some((level, index) => level.length !== levels[index].length) &&
				!window.confirm('Pairs from earlier levels will also be added to later levels. Continue?')) return
			setLevels(combined)
		}
		setLevelMode(mode)
		setLevelNotice('')
		setMessage(mode === 'additive' ? 'Levels now build on earlier levels.' : 'Levels can now be edited separately.')
	}

	function setFirstLevel(id: string, firstLevel: number | null) {
		setLevels((current) => current.map((level, index) => {
			const shouldAppear = firstLevel !== null && index >= firstLevel
			if (shouldAppear && !level.includes(id)) return [...level, id]
			if (!shouldAppear && level.includes(id)) return level.filter((pairId) => pairId !== id)
			return level
		}))
	}

	function toggleSeparatePair(levelIndex: number, id: string, checked: boolean) {
		setLevels((current) => current.map((level, index) => {
			if (index !== levelIndex) return level
			return checked ? [...level, id] : level.filter((pairId) => pairId !== id)
		}))
	}

	function resizedLevels(count: number): string[][] | null {
		if (count < levels.length) {
			const removedLevels = count + 1 === levels.length ? `level ${levels.length}` : `levels ${count + 1} through ${levels.length}`
			if (!window.confirm(`Remove ${removedLevels} and their selections? Your pairs will remain in the library.`)) return null
		}
		const next = levels.slice(0, count)
		while (next.length < count) next.push([...next[next.length - 1]])
		return next
	}

	function updateLevelCount(value: string) {
		setLevelCountInput(value)
		const count = Number(value)
		if (value.trim() === '' || !Number.isInteger(count) || count < MIN_LEVEL_COUNT || count > MAX_LEVEL_COUNT) return
		if (count === levels.length) return
		const next = resizedLevels(count)
		if (!next) {
			setLevelCountInput(String(levels.length))
			return
		}
		setLevels(next)
		if (count > levels.length) setMessage('New levels have the same pairs as the previous level. You can change them for each pair.')
		else if (count < levels.length) setMessage(`The game now has ${count} ${count === 1 ? 'level' : 'levels'}.`)
	}

	function openLevelSettings() {
		if (settingsRef.current) settingsRef.current.open = true
		requestAnimationFrame(() => levelCountRef.current?.focus())
	}

	return (
		<main className="creator explicit-creator">
			<h1>Concentration Creator</h1>
			<p className="creator-intro">Create matching pairs and choose where each pair appears.</p>
			<div className="card-field title-field">
				<label htmlFor="widget-title">Game title</label>
				<input id="widget-title" ref={titleRef} value={title} required aria-invalid={titleTouched && !title.trim() || undefined}
					aria-describedby={titleTouched && !title.trim() ? 'widget-title-error' : undefined}
					onChange={(event) => setTitle(event.target.value)} onBlur={() => setTitleTouched(true)} />
				{titleTouched && !title.trim() && <p className="field-error" id="widget-title-error">Enter a game title.</p>}
			</div>
			<section className="pairs-section" aria-labelledby="pairs-heading">
				<div className="pairs-heading">
					<div><h2 id="pairs-heading">Matching pairs</h2><p>Enter the two cards that make a match.</p></div>
					<span className="pair-total">{pairs.length} {pairs.length === 1 ? 'pair' : 'pairs'} in the library</span>
				</div>
				<p className="library-guidance">Your library can hold up to {MAX_LIBRARY_PAIRS} pairs. Each level can use 2 to {MAX_PAIRS_PER_LEVEL} pairs.</p>
				{unusedPairs > 0 && <p className="library-notice" role="status">{unusedPairs} {unusedPairs === 1 ? 'pair is' : 'pairs are'} not used in any level. Students will not see {unusedPairs === 1 ? 'it' : 'them'} until you select {unusedPairs === 1 ? 'it' : 'them'} for a level.</p>}
				{levelMode === 'additive' && pairs.length > MAX_PAIRS_PER_LEVEL && <p className="library-notice">With Keep earlier pairs, at most {MAX_PAIRS_PER_LEVEL} different pairs can appear across the game. To use more, select Choose separately in Game settings.</p>}
				<div className="levels-overview">
					<div className="levels-overview-heading"><strong>Pairs in each level</strong><button type="button" className="change-levels" onClick={openLevelSettings}>Change levels</button></div>
					<ul>
						{levels.map((level, index) => <li id={`level-${index + 1}-summary`} tabIndex={-1} key={index}>
							Level {index + 1}: {level.length} {level.length === 1 ? 'pair' : 'pairs'}
							{showLevelErrors && (level.length < MIN_PAIRS_PER_LEVEL || level.length > MAX_PAIRS_PER_LEVEL) && <span className="level-count-error">Choose 2 to {MAX_PAIRS_PER_LEVEL} pairs.</span>}
						</li>)}
					</ul>
					<p>{levelMode === 'additive' ? 'Choose the first level for each pair. It will also appear in later levels.' : 'Choose every level where each pair should appear.'}</p>
					{levels.some((level) => level.length >= MAX_PAIRS_PER_LEVEL) && <p>A level with {MAX_PAIRS_PER_LEVEL} pairs is full. Remove a pair from that level before adding another.</p>}
				</div>
				<p className="visually-hidden" role="status">{message}</p>
				<div className="pair-list">
					{pairs.map((pair, index) => {
						const usedIn = pairUsage.get(pair.id) ?? []
						const firstLevel = usedIn.length ? usedIn[0] - 1 : null
						return <section className="pair-editor" aria-labelledby={`${pair.id}-heading`} aria-describedby={usedIn.length === 0 ? `${pair.id}-usage` : undefined} key={pair.id}>
							<div className="pair-header">
								<div className="pair-heading-text">
									<h3 id={`${pair.id}-heading`} tabIndex={-1}>Pair {index + 1}</h3>
									{usedIn.length === 0 && <p className="pair-usage pair-usage--unused" id={`${pair.id}-usage`}>Not used in any level</p>}
								</div>
								<button className="remove-pair" type="button" aria-label={`Remove pair ${index + 1}`} disabled={pairs.length <= MIN_PAIRS_PER_LEVEL} onClick={() => removePair(index)}>
									Remove pair {index + 1}
								</button>
							</div>
							<div className="pair-fields">
								{(['left', 'right'] as const).map((side, sideIndex) => {
									const fieldId = `${pair.id}-${side}`
									const tooLong = pair[side].length > MAX_CARD_CHARACTERS
									const invalid = tooLong || (touched.has(fieldId) && !pair[side].trim())
									return <div className="card-field" key={side}>
										<label id={`${fieldId}-label`} htmlFor={fieldId}>{sideIndex === 0 ? 'First card' : 'Matching card'}</label>
										<textarea id={fieldId} aria-labelledby={`${pair.id}-heading ${fieldId}-label`} value={pair[side]} rows={2} maxLength={MAX_CARD_CHARACTERS} required
											aria-invalid={invalid || undefined} aria-describedby={`${fieldId}-count${invalid ? ` ${fieldId}-error` : ''}`}
											onChange={(event) => setPairs((current) => current.map((item) => item.id === pair.id ? { ...item, [side as CardSide]: event.target.value } : item))}
											onBlur={() => setTouched((current) => new Set(current).add(fieldId))} />
										<p className={`character-count${tooLong ? ' character-count--invalid' : ''}`} id={`${fieldId}-count`}>{pair[side].length} / {MAX_CARD_CHARACTERS}</p>
										{invalid && <p className="field-error" id={`${fieldId}-error`}>{tooLong ? `Shorten this card to ${MAX_CARD_CHARACTERS} characters or fewer.` : 'Enter card text.'}</p>}
									</div>
								})}
							</div>
							<fieldset className="pair-levels" aria-labelledby={`${pair.id}-heading ${pair.id}-assignment-heading`}>
								<legend id={`${pair.id}-assignment-heading`}>{levelMode === 'additive' ? 'First appears in' : 'Show in levels'}</legend>
								<div className="pair-level-options">
									{levelMode === 'additive' && <label className={`pair-level-option${firstLevel === null ? ' pair-level-option--selected' : ''}`}>
										<input type="radio" name={`first-level-${pair.id}`} checked={firstLevel === null} onChange={() => setFirstLevel(pair.id, null)} />
										<span>Not used</span>
									</label>}
									{levels.map((level, levelIndex) => {
										const selected = levelMode === 'additive' ? firstLevel === levelIndex : level.includes(pair.id)
										const full = levelMode === 'additive'
											? levels.some((later, index) => index >= levelIndex && !later.includes(pair.id) && later.length >= MAX_PAIRS_PER_LEVEL)
											: !selected && level.length >= MAX_PAIRS_PER_LEVEL
										const label = `Level ${levelIndex + 1}`
										return <label className={`pair-level-option${selected ? ' pair-level-option--selected' : ''}${full ? ' pair-level-option--disabled' : ''}`} key={levelIndex}>
											<input type={levelMode === 'additive' ? 'radio' : 'checkbox'} name={levelMode === 'additive' ? `first-level-${pair.id}` : undefined}
												checked={selected} disabled={full} aria-label={full ? `${label}, unavailable because a level has ${MAX_PAIRS_PER_LEVEL} pairs` : label}
												onChange={(event) => levelMode === 'additive' ? setFirstLevel(pair.id, levelIndex) : toggleSeparatePair(levelIndex, pair.id, event.target.checked)} />
											<span>{label}</span>
										</label>
									})}
								</div>
							</fieldset>
						</section>
					})}
				</div>
				<button className="add-pair" type="button" onClick={addPair} disabled={pairs.length >= MAX_LIBRARY_PAIRS}>Add a pair</button>
			</section>

			<details className="game-settings optional-settings" ref={settingsRef}>
				<summary>Game settings ({levels.length} {levels.length === 1 ? 'level' : 'levels'})</summary>
				<div className="optional-settings-content">
				<div>
					<div className="setting-row"><div className="setting-label"><label htmlFor="level-count">Number of levels</label></div>
						<NumberStepper id="level-count" label="number of levels" inputRef={levelCountRef} value={levelCountInput} min={MIN_LEVEL_COUNT} max={MAX_LEVEL_COUNT}
							invalid={levelCountTouched && !levelCountValid} onChange={setLevelCountInput} onStep={updateLevelCount}
							onBlur={() => { setLevelCountTouched(true); updateLevelCount(levelCountInput) }} /></div>
					{levelCountTouched && !levelCountValid && <p className="field-error" id="level-count-error">Enter a whole number from {MIN_LEVEL_COUNT} to {MAX_LEVEL_COUNT}.</p>}
				</div>
				<fieldset className="pair-selection">
					<legend>How should pairs be used across levels?</legend>
					<div className="pair-selection-options">
						<label className={`pair-option${levelMode === 'additive' ? ' pair-option--selected' : ''}`}>
							<span className="pair-option-text"><strong>Keep earlier pairs</strong><span>Each pair appears from its chosen level onward.</span></span>
							<input type="radio" name="level-mode" checked={levelMode === 'additive'} onChange={() => setMode('additive')} />
						</label>
						<label className={`pair-option${levelMode === 'separate' ? ' pair-option--selected' : ''}`}>
							<span className="pair-option-text"><strong>Choose separately</strong><span>Choose exactly which levels use each pair.</span></span>
							<input type="radio" name="level-mode" checked={levelMode === 'separate'} onChange={() => setMode('separate')} />
						</label>
					</div>
				</fieldset>
				{levelNotice && <p className="field-error" role="alert">{levelNotice}</p>}
				<div className="setting-row"><div className="setting-label"><label htmlFor="show-timer">Show elapsed time</label></div>
					<input id="show-timer" className="setting-switch" type="checkbox" role="switch" checked={showTimer} onChange={(event) => setShowTimer(event.target.checked)} /></div>
				<div className="setting-row"><div className="setting-label"><label htmlFor="mismatch-timed">Automatically hide mismatched cards</label>
					<SettingInfo label="mismatched cards">When off, mismatched cards stay face up until another card is selected. Matched cards always stay face up.</SettingInfo></div>
					<input id="mismatch-timed" className="setting-switch" type="checkbox" role="switch" checked={autoHide} onChange={(event) => setAutoHide(event.target.checked)} /></div>
				{autoHide && <div><div className="setting-row"><div className="setting-label"><label htmlFor="mismatch-seconds">Seconds before hiding</label></div>
					<NumberStepper id="mismatch-seconds" label="seconds before hiding" inputRef={secondsRef} value={mismatchSeconds} min={MIN_MISMATCH_SECONDS} max={MAX_MISMATCH_SECONDS}
						invalid={secondsTouched && !secondsValid} onChange={setMismatchSeconds} onBlur={() => setSecondsTouched(true)} /></div>
					{secondsTouched && !secondsValid && <p className="field-error" id="mismatch-seconds-error">Enter a whole number from {MIN_MISMATCH_SECONDS} to {MAX_MISMATCH_SECONDS}.</p>}</div>}
				</div>
			</details>
		</main>
	)
})

export default ExplicitCreator

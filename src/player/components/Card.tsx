import { useId, useLayoutEffect, useRef, useState } from 'react'

interface CardProps {
	revealed: boolean
	content: string
	cardNumber?: number
	cardId?: string
	matched?: boolean
	matchNumber?: number
	mismatch?: boolean
	onReveal?: () => void
	onDetailsOpenChange?: (open: boolean) => void
}

export default function Card({
	revealed,
	content,
	cardNumber,
	cardId,
	matched = false,
	matchNumber,
	mismatch = false,
	onReveal,
	onDetailsOpenChange,
}: CardProps) {
	const [hasOverflow, setHasOverflow] = useState(false)
	const cardRef = useRef<HTMLDivElement>(null)
	const previewRef = useRef<HTMLDivElement>(null)
	const textRef = useRef<HTMLParagraphElement>(null)
	const readMoreRef = useRef<HTMLSpanElement>(null)
	const dialogRef = useRef<HTMLDialogElement>(null)
	const returnFocusRef = useRef<HTMLElement | null>(null)
	const focusOnReveal = useRef(false)
	const pendingRevealFocus = useRef(false)
	const measuredOverflow = useRef(false)
	const previouslyRevealed = useRef(revealed)
	const titleId = useId()
	const previewId = useId()

	function openDetails(): boolean {
		const dialog = dialogRef.current
		if (!dialog) return false
		if (dialog.open) return true

		const focused = document.activeElement
		returnFocusRef.current = focused instanceof HTMLElement && focused !== document.body
			? focused
			: null
		dialog.showModal()
		onDetailsOpenChange?.(true)
		return true
	}

	function handleClose() {
		onDetailsOpenChange?.(false)
		const target = returnFocusRef.current
		returnFocusRef.current = null
		if (target?.isConnected) {
			target.focus()
		} else {
			previewRef.current?.focus()
		}
	}

	useLayoutEffect(() => {
		const newlyRevealed = revealed && !previouslyRevealed.current
		previouslyRevealed.current = revealed

		if (!revealed) {
			setHasOverflow(false)
			if (dialogRef.current?.open) dialogRef.current.close()
			return
		}

		const card = cardRef.current
		const preview = previewRef.current
		const text = textRef.current
		if (!card || !preview || !text) return

		let active = true
		const measure = () => {
			if (!active) return
			const previewStyle = getComputedStyle(preview)
			const textStyle = getComputedStyle(text)
			const availableHeight = preview.clientHeight -
				parseFloat(previewStyle.paddingTop) - parseFloat(previewStyle.paddingBottom)
			const availableWidth = text.clientWidth
			const lineHeight = parseFloat(textStyle.lineHeight)

			const overflow = text.scrollHeight > availableHeight + 1 ||
				text.scrollWidth > availableWidth + 1

			if (Number.isFinite(lineHeight) && lineHeight > 0) {
				let previewHeight = availableHeight
				const indicator = readMoreRef.current
				if (overflow && indicator) {
					// Clip symmetrically around the card's center so the indicator does not move the text up.
					const center = preview.getBoundingClientRect().top +
						parseFloat(previewStyle.paddingTop) + availableHeight / 2
					previewHeight = Math.min(availableHeight, 2 * (indicator.getBoundingClientRect().top - center - 2))
				}
				const lines = String(Math.max(1, Math.floor(previewHeight / lineHeight)))
				if (preview.style.getPropertyValue('--card-preview-lines') !== lines) {
					preview.style.setProperty('--card-preview-lines', lines)
				}
			}

			measuredOverflow.current = overflow
			setHasOverflow(overflow)

		}

		const observer = new ResizeObserver(measure)
		observer.observe(card)
		observer.observe(preview)
		observer.observe(text)
		measure()
		if (newlyRevealed) pendingRevealFocus.current = focusOnReveal.current
		focusOnReveal.current = false
		void document.fonts.ready.then(measure)

		return () => {
			active = false
			observer.disconnect()
		}
	}, [revealed, content])

	useLayoutEffect(() => {
		// Wait until the overflow-dependent role and label are rendered before focusing.
		if (!revealed || !pendingRevealFocus.current || measuredOverflow.current !== hasOverflow) return
		pendingRevealFocus.current = false
		previewRef.current?.focus()
	}, [revealed, hasOverflow])

	if (!revealed) {
		return (
			<button
				className="card-hidden"
				data-card-id={cardId}
				type="button"
				disabled={!onReveal}
				aria-label={`Reveal card ${cardNumber ?? ''}`.trim()}
				onClick={(event) => {
					focusOnReveal.current = document.activeElement === event.currentTarget
					onReveal?.()
				}}
			/>
		)
	}

	return (
		<div
			className={[
				'card-revealed',
				hasOverflow && 'card-revealed--long',
				matched && 'card-revealed--matched',
				mismatch && 'card-revealed--mismatch',
			].filter(Boolean).join(' ')}
			data-match-number={matched ? matchNumber : undefined}
			data-card-id={cardId}
			ref={cardRef}
		>
			{(matched || mismatch) && (
				<span className={`card-status-badge ${matched ? 'card-status-badge--matched' : 'card-status-badge--mismatch'}`} aria-hidden="true">
					{matched ? (
						<span title={`Matched pair ${matchNumber}`}>
							{matchNumber}
						</span>
					) : 'NO MATCH'}
				</span>
			)}
			<div
				className="card-preview"
				ref={previewRef}
				role={hasOverflow ? 'button' : 'group'}
				tabIndex={0}
				aria-label={`${cardNumber ? `Card ${cardNumber}, ` : ''}${matched ? `matched pair ${matchNumber}` : mismatch ? 'not a match' : 'revealed'}${hasOverflow ? ', open full card text' : ''}`}
				aria-describedby={previewId}
				aria-haspopup={hasOverflow ? 'dialog' : undefined}
				onClick={hasOverflow ? () => openDetails() : undefined}
				onKeyDown={hasOverflow ? (event) => {
					if (event.key === ' ') event.preventDefault()
					if (event.key === 'Enter' && !event.repeat) {
						event.preventDefault()
						openDetails()
					}
				} : undefined}
				onKeyUp={hasOverflow ? (event) => {
					if (event.key === ' ') {
						event.preventDefault()
						openDetails()
					}
				} : undefined}
			>
				<div className="card-preview-clip">
					<p className="card-content" id={previewId} ref={textRef}>{content}</p>
				</div>
				<span className="card-read-more" ref={readMoreRef} aria-hidden="true">Click to read more</span>
			</div>
			<dialog className="card-detail" aria-labelledby={titleId} onClose={handleClose} ref={dialogRef}>
				<div className="card-detail-header">
					<h2 id={titleId}>Card text</h2>
					<button className="card-detail-close" type="button" onClick={() => dialogRef.current?.close()} autoFocus>
						Close<span className="visually-hidden"> card text</span>
					</button>
				</div>
				<div className="card-detail-content" role="region" aria-label="Full card text" tabIndex={0}>
					<p>{content}</p>
				</div>
			</dialog>
		</div>
	)
}

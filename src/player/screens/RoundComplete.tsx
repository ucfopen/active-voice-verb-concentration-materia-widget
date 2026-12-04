import { useEffect, useRef } from 'react'

interface RoundCompleteProps {
	level: number
	minutes: number
	seconds: number
	showTimer: boolean
	isFinalRound: boolean
	onViewAnswers: () => void
	onNextLevel: () => void
}

export default function RoundComplete({
	level,
	minutes,
	seconds,
	showTimer,
	isFinalRound,
	onViewAnswers,
	onNextLevel,
}: RoundCompleteProps) {
	const dialogRef = useRef<HTMLDialogElement>(null)

	useEffect(() => {
		const dialog = dialogRef.current
		if (dialog && !dialog.open) dialog.showModal()
		return () => {
			if (dialog?.open) dialog.close()
		}
	}, [])

	return (
		<dialog
			className="round-complete-dialog"
			aria-labelledby="round-complete-title round-complete-description"
			onCancel={(event) => {
				event.preventDefault()
				onViewAnswers()
			}}
			ref={dialogRef}
		>
			<div className="round-complete-dialog-content">
				<div>
					<h2 id="round-complete-title">Nice!</h2>
					{!showTimer ? (
						<p id="round-complete-description">You finished Level {level}.</p>
					) : minutes > 0 ? (
						<p id="round-complete-description">
							You finished Level {level} in <strong>{minutes} minute(s)</strong> and{' '}
							<strong>{seconds} seconds</strong>
						</p>
					) : (
						<p id="round-complete-description">
							You finished Level {level} in <strong>{seconds} seconds</strong>
						</p>
					)}
				</div>
				<div className="round-complete-dialog-actions">
					<button className="button button-secondary" onClick={onViewAnswers} type="button">
						View Answers
						<span className="material-symbols-outlined button-icon" aria-hidden="true">
							check
						</span>
					</button>
					<button className="button button-primary" onClick={onNextLevel} type="button">
						{isFinalRound ? 'See Results' : 'Next Level'}
						<span className="material-symbols-outlined button-icon" aria-hidden="true">
							arrow_forward
						</span>
					</button>
				</div>
			</div>
		</dialog>
	)
}

import { useEffect, useRef } from 'react'
import Board from '../components/Board'

interface GameCompleteProps {
	levelTimes: number[]
	levelTurns: number[]
	levelMisses: number[]
	showTimer: boolean
	onViewScore: () => void
}

function formatTime(totalSeconds: number) {
	const minutes = Math.floor(totalSeconds / 60)
	const seconds = String(totalSeconds % 60).padStart(2, '0')
	return `${minutes}:${seconds}`
}

export default function GameComplete({ levelTimes, levelTurns, levelMisses, showTimer, onViewScore }: GameCompleteProps) {
	const headingRef = useRef<HTMLHeadingElement>(null)
	useEffect(() => { headingRef.current?.focus() }, [])
	const totalTime = levelTimes.reduce((total, time) => total + time, 0)
	const totalTurns = levelTurns.reduce((total, turns) => total + turns, 0)
	const totalMisses = levelMisses.reduce((total, misses) => total + misses, 0)

	return (
		<Board variant="content" label="Game complete">
			<section className="game-complete-layout" aria-labelledby="game-complete-title">
				<div className="game-complete-content">
					<table className="level-times" aria-label="Game statistics by level">
						<thead>
							<tr>
								<th scope="col">Level</th>
								{showTimer && <th scope="col">Time</th>}
								<th scope="col">Turns</th>
								<th scope="col">Misses</th>
							</tr>
						</thead>
						<tbody>
							{levelTimes.map((time, index) => (
								<tr key={index}>
									<th scope="row">Level {index + 1}</th>
									{showTimer && <td>{formatTime(time)}</td>}
									<td>{levelTurns[index] ?? 0}</td>
									<td>{levelMisses[index] ?? 0}</td>
								</tr>
							))}
						</tbody>
						<tfoot>
							<tr>
								<th scope="row">Total</th>
								{showTimer && <td>{formatTime(totalTime)}</td>}
								<td>{totalTurns}</td>
								<td>{totalMisses}</td>
							</tr>
						</tfoot>
					</table>
					<div className="game-complete-message">
						<h2 id="game-complete-title" ref={headingRef} tabIndex={-1}>Congrats! Game complete.</h2>
						<p>Your score is ready to view.</p>
						<button className="button button-primary" onClick={onViewScore} type="button">
							View Score
							<span className="material-symbols-outlined button-icon" aria-hidden="true">
								arrow_forward
							</span>
						</button>
					</div>
				</div>
			</section>
		</Board>
	)
}

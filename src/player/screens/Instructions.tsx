import Board from '../components/Board'

export default function Instructions({ onStart, mismatchHideSeconds }: { onStart: () => void, mismatchHideSeconds: number | null }) {
	return (
		<Board variant="content" label="Game instructions">
			<section className="instructions-screen" aria-labelledby="instructions-title">
				<div className="instructions-content">
					<h2 id="instructions-title">How to play</h2>
					<ul>
						<li>Flip over two cards at a time to find a matching pair.</li>
						<li>
							Matches stay face up. {mismatchHideSeconds === null
								? 'Non-matches flip back when you choose another card.'
								: `Non-matches flip back after ${mismatchHideSeconds} ${mismatchHideSeconds === 1 ? 'second' : 'seconds'}, or when you choose another card.`}
						</li>
						<li>Select a card marked “Click to read more” to see its full text.</li>
						<li>Complete all six rounds. Each round adds another pair.</li>
						<li>There is no time or attempt limit.</li>
					</ul>
					<button className="button button-primary" onClick={onStart} type="button">
						Start Game
					</button>
				</div>
			</section>
		</Board>
	)
}

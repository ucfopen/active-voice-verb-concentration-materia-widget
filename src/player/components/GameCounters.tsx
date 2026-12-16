export default function GameCounters({ turns, misses }: { turns: number, misses: number }) {
	return (
		<dl className="game-counters" aria-label="Game counters">
			<div className="timer game-counter">
				<dt>Turns</dt>
				<dd>{turns}</dd>
			</div>
			<div className="timer game-counter">
				<dt>Misses</dt>
				<dd>{misses}</dd>
			</div>
		</dl>
	)
}

import { useEffect, useRef, useState } from 'react'
import RoundBar from './components/RoundBar'
import GameCounters from './components/GameCounters'
import Timer from './components/Timer'
import Title from './components/Title'
import GameScreen from './screens/GameScreen'
import RoundComplete from './screens/RoundComplete'
import RoundAnswers from './screens/RoundAnswers'
import Instructions from './screens/Instructions'
import GameComplete from './screens/GameComplete'
import { shufflePairs, type RoundAnswerCard } from '../game/roundFlow'
import type { GameSettings, Pair } from '../game/qset'

type Screen = 'instructions' | 'playing' | 'finishing' | 'round-complete' | 'answers' | 'game-complete'

interface AppProps {
	title: string
	pairs: Pair[]
	settings: GameSettings
}

export default function App({ title, pairs, settings }: AppProps) {
	const [screen, setScreen] = useState<Screen>('instructions')
	const [currentRound, setCurrentRound] = useState(1)
	const [elapsedSeconds, setElapsedSeconds] = useState(0)
	const [levelTimes, setLevelTimes] = useState<number[]>([])
	const [turnsByLevel, setTurnsByLevel] = useState<Record<number, number>>({})
	const [missesByLevel, setMissesByLevel] = useState<Record<number, number>>({})
	const [roundAnswers, setRoundAnswers] = useState<RoundAnswerCard[]>([])
	const [gamePairs] = useState<Pair[]>(() => settings.pairOrder === 'random' ? shufflePairs(pairs) : pairs)
	const roundStartedAt = useRef<number | null>(null)
	const answersNextButton = useRef<HTMLButtonElement>(null)
	const levelTurns = Array.from({ length: settings.levelCount }, (_, index) => turnsByLevel[index + 1] ?? 0)
	const levelMisses = Array.from({ length: settings.levelCount }, (_, index) => missesByLevel[index + 1] ?? 0)

	useEffect(() => {
		if (screen === 'answers') answersNextButton.current?.focus()
	}, [screen])

	useEffect(() => {
		if (screen !== 'playing') return

		const updateElapsedTime = () => {
			if (roundStartedAt.current !== null) {
				setElapsedSeconds(Math.floor((Date.now() - roundStartedAt.current) / 1000))
			}
		}
		const interval = window.setInterval(updateElapsedTime, 250)
		return () => window.clearInterval(interval)
	}, [screen])

	function startRound(round: number) {
		setCurrentRound(round)
		setElapsedSeconds(0)
		roundStartedAt.current = Date.now()
		setScreen('playing')
	}

	function handleRoundMatched(answers: RoundAnswerCard[]) {
		const duration = roundStartedAt.current === null
			? elapsedSeconds
			: Math.floor((Date.now() - roundStartedAt.current) / 1000)
		roundStartedAt.current = null
		setElapsedSeconds(duration)
		setRoundAnswers(answers)
		setLevelTimes((times) => [...times, duration])
		setScreen('finishing')
	}

	function handleNextLevel() {
		if (currentRound >= settings.levelCount) {
			setScreen('game-complete')
			return
		}

		startRound(currentRound + 1)
	}

	function handleViewAnswers() {
		setScreen('answers')
	}

	function handleViewScore() {
		Materia.Engine.end()
	}

	return (
		<main className="app">
			<Title title={title} />
			<div className="game-toolbar">
				{(screen === 'playing' || screen === 'finishing' || screen === 'round-complete') && <div className="game-status">
					{settings.showTimer && <Timer time={elapsedSeconds} />}
					<GameCounters turns={turnsByLevel[currentRound] ?? 0} misses={missesByLevel[currentRound] ?? 0} />
				</div>}
				{screen === 'answers' && (
					<>
						<button
							className="button button-primary toolbar-action"
							ref={answersNextButton}
							aria-describedby="answers-context"
							onClick={handleNextLevel}
							type="button"
						>
							{currentRound >= settings.levelCount ? 'See Results' : 'Next Level'}
							<span className="material-symbols-outlined button-icon" aria-hidden="true">
								arrow_forward
							</span>
						</button>
						<span id="answers-context" className="visually-hidden">Answers for round {currentRound} follow on the board.</span>
					</>
				)}
				<RoundBar
					rounds={settings.levelCount}
					currentRound={screen === 'instructions' ? 0 : currentRound}
				roundComplete={screen === 'finishing' || screen === 'round-complete' || screen === 'answers' || screen === 'game-complete'}
				/>
			</div>
			{screen === 'instructions' && <Instructions levelCount={settings.levelCount} levelMode={settings.levelMode} pairSelection={settings.pairSelection} mismatchHideSeconds={settings.mismatchHideSeconds} onStart={() => startRound(1)} />}
			{(screen === 'playing' || screen === 'finishing' || screen === 'round-complete') && (
				<GameScreen
					key={currentRound}
					round={currentRound}
					pairs={settings.manualLevels ? settings.manualLevels[currentRound - 1].map((index) => pairs[index]) : gamePairs}
					pairCount={settings.pairsPerLevel[currentRound - 1]}
					pairSelection={settings.pairSelection}
					mismatchHideSeconds={settings.mismatchHideSeconds}
					onTurn={() => setTurnsByLevel((current) => ({
						...current,
						[currentRound]: (current[currentRound] ?? 0) + 1,
					}))}
					onMiss={() => setMissesByLevel((current) => ({
						...current,
						[currentRound]: (current[currentRound] ?? 0) + 1,
					}))}
					onRoundMatched={handleRoundMatched}
					onRoundReady={() => setScreen('round-complete')}
				/>
			)}
			{screen === 'round-complete' && (
				<RoundComplete
					level={currentRound}
					minutes={Math.floor(elapsedSeconds / 60)}
					seconds={elapsedSeconds % 60}
					showTimer={settings.showTimer}
					isFinalRound={currentRound >= settings.levelCount}
					onViewAnswers={handleViewAnswers}
					onNextLevel={handleNextLevel}
				/>
			)}
			{screen === 'answers' && <RoundAnswers level={currentRound} answers={roundAnswers} />}
			{screen === 'game-complete' && (
				<GameComplete levelTimes={levelTimes} levelTurns={levelTurns} levelMisses={levelMisses}
					showTimer={settings.showTimer} onViewScore={handleViewScore} />
			)}
		</main>
	)
}

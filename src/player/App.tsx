import { useEffect, useRef, useState } from 'react'
import RoundBar from './components/RoundBar'
import Timer from './components/Timer'
import Title from './components/Title'
import GameScreen from './screens/GameScreen'
import RoundComplete from './screens/RoundComplete'
import RoundAnswers from './screens/RoundAnswers'
import Instructions from './screens/Instructions'
import GameComplete from './screens/GameComplete'
import type { RoundAnswerCard } from '../game/roundFlow'
import type { GameSettings, Pair } from '../game/qset'

type Screen = 'instructions' | 'playing' | 'finishing' | 'round-complete' | 'answers' | 'game-complete'

const ROUND_COUNT = 6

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
	const [roundAnswers, setRoundAnswers] = useState<RoundAnswerCard[]>([])
	const roundStartedAt = useRef<number | null>(null)
	const scoreSubmitted = useRef(false)
	const answersNextButton = useRef<HTMLButtonElement>(null)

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
		if (currentRound >= ROUND_COUNT && !scoreSubmitted.current) {
			Materia.Score.submitFinalScoreFromClient(0, '', 100)
			Materia.Engine.end(false)
			scoreSubmitted.current = true
		}
		setScreen('finishing')
	}

	function handleNextLevel() {
		if (currentRound >= ROUND_COUNT) {
			setScreen('game-complete')
			return
		}

		startRound(currentRound + 1)
	}

	function handleViewAnswers() {
		setScreen('answers')
	}

	function handlePlayAgain() {
		setLevelTimes([])
		setRoundAnswers([])
		startRound(1)
	}

	return (
		<main className="app">
			<Title title={title} />
			<div className="game-toolbar">
				{settings.showTimer && (screen === 'playing' || screen === 'finishing' || screen === 'round-complete') && (
					<Timer time={elapsedSeconds} />
				)}
				{screen === 'answers' && (
					<>
						<button
							className="button button-primary toolbar-action"
							ref={answersNextButton}
							aria-describedby="answers-context"
							onClick={handleNextLevel}
							type="button"
						>
							{currentRound >= ROUND_COUNT ? 'See Results' : 'Next Level'}
							<span className="material-symbols-outlined button-icon" aria-hidden="true">
								arrow_forward
							</span>
						</button>
						<span id="answers-context" className="visually-hidden">Answers for round {currentRound} follow on the board.</span>
					</>
				)}
				<RoundBar
					rounds={ROUND_COUNT}
					currentRound={screen === 'instructions' ? 0 : currentRound}
					roundComplete={screen === 'finishing' || screen === 'round-complete' || screen === 'answers' || screen === 'game-complete'}
				/>
			</div>
			{screen === 'instructions' && <Instructions mismatchHideSeconds={settings.mismatchHideSeconds} onStart={() => startRound(1)} />}
			{(screen === 'playing' || screen === 'finishing' || screen === 'round-complete') && (
				<GameScreen
					key={currentRound}
					round={currentRound}
					pairs={pairs}
					mismatchHideSeconds={settings.mismatchHideSeconds}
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
					isFinalRound={currentRound >= ROUND_COUNT}
					onViewAnswers={handleViewAnswers}
					onNextLevel={handleNextLevel}
				/>
			)}
			{screen === 'answers' && <RoundAnswers level={currentRound} answers={roundAnswers} />}
			{screen === 'game-complete' && (
				<GameComplete levelTimes={levelTimes} showTimer={settings.showTimer} onPlayAgain={handlePlayAgain} />
			)}
		</main>
	)
}

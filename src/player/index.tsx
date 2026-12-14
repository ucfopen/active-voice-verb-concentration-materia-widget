import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import Board from './components/Board'
import Title from './components/Title'
import { getGameTitle, parsePlayablePairs, parseSettings } from '../game/qset'
import { isWindowDebugEnabled } from './debug'
import './styles/player.scss'

const rootElement = document.getElementById('root')

if (!rootElement) {
	throw new Error('Materia player root element was not found')
}

const root = createRoot(rootElement)

Materia.Engine.start({
	start: (instance, qset, version) => {
		const pairs = parsePlayablePairs(qset, version)
		const settings = parseSettings(qset)
		const title = getGameTitle(qset, instance?.name)
		root.render(
			<StrictMode>
				{pairs && settings ? (
					<App title={title} pairs={pairs} settings={settings} debug={isWindowDebugEnabled(window)} />
				) : (
					<main className="app">
						<Title title={title} />
						<Board variant="content" label="Game unavailable">
							<section className="instructions-screen" role="alert">
								<div className="instructions-content">
									<h2>Game unavailable</h2>
								<p>This game needs complete matching pairs and valid game settings. Please contact its creator.</p>
								</div>
							</section>
						</Board>
					</main>
				)}
			</StrictMode>,
		)

		// Report the real content height, rounded up to avoid a 1px iframe scrollbar.
		const observer = new ResizeObserver(() => {
			const height = Math.ceil(rootElement.getBoundingClientRect().height)
			if (height > 0) Materia.Engine.setHeight(height)
		})
		observer.observe(rootElement)
		window.addEventListener('unload', () => observer.disconnect(), { once: true })
	},
})

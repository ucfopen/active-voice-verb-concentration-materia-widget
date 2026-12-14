import { createRef, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App, { type CreatorHandle } from './App'
import ExplicitCreator from './ExplicitCreator'
import { DEFAULT_GAME_TITLE, DEFAULT_SETTINGS, emptyPairs, getGameTitle, isSupportedQsetVersion, parsePairs, parseSettings, type GameSettings, type Pair } from '../game/qset'
import './styles/creator.scss'

const rootElement = document.getElementById('root')

if (!rootElement) {
	throw new Error('Materia creator root element was not found')
}

const root = createRoot(rootElement)
const creator = createRef<CreatorHandle>()

function renderCreator(title: string, pairs: Pair[] | null, settings: GameSettings) {
	root.render(
		<StrictMode>
			<App ref={creator} initialTitle={title} initialPairs={pairs} initialSettings={settings} />
		</StrictMode>,
	)
}

function renderExplicitCreator(title: string, pairs: Pair[], settings: GameSettings, levels: string[][], levelMode: 'additive' | 'separate') {
	root.render(
		<StrictMode>
			<ExplicitCreator ref={creator} initialTitle={title} initialPairs={pairs} initialSettings={settings} initialLevels={levels} initialLevelMode={levelMode} />
		</StrictMode>,
	)
}

Materia.CreatorCore.start({
	initNewWidget: () => renderCreator(DEFAULT_GAME_TITLE, emptyPairs(), DEFAULT_SETTINGS),
	// The bundled creatorcore.js passes (widget, title, qset, version), while
	// the MWDK typings list (title, widgetInstance, qset, version).
	initExistingWidget: (first, second, qset, version) => {
		const instanceTitle = typeof first === 'string' ? first : typeof second === 'string' ? second : ''
		const title = getGameTitle(qset, instanceTitle)
		const pairs = isSupportedQsetVersion(version) ? parsePairs(qset) : null
		const settings = parseSettings(qset) ?? DEFAULT_SETTINGS
		if (pairs && settings.manualLevels && settings.levelMode) {
			renderExplicitCreator(title, pairs, settings, settings.manualLevels.map((level) => level.map((index) => pairs[index].id)), settings.levelMode)
		} else {
			renderCreator(title, pairs, settings)
		}
	},
	onSaveClicked: () => {
		if (creator.current) creator.current.save()
		else Materia.CreatorCore.cancelSave('The creator is still loading. Please try again.')
	},
	onSaveComplete: (_title, _widget, qset) => creator.current?.onSaveComplete(qset),
	manualResize: false,
})

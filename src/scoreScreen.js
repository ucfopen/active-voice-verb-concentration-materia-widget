function findScore(scoreData) {
	if (Array.isArray(scoreData)) {
		for (const item of scoreData) {
			const score = findScore(item)
			if (Number.isFinite(score)) return score
		}
		return NaN
	}
	if (!scoreData || typeof scoreData !== 'object') return NaN
	if (scoreData.score !== undefined && scoreData.score !== null) {
		const score = Number(scoreData.score)
		if (Number.isFinite(score)) return score
	}
	if (scoreData.overview) {
		const score = findScore(scoreData.overview)
		if (Number.isFinite(score)) return score
	}
	if (Array.isArray(scoreData.table)) {
		const finalScore = scoreData.table.find((item) =>
			item && String(item.message).toLowerCase() === 'final score',
		)
		if (finalScore) return Number(finalScore.value)
	}
	return NaN
}

function findCompletion(scoreData) {
	if (Array.isArray(scoreData)) {
		for (const item of scoreData) {
			const complete = findCompletion(item)
			if (complete !== null) return complete
		}
		return null
	}
	if (!scoreData || typeof scoreData !== 'object') return null
	if (typeof scoreData.complete === 'boolean') return scoreData.complete
	if (scoreData.overview) return findCompletion(scoreData.overview)
	return null
}

function repairLocalPlayAgain(instance) {
	const localHost = location.hostname === 'localhost' || location.hostname === '127.0.0.1'
	if (localHost && instance && instance.id && !instance.play_url) {
		try {
			const playAgain = window.parent.document.getElementById('play-again')
			if (playAgain) playAgain.href = `${location.origin}/embed/${encodeURIComponent(instance.id)}`
		} catch (_error) {
			// The Materia platform's own replay URL is used when the parent is cross-origin.
		}
	}
}

function showScore(scoreTable) {
	const score = findScore(scoreTable)
	const complete = findCompletion(scoreTable)
	const scoreElement = document.getElementById('final-score')
	const messageElement = document.getElementById('completion-message')

	if (!Number.isFinite(score)) {
		scoreElement.textContent = 'Score unavailable'
		messageElement.textContent = 'We could not load a score for this play.'
		return
	}

	scoreElement.textContent = `${Math.round(Math.max(0, Math.min(score, 100)))}%`
	messageElement.textContent = complete === false
		? 'Thanks for playing. Your current result is shown below.'
		: 'You completed the game. Your final result is shown below.'
}

Materia.ScoreCore.hideScoresOverview()
Materia.ScoreCore.hideResultsTable()
Materia.ScoreCore.start({
	start: function (instance, _qset, scoreTable) {
		showScore(scoreTable)
		repairLocalPlayAgain(instance)
		Materia.ScoreCore.setHeight(document.documentElement.scrollHeight)
	},
	update: function (_qset, scoreTable) {
		showScore(scoreTable)
		Materia.ScoreCore.setHeight(document.documentElement.scrollHeight)
	},
})

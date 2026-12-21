// commands/_duration-helper.js
// Fichier utilitaire — n'exporte pas de commande, donc ignoré par le handler.
// Parse une durée écrite en langage courant : "10m", "1h30m", "45s", "2h".

export function parseDuration(input) {
	if (!input) return null
	const regex = /(\d+)\s*(h|m|s)/gi
	let totalMs = 0
	let matched = false
	let m
	while ((m = regex.exec(input)) !== null) {
		matched = true
		const value = parseInt(m[1], 10)
		const unit = m[2].toLowerCase()
		if (unit === 'h') totalMs += value * 3600000
		else if (unit === 'm') totalMs += value * 60000
		else totalMs += value * 1000
	}
	if (!matched) return null
	return totalMs
}

export function formatDuration(ms) {
	const totalSeconds = Math.round(ms / 1000)
	const h = Math.floor(totalSeconds / 3600)
	const m = Math.floor((totalSeconds % 3600) / 60)
	const s = totalSeconds % 60
	const parts = []
	if (h) parts.push(`${h}h`)
	if (m) parts.push(`${m}m`)
	if (s || !parts.length) parts.push(`${s}s`)
	return parts.join(' ')
}

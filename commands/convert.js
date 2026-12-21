// commands/convert.js
// Convertisseur d'unités simple (longueur, poids, température).
const FACTORS = {
	// longueur -> mètres
	km: 1000, m: 1, cm: 0.01, mm: 0.001, mi: 1609.344, yd: 0.9144, ft: 0.3048, in: 0.0254,
	// poids -> kilogrammes
	kg: 1, g: 0.001, lb: 0.453592, oz: 0.0283495, t: 1000
}
const LENGTH_WEIGHT_UNITS = new Set(Object.keys(FACTORS))
const TEMP_UNITS = new Set(['c', 'f', 'k'])

function convertTemp(value, from, to) {
	let celsius
	if (from === 'c') celsius = value
	else if (from === 'f') celsius = (value - 32) * (5 / 9)
	else celsius = value - 273.15 // kelvin

	if (to === 'c') return celsius
	if (to === 'f') return celsius * (9 / 5) + 32
	return celsius + 273.15
}

export default {
	name: 'convert',
	description: 'Convertit une unité (ex: .convert 10 km mi, .convert 36.6 c f)',
	async execute({ sock, msg, jid, args }) {
		const [rawValue, rawFrom, rawTo] = args
		const value = parseFloat(rawValue)
		const from = (rawFrom || '').toLowerCase()
		const to = (rawTo || '').toLowerCase()

		if (!Number.isFinite(value) || !from || !to) {
			await sock.sendMessage(jid, {
				text: 'Usage : .convert <valeur> <de> <vers>\nEx : .convert 10 km mi\nEx : .convert 100 c f\n\nUnités : km m cm mm mi yd ft in · kg g lb oz t · c f k'
			}, { quoted: msg })
			return
		}

		try {
			let result

			if (TEMP_UNITS.has(from) && TEMP_UNITS.has(to)) {
				result = convertTemp(value, from, to)
			} else if (LENGTH_WEIGHT_UNITS.has(from) && LENGTH_WEIGHT_UNITS.has(to)) {
				const isWeight = ['kg', 'g', 'lb', 'oz', 't'].includes(from)
				const isWeightTo = ['kg', 'g', 'lb', 'oz', 't'].includes(to)
				if (isWeight !== isWeightTo) throw new Error('Unités incompatibles (longueur vs poids)')
				result = (value * FACTORS[from]) / FACTORS[to]
			} else {
				throw new Error(`Unité inconnue : "${from}" ou "${to}"`)
			}

			const rounded = Math.round(result * 10000) / 10000
			await sock.sendMessage(jid, {
				text: `🔁 ${value} ${from} = *${rounded}* ${to}`
			}, { quoted: msg })
		} catch (err) {
			await sock.sendMessage(jid, { text: `❌ ${err.message}` }, { quoted: msg })
		}
	}
}

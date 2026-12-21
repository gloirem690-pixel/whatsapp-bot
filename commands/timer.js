// commands/timer.js
import { parseDuration, formatDuration } from './_duration-helper.js'

const MAX_DELAY_MS = 3 * 3600000 // 3h max pour une minuterie simple

export default {
	name: 'timer',
	description: 'Lance une minuterie (ex: .timer 5m)',
	async execute({ sock, msg, jid, args }) {
		const durationMs = parseDuration(args[0])
		if (!durationMs) {
			await sock.sendMessage(jid, {
				text: 'Usage : .timer <durée>\nEx : .timer 5m\nEx : .timer 1h'
			}, { quoted: msg })
			return
		}
		if (durationMs > MAX_DELAY_MS) {
			await sock.sendMessage(jid, { text: '❌ Maximum 3h pour une minuterie.' }, { quoted: msg })
			return
		}

		await sock.sendMessage(jid, {
			text: `⏳ Minuterie lancée : ${formatDuration(durationMs)}`
		}, { quoted: msg })

		setTimeout(() => {
			sock.sendMessage(jid, { text: '⏰ Temps écoulé !' }, { quoted: msg }).catch(() => {})
		}, durationMs)
	}
}

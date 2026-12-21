// commands/remind.js
// Rappel ponctuel. Stockage en mémoire uniquement (voir lib/recent.js pour
// la même limitation assumée) : un redémarrage du bot annule les rappels en
// attente. Suffisant pour des rappels à court/moyen terme (minutes/heures).
import { parseDuration, formatDuration } from './_duration-helper.js'

const MAX_DELAY_MS = 24 * 3600000 // 24h max

export default {
	name: 'remind',
	description: 'Programme un rappel (ex: .remind 10m Sortir le linge)',
	async execute({ sock, msg, jid, text, args }) {
		const durationMs = parseDuration(args[0])
		if (!durationMs) {
			await sock.sendMessage(jid, {
				text: 'Usage : .remind <durée> <texte>\nEx : .remind 10m Sortir le linge\nEx : .remind 1h30m Appeler le client'
			}, { quoted: msg })
			return
		}

		const reminderText = args.slice(1).join(' ').trim()
		if (!reminderText) {
			await sock.sendMessage(jid, { text: '❌ Indique le texte du rappel.' }, { quoted: msg })
			return
		}
		if (durationMs > MAX_DELAY_MS) {
			await sock.sendMessage(jid, { text: '❌ Maximum 24h pour un rappel.' }, { quoted: msg })
			return
		}

		const author = msg.key.participant || jid
		const mention = jid.endsWith('@g.us') ? [author] : []
		const tag = jid.endsWith('@g.us') ? `@${author.split('@')[0]} ` : ''

		await sock.sendMessage(jid, {
			text: `⏰ Rappel programmé dans ${formatDuration(durationMs)} : _${reminderText}_`
		}, { quoted: msg })

		setTimeout(() => {
			sock.sendMessage(jid, {
				text: `⏰ ${tag}Rappel : *${reminderText}*`,
				mentions: mention
			}).catch(() => {})
		}, durationMs)
	}
}

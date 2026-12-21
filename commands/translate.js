// commands/translate.js
// Traduction vers une langue arbitraire, via l'IA (Groq). Complémentaire à
// lib/translate.js::translateToFrench (utilisé en interne par .quote).
import { translateText } from '../lib/translate.js'

export default {
	name: 'translate',
	description: 'Traduit un texte (ex: .translate anglais Bonjour tout le monde)',
	async execute({ sock, msg, jid, args, text }) {
		const targetLang = args[0]
		const content = args.slice(1).join(' ')

		if (!targetLang || !content) {
			await sock.sendMessage(jid, {
				text: 'Usage : .translate <langue> <texte>\nEx : .translate anglais Bonjour tout le monde\nEx : .translate es Comment ça va ?'
			}, { quoted: msg })
			return
		}

		try {
			const translated = await translateText(content, targetLang)
			await sock.sendMessage(jid, {
				text: `🌐 *Traduction (${targetLang})*\n${translated}`
			}, { quoted: msg })
		} catch (err) {
			await sock.sendMessage(jid, { text: `❌ Échec de la traduction : ${err.message}` }, { quoted: msg })
		}
	}
}

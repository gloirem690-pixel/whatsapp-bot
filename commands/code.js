// commands/code.js
// Génère un extrait de code via l'IA (Groq), formaté en bloc de code.
import Groq from 'groq-sdk'

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })
const MODEL = 'openai/gpt-oss-120b'
const MAX_MESSAGE_LENGTH = 3500 // marge sous la limite WhatsApp (~65k, mais on reste lisible)

export default {
	name: 'code',
	description: 'Génère un extrait de code avec l\'IA (ex: .code fonction JS de tri rapide)',
	async execute({ sock, msg, jid, text }) {
		if (!text?.trim()) {
			await sock.sendMessage(jid, {
				text: 'Usage : .code <description>\nEx : .code fonction Python qui vérifie si un nombre est premier'
			}, { quoted: msg })
			return
		}

		try {
			const completion = await groq.chat.completions.create({
				model: MODEL,
				messages: [
					{
						role: 'system',
						content: 'Tu es un assistant de programmation. Réponds avec le code demandé dans UN SEUL bloc de code markdown (```langage ... ```), suivi au maximum de 2 phrases d\'explication en français. Pas de code malveillant, pas de script destiné à nuire à un système ou à un tiers.'
					},
					{ role: 'user', content: text }
				],
				temperature: 0.3,
				max_tokens: 1200
			})

			let answer = completion.choices?.[0]?.message?.content?.trim()
			if (!answer) throw new Error('Réponse vide')

			if (answer.length > MAX_MESSAGE_LENGTH) {
				answer = answer.slice(0, MAX_MESSAGE_LENGTH) + '\n… (réponse tronquée, précise ta demande pour un extrait plus court)'
			}

			await sock.sendMessage(jid, { text: answer }, { quoted: msg })
		} catch (err) {
			await sock.sendMessage(jid, { text: `❌ Échec de la génération : ${err.message}` }, { quoted: msg })
		}
	}
}

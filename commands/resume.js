// commands/resume.js
// Résumé IA d'un texte fourni, ou du message cité (reply), via Groq.
import Groq from 'groq-sdk'

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })
const MODEL = 'openai/gpt-oss-120b'

function extractQuotedText(msg) {
	const ctx = msg.message?.extendedTextMessage?.contextInfo
	const quoted = ctx?.quotedMessage
	if (!quoted) return ''
	return quoted.conversation || quoted.extendedTextMessage?.text || ''
}

export default {
	name: 'resume',
	description: 'Résume un texte avec l\'IA (ou réponds à un message à résumer)',
	async execute({ sock, msg, jid, text }) {
		const source = text?.trim() || extractQuotedText(msg)

		if (!source) {
			await sock.sendMessage(jid, {
				text: 'Usage : .resume <texte>\nOu réponds (reply) à un message avec .resume'
			}, { quoted: msg })
			return
		}

		try {
			const completion = await groq.chat.completions.create({
				model: MODEL,
				messages: [
					{
						role: 'system',
						content: 'Tu résumes des textes en français, de façon claire et concise (3 à 5 phrases maximum ou une courte liste à puces si pertinent). Réponds uniquement avec le résumé.'
					},
					{ role: 'user', content: source }
				],
				temperature: 0.4,
				max_tokens: 400
			})

			const summary = completion.choices?.[0]?.message?.content?.trim()
			if (!summary) throw new Error('Résumé vide')

			await sock.sendMessage(jid, { text: `📝 *Résumé*\n${summary}` }, { quoted: msg })
		} catch (err) {
			await sock.sendMessage(jid, { text: `❌ Échec du résumé : ${err.message}` }, { quoted: msg })
		}
	}
}

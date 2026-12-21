// commands/describe.js
// Décrit une image via le modèle de vision de Groq (réponds à une image).
import { downloadMediaMessage } from '@qadeer-xtech/stablebail'
import Groq from 'groq-sdk'
import pino from 'pino'

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })
const VISION_MODEL = 'qwen/qwen3.8-27b'
const silentLogger = pino({ level: 'silent' })

export default {
	name: 'describe',
	description: 'Décrit une image avec l\'IA (réponds à une image avec .describe [question])',
	async execute({ sock, msg, jid, text }) {
		const ctx = msg.message?.extendedTextMessage?.contextInfo
		const quoted = ctx?.quotedMessage
		const directImage = msg.message?.imageMessage

		const imageMessage = quoted?.imageMessage || directImage
		if (!imageMessage) {
			await sock.sendMessage(jid, {
				text: 'Usage : réponds à une image avec .describe [question optionnelle]'
			}, { quoted: msg })
			return
		}

		try {
			const fakeMsg = quoted
				? { key: { remoteJid: jid, fromMe: false, id: ctx.stanzaId || msg.key.id, participant: msg.key.participant }, message: quoted }
				: msg

			const buffer = await downloadMediaMessage(fakeMsg, 'buffer', {}, { logger: silentLogger })
			if (!buffer) throw new Error('Échec du téléchargement de l\'image')

			const base64 = buffer.toString('base64')
			const mimetype = imageMessage.mimetype || 'image/jpeg'
			const question = text?.trim() || 'Décris cette image en français, de façon claire et détaillée.'

			const completion = await groq.chat.completions.create({
				model: VISION_MODEL,
				messages: [{
					role: 'user',
					content: [
						{ type: 'text', text: question },
						{ type: 'image_url', image_url: { url: `data:${mimetype};base64,${base64}` } }
					]
				}],
				temperature: 0.5,
				max_tokens: 500
			})

			const answer = completion.choices?.[0]?.message?.content?.trim()
			if (!answer) throw new Error('Réponse vide')

			await sock.sendMessage(jid, { text: `🖼️ ${answer}` }, { quoted: msg })
		} catch (err) {
			await sock.sendMessage(jid, { text: `❌ Échec de l'analyse : ${err.message}` }, { quoted: msg })
		}
	}
}

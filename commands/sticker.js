// commands/sticker.js
// Convertit une image (ou une courte vidéo) citée en sticker WhatsApp (webp).
import { downloadMediaMessage } from '@qadeer-xtech/stablebail'
import { ffmpeg } from 'mediaforge'
import fs from 'node:fs'
import path from 'node:path'
import pino from 'pino'

const silentLogger = pino({ level: 'silent' })
const MAX_VIDEO_SECONDS = 6 // durée max d'un sticker animé

export default {
	name: 'sticker',
	description: 'Convertit une image ou une courte vidéo en sticker (réponds avec .sticker)',
	async execute({ sock, msg, jid }) {
		const ctx = msg.message?.extendedTextMessage?.contextInfo
		const quoted = ctx?.quotedMessage || (msg.message?.imageMessage ? msg.message : null)

		const isImage = Boolean(quoted?.imageMessage || msg.message?.imageMessage)
		const isVideo = Boolean(quoted?.videoMessage)

		if (!isImage && !isVideo) {
			await sock.sendMessage(jid, {
				text: '❌ Réponds à une image ou une courte vidéo (max 6s) avec .sticker'
			}, { quoted: msg })
			return
		}

		const stamp = Date.now()
		const tempIn = path.resolve(`./temp_sticker_in_${stamp}${isVideo ? '.mp4' : '.jpg'}`)
		const tempOut = path.resolve(`./temp_sticker_out_${stamp}.webp`)

		try {
			const fakeMsg = quoted
				? {
					key: { remoteJid: jid, fromMe: false, id: ctx?.stanzaId || msg.key.id, participant: msg.key.participant },
					message: quoted
				}
				: msg

			const buffer = await downloadMediaMessage(fakeMsg, 'buffer', {}, { logger: silentLogger })
			if (!buffer) throw new Error('Échec du téléchargement du média')

			fs.writeFileSync(tempIn, buffer)

			const scalePad = 'scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000'

			const builder = ffmpeg(tempIn)
				.output(tempOut)
				.videoFilter(isVideo ? `fps=15,${scalePad}` : scalePad)
				.videoCodec('libwebp')
				.noAudio()
				.addOutputOption('-loop', '0', '-preset', 'default', '-an', '-vsync', '0', '-qscale', '75')

			if (isVideo) builder.duration(MAX_VIDEO_SECONDS)

			await builder.run()

			const stickerBuffer = fs.readFileSync(tempOut)
			await sock.sendMessage(jid, { sticker: stickerBuffer }, { quoted: msg })
		} catch (err) {
			await sock.sendMessage(jid, { text: `❌ Impossible de créer le sticker : ${err.message}` }, { quoted: msg })
		} finally {
			try { if (fs.existsSync(tempIn)) fs.unlinkSync(tempIn) } catch {}
			try { if (fs.existsSync(tempOut)) fs.unlinkSync(tempOut) } catch {}
		}
	}
}

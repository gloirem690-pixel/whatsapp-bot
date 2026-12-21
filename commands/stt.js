// commands/stt.js
// Transcrit un message vocal en texte via Groq Whisper (déjà configuré).
import { downloadMediaMessage } from '@qadeer-xtech/stablebail'
import pino from 'pino'

const silentLogger = pino({ level: 'silent' })

export default {
    name: 'stt',
    description: 'Transcrit un message vocal en texte (réponds à un audio avec .stt)',
    async execute({ sock, msg, jid, args }) {
        const ctx = msg.message?.extendedTextMessage?.contextInfo
        const quoted = ctx?.quotedMessage

        if (!quoted?.audioMessage) {
            await sock.sendMessage(jid, {
                text: '❌ Réponds à un message vocal avec .stt'
            }, { quoted: msg })
            return
        }

        const GROQ_KEY = process.env.GROQ_API_KEY
        if (!GROQ_KEY) {
            await sock.sendMessage(jid, {
                text: '❌ GROQ_API_KEY non configurée (nécessaire pour Whisper)'
            }, { quoted: msg })
            return
        }

        try {
            await sock.sendMessage(jid, { text: '🎤 Transcription en cours...' }, { quoted: msg })

            // 1. Télécharger l'audio
            const fakeMsg = {
                key: {
                    remoteJid: jid,
                    fromMe: false,
                    id: ctx.stanzaId || msg.key.id,
                    participant: msg.key.participant
                },
                message: quoted
            }

            const buffer = await downloadMediaMessage(
                fakeMsg,
                'buffer',
                {},
                { logger: silentLogger }
            )

            if (!buffer || buffer.length === 0) {
                throw new Error('Audio vide ou introuvable')
            }

            // Vérifier la taille (limite Whisper = 25 Mo)
            if (buffer.length > 25 * 1024 * 1024) {
                throw new Error('Audio trop volumineux (> 25 Mo)')
            }

            // 2. Déterminer l'extension selon le mimetype
            const mimetype = quoted.audioMessage.mimetype || 'audio/ogg'
            const ext = mimetype.includes('mp4') ? 'm4a'
                : mimetype.includes('mpeg') ? 'mp3'
                : mimetype.includes('wav') ? 'wav'
                : 'ogg'

            // 3. Envoyer à Groq Whisper
            const formData = new FormData()
            formData.append('file', new Blob([buffer], { type: mimetype }), `audio.${ext}`)
            formData.append('model', 'whisper-large-v3')
            // Si un argument de langue est fourni (ex: .stt en, .stt fr), l'utiliser
            const lang = args?.[0]?.toLowerCase()
            if (lang && /^[a-z]{2}$/.test(lang)) {
                formData.append('language', lang)
            }

            const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
                method: 'POST',
                headers: { Authorization: `Bearer ${GROQ_KEY}` },
                body: formData
            })

            if (!res.ok) {
                const errText = await res.text()
                throw new Error(`Groq HTTP ${res.status} : ${errText.slice(0, 200)}`)
            }

            const data = await res.json()
            const text = data.text?.trim()

            if (!text) {
                await sock.sendMessage(jid, { text: '❌ Transcription vide (audio trop court ou inaudible)' }, { quoted: msg })
                return
            }

            await sock.sendMessage(jid, {
                text: `🎤 *Transcription*\n\n${text}`
            }, { quoted: msg })
        } catch (err) {
            console.error('Erreur .stt:', err)
            await sock.sendMessage(jid, {
                text: `❌ Échec de la transcription : ${err.message}`
            }, { quoted: msg })
        }
    }
}
import { downloadMediaMessage, normalizeMessageContent } from '@qadeer-xtech/stablebail'
import pino from 'pino'
import fs from 'node:fs'
import path from 'node:path'

const silentLogger = pino({ level: 'silent' })

// Déballage robuste : gère viewOnceMessageV2, V2Extension, et associatedChildMessage
function unwrapContent(quoted) {
    let content = quoted

    // 1. Wrappers standards
    const wrappers = [
        'viewOnceMessageV2',
        'viewOnceMessageV2Extension',
        'viewOnceMessage',
        'ephemeralMessage'
    ]
    for (const w of wrappers) {
        if (content?.[w]?.message) {
            content = content[w].message
            break
        }
    }

    // 2. Fallback : normalizeMessageContent (Baileys officiel)
    if (!content?.imageMessage && !content?.videoMessage && !content?.audioMessage) {
        const normalized = normalizeMessageContent(content)
        if (normalized) content = normalized
    }

    // 3. Fallback spécifique : associatedChildMessage (issue #1872)
    if (!content?.imageMessage && !content?.videoMessage && !content?.audioMessage) {
        if (content?.associatedChildMessage?.message) {
            content = content.associatedChildMessage.message
        }
    }

    return content
}

export default {
    name: 'vv',
    description: 'Extrait une vue unique et l\'envoie dans ton chat privé',
    async execute({ sock, msg, jid }) {
        const ctx = msg.message?.extendedTextMessage?.contextInfo
        const quoted = ctx?.quotedMessage

        if (!quoted) {
            await sock.sendMessage(jid, { text: '❌ Réponds à une vue unique avec .vv' }, { quoted: msg })
            return
        }

        // Log de diagnostic : voir la structure réelle du message cité
        console.log('[.vv] quoted keys:', Object.keys(quoted))
        console.log('[.vv] quoted JSON (extrait):', JSON.stringify(quoted).slice(0, 800))

        const content = unwrapContent(quoted)

        console.log('[.vv] content keys:', content ? Object.keys(content) : 'null')

        const isImage = !!content?.imageMessage
        const isVideo = !!content?.videoMessage
        const isAudio = !!content?.audioMessage

        if (!isImage && !isVideo && !isAudio) {
            await sock.sendMessage(jid, {
                text: '❌ Aucun média trouvé. Vérifie que le bot utilise bien l\'identité AndroidPhone et que la vue unique n\'a pas déjà été ouverte.'
            }, { quoted: msg })
            return
        }

        // Forcer viewOnce = false
        const forceViewOnceFalse = (obj) => {
            if (!obj || typeof obj !== 'object') return
            for (const k in obj) {
                if (k === 'viewOnce' && typeof obj[k] === 'boolean') obj[k] = false
                else if (typeof obj[k] === 'object') forceViewOnceFalse(obj[k])
            }
        }
        forceViewOnceFalse(content)

        const fakeMsg = {
            key: {
                remoteJid: jid,
                fromMe: false,
                id: ctx.stanzaId || msg.key.id,
                participant: msg.key.participant
            },
            message: content
        }

        try {
            const buffer = await downloadMediaMessage(
                fakeMsg,
                'buffer',
                {},
                { logger: silentLogger, reuploadRequest: sock.updateMediaMessage }
            )

            const isGroup = jid.endsWith('@g.us')
            const userJid = isGroup ? msg.key.participant : jid

            if (isImage) await sock.sendMessage(userJid, { image: buffer })
            else if (isVideo) await sock.sendMessage(userJid, { video: buffer })
            else if (isAudio) await sock.sendMessage(userJid, {
                audio: buffer,
                mimetype: content.audioMessage.mimetype || 'audio/mp4'
            })

            await sock.sendMessage(jid, {
                text: isGroup ? '✅ Envoyé dans ton chat privé' : '✅ Envoyé dans ton chat'
            }, { quoted: msg })
        } catch (err) {
            console.error('[.vv] Erreur download:', err.message)
            await sock.sendMessage(jid, {
                text: `❌ Échec du téléchargement : ${err.message}`
            }, { quoted: msg })
        }
    }
}
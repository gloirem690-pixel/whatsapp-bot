// handler.js
// Charge automatiquement les commandes et dispatche les messages.
// L'hibernation est gérée en AMONT dans index.js (messages.upsert).
// Ici : plus besoin de check hibernation.

import { readdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { getActiveQuiz, submitAnswer } from './lib/quiz.js'
import { isAiModeActive, markBotMessage, isBotMessage } from './lib/ai-mode.js'
import { askAI } from './lib/ai.js'
import { buildContextKey, getGroqMessages, addMessage } from './lib/memory.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const COMMANDS_DIR = path.join(__dirname, 'commands')

export async function loadCommands(logger) {
    const commands = new Map()
    const entries = await readdir(COMMANDS_DIR)
    const files = entries.filter((f) => f.endsWith('.js'))

    for (const file of files) {
        try {
            const moduleUrl = pathToFileURL(path.join(COMMANDS_DIR, file)).href
            const mod = await import(moduleUrl)
            const command = mod.default

            if (!command || typeof command.name !== 'string' || typeof command.execute !== 'function') {
                logger.warn({ file }, "Commande ignoree : export par defaut invalide (name/execute manquants)")
                continue
            }

            commands.set(command.name.toLowerCase(), command)
        } catch (err) {
            logger.error({ file, err }, "Echec du chargement d'une commande, ignoree")
        }
    }

    logger.info({ count: commands.size, names: [...commands.keys()] }, 'Commandes chargees')
    return commands
}

function extractText(msg) {
    return msg.message?.conversation || msg.message?.extendedTextMessage?.text || ''
}

export async function handleQuizAnswer({ sock, msg, jid, logger }) {
    const body = extractText(msg)
    if (!body) return false

    const answer = body.trim().toUpperCase()
    if (!['A', 'B', 'C', 'D'].includes(answer)) return false

    const quiz = await getActiveQuiz(jid)
    if (!quiz) return false

    const userId = msg.key.participant || jid

    let result
    try {
        result = await submitAnswer(quiz._id, userId, jid, answer)
    } catch (err) {
        logger?.error({ err, quizId: quiz._id.toString() }, 'Erreur submitAnswer quiz')
        await sock.sendMessage(jid, {
            text: '❌ Erreur lors de l\'enregistrement de ta réponse. Réessaie.'
        }, { quoted: msg })
        return true
    }

    const mention = `@${userId.split('@')[0]}`

    if (result.status === 'accepted') {
        await sock.sendMessage(jid, { text: `🎯 ${mention} a répondu au quiz !`, mentions: [userId] }, { quoted: msg })
    } else if (result.status === 'already_participated') {
        await sock.sendMessage(jid, {
            text: `⚠️ ${mention}, tu as déjà participé à ce quiz !\n\nTa réponse a déjà été enregistrée.\nIl est impossible de la modifier.`,
            mentions: [userId]
        }, { quoted: msg })
    } else if (result.status === 'expired') {
        await sock.sendMessage(jid, { text: '⏱️ Ce quiz est terminé. Attends le prochain !' }, { quoted: msg })
    } else if (result.status === 'quiz_not_found' || result.status === 'invalid') {
        return false
    }

    return true
}

export async function handleAiMode({ sock, msg, jid, logger }) {
    const body = extractText(msg)
    if (!body) return false
    if (body.startsWith('.')) return false
    if (isBotMessage(msg.key.id)) return false

    let active
    try { active = await isAiModeActive(jid) }
    catch (err) { logger?.error({ err }, 'Erreur checkAiMode'); return false }
    if (!active) return false

    const isGroup = jid.endsWith('@g.us')
    const contextKey = buildContextKey(jid, isGroup)

    let senderName = null
    if (isGroup && msg.key.participant) {
        const id = msg.key.participant.split('@')[0]
        senderName = msg.pushName || id
    }

    try {
        const history = await getGroqMessages(contextKey, 20)
        const messages = [...history, { role: 'user', content: body }]
        const reply = await askAI(messages)

        await addMessage(contextKey, 'user', body, senderName)
        await addMessage(contextKey, 'assistant', reply)

        const sent = await sock.sendMessage(jid, { text: reply }, { quoted: msg })
        if (sent?.key?.id) markBotMessage(sent.key.id)
    } catch (err) {
        logger?.error({ err }, 'Erreur IA mode libre')
        await sock.sendMessage(jid, { text: `❌ Erreur IA : ${err.message}` }, { quoted: msg }).catch(() => {})
    }

    return true
}

export async function dispatch({ sock, msg, commands, prefix, logger }) {
    const jid = msg.key.remoteJid
    if (!jid) return

    const body = extractText(msg)
    if (!body) return

    // ----- 1. Commandes classiques (préfixe ".") -----
    if (body.startsWith(prefix)) {
        const [rawName, ...args] = body.slice(prefix.length).trim().split(/\s+/)
        const name = rawName?.toLowerCase()
        if (!name) return

        const command = commands.get(name)
        if (!command) return

        try {
            await command.execute({ sock, msg, args, text: args.join(' '), commands, jid })
        } catch (err) {
            logger.error({ err, command: name, jid }, "Erreur pendant l'execution d'une commande")
            await sock
                .sendMessage(jid, { text: `Une erreur est survenue pendant l'execution de .${name}.` }, { quoted: msg })
                .catch((sendErr) => logger.error({ sendErr }, "Impossible d'envoyer le message d'erreur"))
        }
        return
    }

    // ----- 2. Réponses de quiz -----
    try {
        const handled = await handleQuizAnswer({ sock, msg, jid, logger })
        if (handled) return
    } catch (err) {
        logger?.error({ err }, 'Erreur non capturee dans handleQuizAnswer')
    }

    // ----- 3. Mode IA libre -----
    try {
        const handled = await handleAiMode({ sock, msg, jid, logger })
        if (handled) return
    } catch (err) {
        logger?.error({ err }, 'Erreur non capturee dans handleAiMode')
    }

    // ----- 4. Défi (si compté après le reste) -----
    // Si tu as un module lib/defi.js qui compte les points ici, il n'est
    // PAS atteint pendant l'hibernation car index.js a déjà skip le message.
    // Mais si tu veux être 100% sûr, ajoute dans lib/defi.js :
    //   import { isHibernated } from './hibernation.js'
    //   export async function trackMessage(...) {
    //       if (await isHibernated()) return
    //       ...
    //   }
}
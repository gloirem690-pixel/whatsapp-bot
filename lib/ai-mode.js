// lib/ai-mode.js
// Gestion du mode IA "conversation libre" par chat (user ou groupe).
// Stocke l'état dans MongoDB (persistance) + cache d'IDs des messages du bot
// pour éviter les boucles infinies.

let modeCol = null
const recentBotMessages = new Set()
const MAX_CACHE = 500

export async function initAiMode(mongoClient, dbName = 'bot') {
    modeCol = mongoClient.db(dbName).collection('ai_mode')
    await modeCol.createIndex({ active: 1 })
}

export async function isAiModeActive(jid) {
    if (!modeCol) return false
    try {
        const doc = await modeCol.findOne({ _id: jid })
        return doc?.active === true
    } catch {
        return false
    }
}

export async function setAiMode(jid, active) {
    if (!modeCol) throw new Error('AI mode non initialisé')
    await modeCol.updateOne(
        { _id: jid },
        { $set: { active, updatedAt: new Date() } },
        { upsert: true }
    )
}

export async function getAiModeStatus(jid) {
    if (!modeCol) return { active: false }
    const doc = await modeCol.findOne({ _id: jid })
    return doc || { active: false }
}

/**
 * Marque un ID de message envoyé par le bot.
 * Utilisé pour éviter que l'IA réponde à ses propres réponses.
 */
export function markBotMessage(id) {
    if (!id) return
    recentBotMessages.add(id)
    if (recentBotMessages.size > MAX_CACHE) {
        const first = recentBotMessages.values().next().value
        recentBotMessages.delete(first)
    }
}

export function isBotMessage(id) {
    if (!id) return false
    return recentBotMessages.has(id)
}
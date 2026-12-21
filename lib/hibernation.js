// lib/hibernation.js
// Gestion de l'hibernation globale du bot.
// Quand active : le bot ignore silencieusement tous les messages SAUF ceux
// de l'owner (msg.key.fromMe === true) et la commande .hibernate status.

let stateCol = null

// Cache mémoire pour éviter un hit MongoDB à chaque message
let cache = { active: false, triggeredBy: null, triggeredAt: null, reason: null }
let cacheAt = 0
const CACHE_TTL_MS = 5_000

export async function initHibernation(mongoClient, dbName = 'bot') {
    stateCol = mongoClient.db(dbName).collection('bot_state')
    await stateCol.createIndex({ _id: 1 })
}

async function refreshCache() {
    if (!stateCol) return
    const doc = await stateCol.findOne({ _id: 'hibernation' })
    cache = {
        active: doc?.active === true,
        triggeredBy: doc?.triggeredBy || null,
        triggeredAt: doc?.triggeredAt || null,
        reason: doc?.reason || null
    }
    cacheAt = Date.now()
}

export async function getHibernation() {
    if (!stateCol) return cache
    if (Date.now() - cacheAt > CACHE_TTL_MS) {
        await refreshCache()
    }
    return cache
}

export async function isHibernated() {
    if (!stateCol) return false
    if (Date.now() - cacheAt > CACHE_TTL_MS) {
        await refreshCache()
    }
    return cache.active === true
}

export async function setHibernation(active, byJid = null, reason = null) {
    if (!stateCol) throw new Error('Hibernation non initialisee')
    const now = new Date()
    await stateCol.updateOne(
        { _id: 'hibernation' },
        {
            $set: {
                active,
                triggeredBy: active ? byJid : null,
                triggeredAt: now,
                reason: active ? reason : null,
                updatedAt: now
            }
        },
        { upsert: true }
    )
    // Invalider le cache immédiatement
    cache = {
        active,
        triggeredBy: active ? byJid : null,
        triggeredAt: now,
        reason: active ? reason : null
    }
    cacheAt = Date.now()
}

/**
 * Vérifie si un message peut bypasser l'hibernation.
 * - msg.key.fromMe === true → le propriétaire (numéro du bot lui-même)
 * - Sinon, l'expéditeur qui a déclenché l'hibernation (fallback)
 */
export async function canBypassHibernation(msg) {
    if (msg.key.fromMe === true) return true

    if (Date.now() - cacheAt > CACHE_TTL_MS) {
        await refreshCache()
    }
    if (!cache.active) return true

    const userId = msg.key.participant || msg.key.remoteJid
    if (cache.triggeredBy && userId === cache.triggeredBy) return true

    return false
}
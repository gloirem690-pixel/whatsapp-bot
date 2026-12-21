// lib/memory.js
// Gestion de la mémoire conversationnelle dans MongoDB
import { MongoClient } from 'mongodb'

let collection = null

/**
 * Initialise la collection chat_history (appelé une fois au démarrage).
 * @param {MongoClient} mongoClient
 */
export async function initMemory(mongoClient, dbName = 'bot') {
    collection = mongoClient.db(dbName).collection('chat_history')
    await collection.createIndex({ updatedAt: -1 })
}

/**
 * Clé de contexte :
 *   - groupe : `group:<groupId>`
 *   - privé  : `user:<userId>`
 */
export function buildContextKey(jid, isGroup) {
    return isGroup ? `group:${jid}` : `user:${jid}`
}

/**
 * Récupère l'historique du contexte (tableau de messages { role, content }).
 * Limité aux `limit` derniers messages.
 */
export async function getHistory(contextKey, limit = 20) {
    if (!collection) throw new Error('Mémoire non initialisée')

    const doc = await collection.findOne({ _id: contextKey })
    if (!doc?.messages) return []

    return doc.messages.slice(-limit)
}

/**
 * Ajoute un message à l'historique.
 * @param {string} contextKey
 * @param {'user'|'assistant'} role
 * @param {string} content
 * @param {string} [senderName] - nom de l'expéditeur (utile en groupe)
 */
export async function addMessage(contextKey, role, content, senderName = null) {
    if (!collection) throw new Error('Mémoire non initialisée')

    const message = { role, content, timestamp: new Date() }
    if (senderName) message.senderName = senderName

    await collection.updateOne(
        { _id: contextKey },
        {
            $push: { messages: { $each: [message], $slice: -50 } }, // garde les 50 derniers
            $set: { updatedAt: new Date() }
        },
        { upsert: true }
    )
}

/**
 * Efface l'historique d'un contexte.
 */
export async function resetHistory(contextKey) {
    if (!collection) throw new Error('Mémoire non initialisée')
    await collection.deleteOne({ _id: contextKey })
}

/**
 * Récupère l'historique formaté pour l'API Groq (sans les metadata).
 * En groupe, préfixe le message user avec le nom de l'expéditeur.
 */
export async function getGroqMessages(contextKey, limit = 20) {
    const history = await getHistory(contextKey, limit)

    return history.map(m => {
        if (m.role === 'user' && m.senderName) {
            return { role: 'user', content: `${m.senderName}: ${m.content}` }
        }
        return { role: m.role, content: m.content }
    })
}
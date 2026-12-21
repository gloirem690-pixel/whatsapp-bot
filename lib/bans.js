// lib/bans.js
// Stockage MongoDB des bans par groupe
let collection = null

export async function initBans(mongoClient, dbName = 'bot') {
    collection = mongoClient.db(dbName).collection('group_bans')
    await collection.createIndex({ groupJid: 1, userJid: 1 }, { unique: true })
}

export async function banUser(groupJid, userJid, reason = null, byJid = null) {
    if (!collection) throw new Error('Bans non initialisés')
    await collection.updateOne(
        { groupJid, userJid },
        { $set: { groupJid, userJid, reason, byJid, bannedAt: new Date() } },
        { upsert: true }
    )
}

export async function unbanUser(groupJid, userJid) {
    if (!collection) throw new Error('Bans non initialisés')
    const res = await collection.deleteOne({ groupJid, userJid })
    return res.deletedCount > 0
}

export async function isBanned(groupJid, userJid) {
    if (!collection) return false
    const doc = await collection.findOne({ groupJid, userJid })
    return !!doc
}

export async function listBans(groupJid) {
    if (!collection) throw new Error('Bans non initialisés')
    return await collection.find({ groupJid }).toArray()
}

/** Restaure un lot de bans (utilisé par .restore). Remplace l'existant pour ce groupe. */
export async function restoreBans(groupJid, docs) {
    if (!collection) throw new Error('Bans non initialisés')
    await collection.deleteMany({ groupJid })
    if (docs?.length) {
        const toInsert = docs.map(({ _id, ...rest }) => ({ ...rest, groupJid }))
        await collection.insertMany(toInsert)
    }
}
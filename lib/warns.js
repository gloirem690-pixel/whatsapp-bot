// lib/warns.js
// Stockage MongoDB des avertissements ("warns") par groupe.
// Collection "group_warns", un document par couple (groupJid, userJid).

let collection = null

export async function initWarns(mongoClient, dbName = 'bot') {
	collection = mongoClient.db(dbName).collection('group_warns')
	await collection.createIndex({ groupJid: 1, userJid: 1 }, { unique: true })
}

/** Ajoute un avertissement et retourne le nouveau total. */
export async function addWarn(groupJid, userJid, reason, byJid) {
	if (!collection) throw new Error('Avertissements non initialisés')
	const res = await collection.findOneAndUpdate(
		{ groupJid, userJid },
		{
			$inc: { count: 1 },
			$push: { reasons: { $each: [{ reason, byJid, at: new Date() }], $slice: -20 } },
			$set: { updatedAt: new Date() }
		},
		{ upsert: true, returnDocument: 'after' }
	)
	return res?.count ?? res?.value?.count ?? 1
}

export async function getWarnCount(groupJid, userJid) {
	if (!collection) return 0
	const doc = await collection.findOne({ groupJid, userJid })
	return doc?.count || 0
}

export async function resetWarns(groupJid, userJid) {
	if (!collection) throw new Error('Avertissements non initialisés')
	const res = await collection.deleteOne({ groupJid, userJid })
	return res.deletedCount > 0
}

/** Liste tous les avertissements d'un groupe (utilisé par .backup). */
export async function listWarns(groupJid) {
	if (!collection) throw new Error('Avertissements non initialisés')
	return await collection.find({ groupJid }).toArray()
}

/** Restaure un lot d'avertissements (utilisé par .restore). Remplace l'existant pour ce groupe. */
export async function restoreWarns(groupJid, docs) {
	if (!collection) throw new Error('Avertissements non initialisés')
	await collection.deleteMany({ groupJid })
	if (docs?.length) {
		const toInsert = docs.map(({ _id, ...rest }) => ({ ...rest, groupJid }))
		await collection.insertMany(toInsert)
	}
}

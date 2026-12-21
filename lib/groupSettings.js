// lib/groupSettings.js
// Réglages par groupe : messages de bienvenue / au revoir personnalisés.
// Collection "group_settings", un document par groupe (_id = groupJid).

let collection = null

export async function initGroupSettings(mongoClient, dbName = 'bot') {
	collection = mongoClient.db(dbName).collection('group_settings')
}

export async function getGroupSettings(groupJid) {
	if (!collection) return null
	return await collection.findOne({ _id: groupJid })
}

export async function setWelcome(groupJid, enabled, text = null) {
	if (!collection) throw new Error('Réglages de groupe non initialisés')
	const set = { groupJid, welcomeEnabled: enabled, updatedAt: new Date() }
	if (text !== null) set.welcomeText = text
	await collection.updateOne({ _id: groupJid }, { $set: set }, { upsert: true })
}

export async function setGoodbye(groupJid, enabled, text = null) {
	if (!collection) throw new Error('Réglages de groupe non initialisés')
	const set = { groupJid, goodbyeEnabled: enabled, updatedAt: new Date() }
	if (text !== null) set.goodbyeText = text
	await collection.updateOne({ _id: groupJid }, { $set: set }, { upsert: true })
}

/**
 * Remplace les variables {user} et {group} dans un modèle de message.
 */
export function renderTemplate(template, { userJid, groupName }) {
	const phone = (userJid || '').split('@')[0]
	return (template || '')
		.replaceAll('{user}', `@${phone}`)
		.replaceAll('{group}', groupName || 'ce groupe')
}

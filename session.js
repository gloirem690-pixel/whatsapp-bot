// session.js
// Adaptateur MongoDB pour l'etat d'authentification Baileys.
//
// @qadeer-xtech/stablebail (fork sûr de Baileys, basé sur la base officielle
// 7.2.3) ne fournit pas de "useMongoAuthState" officiel : il expose
// seulement useMultiFileAuthState (fichiers locaux, deprecie pour la prod),
// useSqliteAuthState (SQLite local). Comme Render efface le disque a chaque
// redeploiement/veille, aucune des deux ne convient ici : on doit persister
// l'etat ailleurs. Cet adaptateur suit exactement le meme contrat
// (AuthenticationState : { creds, keys }) que l'implementation officielle,
// mais stocke chaque document dans MongoDB au lieu d'un fichier.
//
// Un seul document par cle logique ("creds", "session-<id>", "pre-key-<id>",
// etc.), identifie par { session, key }. Plusieurs sessions (valeurs de
// SESSION_NAME) peuvent cohabiter dans la meme collection "auth" sans
// collision, car l'_id Mongo est prefixe par le nom de session.

import { BufferJSON, initAuthCreds, makeCacheableSignalKeyStore, proto } from '@qadeer-xtech/stablebail'

const buildDocId = (session, key) => `${session}:${key}`

/**
 * @param {import('mongodb').Collection} collection Collection Mongo "auth"
 * @param {string} session Nom de la session (process.env.SESSION_NAME)
 * @param {import('pino').Logger} [logger]
 */
export async function useMongoAuthState(collection, session, logger) {
	const writeData = async (key, data) => {
		// BufferJSON.replacer convertit les Buffer/Uint8Array en une forme
		// serialisable en JSON ; on repasse par JSON.parse/stringify pour
		// obtenir un objet brut que le driver Mongo peut stocker tel quel.
		const value = JSON.parse(JSON.stringify(data, BufferJSON.replacer))
		await collection.updateOne(
			{ _id: buildDocId(session, key) },
			{ $set: { session, key, value, updatedAt: new Date() } },
			{ upsert: true }
		)
	}

	const readData = async (key) => {
		const doc = await collection.findOne({ _id: buildDocId(session, key) })
		if (!doc) return null
		// BufferJSON.reviver fait l'operation inverse : il reconstruit les
		// Buffer a partir de la forme serialisee stockee en base.
		return JSON.parse(JSON.stringify(doc.value), BufferJSON.reviver)
	}

	const removeData = async (key) => {
		await collection.deleteOne({ _id: buildDocId(session, key) })
	}

	const creds = (await readData('creds')) || initAuthCreds()

	/** @type {import('@qadeer-xtech/stablebail').SignalKeyStore} */
	const rawKeyStore = {
		get: async (type, ids) => {
			const data = {}
			await Promise.all(
				ids.map(async (id) => {
					let value = await readData(`${type}-${id}`)
					if (type === 'app-state-sync-key' && value) {
						// fromObject reconstruit une vraie instance protobuf a partir
						// de l'objet brut lu en base ; Baileys en a besoin pour
						// manipuler correctement les cles de synchronisation d'etat.
						value = proto.Message.AppStateSyncKeyData.fromObject(value)
					}
					if (value !== null && value !== undefined) {
						data[id] = value
					}
				})
			)
			return data
		},
		set: async (data) => {
			const tasks = []
			for (const type of Object.keys(data)) {
				for (const id of Object.keys(data[type])) {
					const value = data[type][id]
					const key = `${type}-${id}`
					tasks.push(value ? writeData(key, value) : removeData(key))
				}
			}
			await Promise.all(tasks)
		}
	}

	return {
		state: {
			creds,
			// makeCacheableSignalKeyStore ajoute un cache en memoire devant
			// Mongo : evite un aller-retour reseau pour chaque operation de
			// chiffrement Signal, ce qui compte beaucoup sur le plan gratuit
			// de Render / MongoDB Atlas.
			keys: makeCacheableSignalKeyStore(rawKeyStore, logger)
		},
		saveCreds: () => writeData('creds', creds)
	}
}

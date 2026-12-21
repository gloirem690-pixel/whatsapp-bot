// lib/recent.js
// Buffer en mémoire (non persistant) des clés des derniers messages reçus
// par groupe, utilisé par .purge pour supprimer les N derniers messages.
//
// Limitation assumée : uniquement les messages reçus depuis le dernier
// démarrage du bot (le buffer est vidé à chaque redémarrage/redeploiement).
// C'est un compromis raisonnable pour un bot sur plan gratuit : stocker
// chaque message en base pour permettre une purge "historique" serait
// coûteux et inutile pour l'usage réel de la commande (purger le spam
// récent).

const MAX_PER_GROUP = 200
const buffers = new Map() // groupJid -> array de clés de message (plus récent en dernier)

export function rememberMessage(groupJid, key) {
	if (!groupJid?.endsWith('@g.us')) return
	let list = buffers.get(groupJid)
	if (!list) {
		list = []
		buffers.set(groupJid, list)
	}
	list.push(key)
	if (list.length > MAX_PER_GROUP) list.shift()
}

/** Retourne et retire les N dernières clés mémorisées pour un groupe. */
export function takeRecent(groupJid, count) {
	const list = buffers.get(groupJid)
	if (!list || !list.length) return []
	const taken = list.splice(Math.max(0, list.length - count), count)
	return taken
}

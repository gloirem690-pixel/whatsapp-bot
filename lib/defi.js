// lib/defi.js
// Moteur du système ".defi" : progression à 100 paliers, isolée par groupe,
// basée sur le nombre de caractères tapés (5 caractères = 1 point).
//
// Stockage MongoDB : collection "defi_progress", un document par couple
// (groupJid, userJid), identifié par _id = `${groupJid}:${userJid}`.
//
// Choix techniques (voir réponse pour le détail) :
//  - Seuil cumulé du palier n = round(15 * n^1.7) points. Courbe croissante
//    (de plus en plus difficile), calculée une seule fois au chargement du
//    module (PALIER_THRESHOLDS), jamais recalculée par message.
//  - Le score/niveau sont mis à jour de façon incrémentale : on ajoute les
//    caractères du nouveau message au total, puis on vérifie uniquement si
//    le prochain palier est franchi (boucle courte, pas de recalcul complet
//    des 100 paliers à chaque message).
//  - Anti-spam : un seul message compté par utilisateur toutes les
//    DEFI_COOLDOWN_MS (10s par défaut, configurable par variable d'env).
//  - Le classement est isolé par groupe (pas de classement global inter-
//    groupes), conformément à la consigne d'isolation.

const MAX_PALIER = 100
const THRESHOLD_BASE = 15
const THRESHOLD_EXPONENT = 1.7
const DEFAULT_COOLDOWN_MS = Number(process.env.DEFI_COOLDOWN_MS || 10000)
const HISTORY_LIMIT = 20

// Seuils cumulés (en points) requis pour avoir complété le palier n (1..100).
// Calculés une seule fois, au chargement du module.
const PALIER_THRESHOLDS = [0] // index 0 = palier 0 (non commencé)
for (let n = 1; n <= MAX_PALIER; n++) {
	PALIER_THRESHOLDS.push(Math.round(THRESHOLD_BASE * Math.pow(n, THRESHOLD_EXPONENT)))
}

const TITLES = [
	{ min: 0, max: 9, title: '🔰 Novice' },
	{ min: 10, max: 19, title: '🥉 Bronze' },
	{ min: 20, max: 39, title: '🥈 Argent' },
	{ min: 40, max: 59, title: '🥇 Or' },
	{ min: 60, max: 79, title: '💎 Platine' },
	{ min: 80, max: 99, title: '👑 Légende' },
	{ min: 100, max: 100, title: '🌟 Mythique' }
]

let collection = null

/**
 * Initialise la collection "defi_progress" (appelé une fois au démarrage).
 * @param {import('mongodb').MongoClient} mongoClient
 * @param {string} dbName
 */
export async function initDefi(mongoClient, dbName = 'bot') {
	collection = mongoClient.db(dbName).collection('defi_progress')
	await collection.createIndex({ groupJid: 1, userJid: 1 }, { unique: true })
	await collection.createIndex({ groupJid: 1, score: -1 }) // classement rapide
}

function buildId(groupJid, userJid) {
	return `${groupJid}:${userJid}`
}

/** Titre/grade correspondant à un niveau donné. */
export function titleForLevel(level) {
	const entry = TITLES.find(t => level >= t.min && level <= t.max)
	return entry ? entry.title : TITLES[0].title
}

/** Seuil cumulé (en points) du palier n. 0 si n <= 0, dernier seuil si n > 100. */
export function thresholdFor(level) {
	if (level <= 0) return 0
	if (level >= MAX_PALIER) return PALIER_THRESHOLDS[MAX_PALIER]
	return PALIER_THRESHOLDS[level]
}

/**
 * Calcule le niveau atteint pour un score donné, en repartant d'un niveau
 * connu (recherche incrémentale vers l'avant uniquement : pas de scan complet).
 */
function advanceLevel(currentLevel, score) {
	let level = currentLevel
	while (level < MAX_PALIER && score >= PALIER_THRESHOLDS[level + 1]) {
		level++
	}
	return level
}

/**
 * Construit les infos d'affichage (progression, pourcentage, barre) pour un
 * document de progression donné.
 */
export function buildProgressInfo(doc) {
	const score = doc?.score || 0
	const level = doc?.level || 0

	if (level >= MAX_PALIER) {
		return {
			level,
			title: titleForLevel(level),
			score,
			nextThreshold: null,
			remaining: 0,
			percent: 100,
			bar: '[██████████] 100%'
		}
	}

	const base = thresholdFor(level)
	const next = thresholdFor(level + 1)
	const span = Math.max(1, next - base)
	const percent = Math.min(100, Math.max(0, Math.round(((score - base) / span) * 100)))
	const filled = Math.round(percent / 10)
	const bar = `[${'█'.repeat(filled)}${'░'.repeat(10 - filled)}] ${percent}%`

	return {
		level,
		title: titleForLevel(level),
		score,
		nextThreshold: next,
		remaining: Math.max(0, next - score),
		percent,
		bar
	}
}

/**
 * Compte les caractères d'un message "normal" (ni commande, ni vide) pour
 * l'utilisateur dans le groupe, et fait progresser son score/niveau de
 * façon incrémentale. Retourne les paliers franchis (normalement 0 ou 1,
 * mais peut en théorie en sauter plusieurs sur un message très long).
 *
 * @param {object} args
 * @param {string} args.groupJid
 * @param {string} args.userJid
 * @param {string} args.text - texte brut du message (déjà vérifié "non-commande")
 * @returns {Promise<null | { before: number, after: number, leveledUp: boolean, newLevels: number[], info: object }>}
 */
export async function recordActivity({ groupJid, userJid, text }) {
	if (!collection) return null
	if (!groupJid?.endsWith('@g.us')) return null // isolé par groupe, uniquement en groupe
	if (!userJid || !text) return null

	const trimmed = text.trim()
	if (!trimmed) return null

	const _id = buildId(groupJid, userJid)
	const existing = await collection.findOne({ _id })

	// Anti-spam : un seul message compté par cooldown
	const now = Date.now()
	const lastCountedAt = existing?.lastCountedAt ? new Date(existing.lastCountedAt).getTime() : 0
	if (now - lastCountedAt < DEFAULT_COOLDOWN_MS) return null

	const prevCharCount = existing?.charCount || 0
	const prevLevel = existing?.level || 0
	const charCount = prevCharCount + trimmed.length
	const score = Math.floor(charCount / 5)
	const newLevel = advanceLevel(prevLevel, score)

	const update = {
		$set: {
			groupJid,
			userJid,
			charCount,
			score,
			level: newLevel,
			lastCountedAt: new Date(now),
			updatedAt: new Date(now)
		}
	}

	const newLevels = []
	if (newLevel > prevLevel) {
		for (let l = prevLevel + 1; l <= newLevel; l++) newLevels.push(l)
		update.$push = {
			history: {
				$each: newLevels.map(level => ({ level, reachedAt: new Date(now) })),
				$slice: -HISTORY_LIMIT
			}
		}
	}

	await collection.updateOne({ _id }, update, { upsert: true })

	const info = buildProgressInfo({ score, level: newLevel })
	return { before: prevLevel, after: newLevel, leveledUp: newLevel > prevLevel, newLevels, info }
}

/** Rang (1 = premier) d'un utilisateur dans le classement de son groupe. */
export async function getRank(groupJid, userJid) {
	if (!collection) return null
	const doc = await collection.findOne({ groupJid, userJid })
	if (!doc) return null
	const betterCount = await collection.countDocuments({ groupJid, score: { $gt: doc.score } })
	return betterCount + 1
}

/** Statistiques complètes d'un utilisateur dans un groupe. */
export async function getStats(groupJid, userJid) {
	if (!collection) return null
	const doc = await collection.findOne({ groupJid, userJid })
	if (!doc) return null
	const rank = await getRank(groupJid, userJid)
	return { ...buildProgressInfo(doc), rank, charCount: doc.charCount, history: doc.history || [] }
}

/** Top N du classement d'un groupe. */
export async function getLeaderboard(groupJid, limit = 10) {
	if (!collection) return []
	return await collection
		.find({ groupJid })
		.sort({ score: -1 })
		.limit(limit)
		.toArray()
}

/** Réinitialise toute la progression d'un groupe (admin/owner uniquement, cf. commande). */
export async function resetGroup(groupJid) {
	if (!collection) throw new Error('Défi non initialisé')
	const res = await collection.deleteMany({ groupJid })
	return res.deletedCount
}

export const DEFI_CONSTANTS = { MAX_PALIER, DEFAULT_COOLDOWN_MS }

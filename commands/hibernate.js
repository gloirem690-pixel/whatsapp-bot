// commands/hibernate.js
import { getHibernation, setHibernation } from '../lib/hibernation.js'

export default {
    name: 'hibernate',
    description: 'Met le bot en hibernation totale. .hibernate on | off | status',
    async execute({ sock, msg, jid, args }) {
        const sub = (args[0] || 'status').toLowerCase()
        const isOwner = msg.key.fromMe === true
        const userId = msg.key.participant || msg.key.remoteJid

        // --- STATUS ---
        if (sub === 'status') {
            const h = await getHibernation()
            if (h.active) {
                const by = h.triggeredBy ? `@${h.triggeredBy.split('@')[0]}` : 'inconnu'
                const since = h.triggeredAt
                    ? new Date(h.triggeredAt).toLocaleString('fr-FR', { timeZone: 'Africa/Kinshasa' })
                    : '—'
                await sock.sendMessage(jid, {
                    text: [
                        '🧊 *Bot en hibernation TOTALE*',
                        '',
                        `Déclenché par : ${by}`,
                        `Depuis : ${since}`,
                        `Raison : ${h.reason || '—'}`,
                        '',
                        '⚠️ Aucune commande, aucun message, aucune fonction automatique.',
                        '',
                        'Pour réactiver : `.hibernate off` (owner uniquement)'
                    ].join('\n'),
                    mentions: h.triggeredBy ? [h.triggeredBy] : []
                }, { quoted: msg })
            } else {
                await sock.sendMessage(jid, { text: '✅ *Bot actif* (pas en hibernation)' }, { quoted: msg })
            }
            return
        }

        // --- ON ---
        if (sub === 'on') {
            if (!isOwner) {
                await sock.sendMessage(jid, {
                    text: '❌ Seul le propriétaire (numéro du bot) peut mettre le bot en hibernation.'
                }, { quoted: msg })
                return
            }

            const h = await getHibernation()
            if (h.active) {
                await sock.sendMessage(jid, { text: 'ℹ️ Le bot est déjà en hibernation.' }, { quoted: msg })
                return
            }

            const reason = args.slice(1).join(' ').trim() || null
            await setHibernation(true, userId, reason)

            await sock.sendMessage(jid, {
                text: [
                    '🧊 *Bot mis en hibernation TOTALE*',
                    '',
                    `Déclenché par : @${userId.split('@')[0]}`,
                    reason ? `Raison : _${reason}_` : '',
                    '',
                    '⚠️ Le bot est maintenant complètement silencieux :',
                    '  • Aucune commande',
                    '  • Aucun message',
                    '  • Aucune fonction automatique (welcome, quiz, IA, défi, bans...)',
                    '',
                    'Pour réactiver : `.hibernate off` (owner uniquement)'
                ].filter(Boolean).join('\n'),
                mentions: [userId]
            }, { quoted: msg })
            return
        }

        // --- OFF ---
        if (sub === 'off') {
            if (!isOwner) {
                await sock.sendMessage(jid, {
                    text: '❌ Seul le propriétaire (numéro du bot) peut réactiver le bot.'
                }, { quoted: msg })
                return
            }

            const h = await getHibernation()
            if (!h.active) {
                await sock.sendMessage(jid, { text: 'ℹ️ Le bot n\'est pas en hibernation.' }, { quoted: msg })
                return
            }

            await setHibernation(false, null, null)

            await sock.sendMessage(jid, {
                text: [
                    '✅ *Bot réactivé*',
                    '',
                    'Toutes les commandes, le mode IA, les quiz et les fonctions automatiques sont de nouveau fonctionnels.'
                ].join('\n')
            }, { quoted: msg })
            return
        }

        // --- HELP ---
        if (sub === 'help' || sub === '-h' || sub === '--help') {
            await sock.sendMessage(jid, {
                text: [
                    '🧊 *Aide .hibernate*',
                    '',
                    '• `.hibernate on [raison]` — hibernation totale (owner)',
                    '• `.hibernate off` — réactive le bot (owner)',
                    '• `.hibernate status` — affiche l\'état actuel',
                    '',
                    'En hibernation : aucun message, aucune commande, aucune fonction auto.'
                ].join('\n')
            }, { quoted: msg })
            return
        }

        await sock.sendMessage(jid, {
            text: '❌ Sous-commande inconnue. Tape `.hibernate help` pour l\'aide.'
        }, { quoted: msg })
    }
}
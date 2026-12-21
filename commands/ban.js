import { isGroup, getTarget, resolveToLid, canUseGroupCommand } from './_group-helper.js'
import { banUser } from '../lib/bans.js'

export default {
    name: 'ban',
    description: 'Bannit un membre (expulsé + ré-expulsé s\'il revient)',
    async execute({ sock, msg, jid, args }) {
        if (!isGroup(jid)) return sock.sendMessage(jid, { text: '❌ Commande uniquement en groupe' }, { quoted: msg })
        if (!(await canUseGroupCommand(sock, jid, msg))) return sock.sendMessage(jid, { text: '❌ Admin requis.' }, { quoted: msg })

        const rawTarget = getTarget(msg, args)
        if (!rawTarget) return sock.sendMessage(jid, { text: 'Usage : réponds à un message ou mentionne @user avec .ban <raison>' }, { quoted: msg })

        const reason = args.slice(1).join(' ') || null
        const target = await resolveToLid(sock, rawTarget)
        const byJid = msg.key.participant || msg.key.remoteJid

        try {
            await banUser(jid, target, reason, byJid)

            // Expulsion immédiate
            try {
                await sock.groupParticipantsUpdate(jid, [target], 'remove')
            } catch (err) {
                console.log('DEBUG ban: expulsion immédiate échouée:', err.message)
            }

            await sock.sendMessage(jid, {
                text: `🚫 @${rawTarget.split('@')[0]} banni${reason ? ` pour : _${reason}_` : ''}`,
                mentions: [rawTarget]
            }, { quoted: msg })
        } catch (err) {
            await sock.sendMessage(jid, { text: `❌ Échec : ${err.message}` }, { quoted: msg })
        }
    }
}
import { isGroup, getTarget, resolveToLid, canUseGroupCommand } from './_group-helper.js'
import { unbanUser } from '../lib/bans.js'

export default {
    name: 'unban',
    description: 'Retire un membre de la liste des bannis',
    async execute({ sock, msg, jid, args }) {
        if (!isGroup(jid)) return sock.sendMessage(jid, { text: '❌ Commande uniquement en groupe' }, { quoted: msg })
        if (!(await canUseGroupCommand(sock, jid, msg))) return sock.sendMessage(jid, { text: '❌ Admin requis.' }, { quoted: msg })

        const rawTarget = getTarget(msg, args)
        if (!rawTarget) return sock.sendMessage(jid, { text: 'Usage : réponds à un message, mentionne @user, ou donne un numéro avec .unban' }, { quoted: msg })

        const target = await resolveToLid(sock, rawTarget)

        try {
            const removed = await unbanUser(jid, target)
            if (removed) {
                await sock.sendMessage(jid, {
                    text: `✅ @${rawTarget.split('@')[0]} n'est plus banni.`,
                    mentions: [rawTarget]
                }, { quoted: msg })
            } else {
                await sock.sendMessage(jid, { text: `ℹ️ @${rawTarget.split('@')[0]} n'est pas dans la liste des bannis.`, mentions: [rawTarget] }, { quoted: msg })
            }
        } catch (err) {
            await sock.sendMessage(jid, { text: `❌ Échec : ${err.message}` }, { quoted: msg })
        }
    }
}
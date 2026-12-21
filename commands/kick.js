import { isGroup, getTarget, botIsAdmin } from './_group-helper.js'

export default {
    name: 'kick',
    description: 'Expulse un membre du groupe (admin requis)',
    async execute({ sock, msg, jid, args }) {
        if (!isGroup(jid)) {
            await sock.sendMessage(jid, { text: '❌ Commande uniquement en groupe' }, { quoted: msg })
            return
        }

        if (!(await botIsAdmin(sock, jid))) {
            await sock.sendMessage(jid, { text: '❌ Le bot doit être admin' }, { quoted: msg })
            return
        }

        const target = getTarget(msg, args)
        if (!target) {
            await sock.sendMessage(jid, {
                text: 'Usage : réponds à un message ou mentionne @user avec .kick'
            }, { quoted: msg })
            return
        }

        try {
            await sock.groupParticipantsUpdate(jid, [target], 'remove')
            await sock.sendMessage(jid, { text: `✅ ${target.split('@')[0]} expulsé` }, { quoted: msg })
        } catch (err) {
            await sock.sendMessage(jid, {
                text: `❌ Échec de l'expulsion : ${err.message}`
            }, { quoted: msg })
        }
    }
}
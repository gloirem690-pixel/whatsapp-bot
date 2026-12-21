import { isGroup, getTarget, botIsAdmin } from './_group-helper.js'

export default {
    name: 'promote',
    description: 'Promeut un membre admin (admin requis)',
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
                text: 'Usage : réponds à un message ou mentionne @user avec .promote'
            }, { quoted: msg })
            return
        }

        try {
            await sock.groupParticipantsUpdate(jid, [target], 'promote')
            await sock.sendMessage(jid, {
                text: `✅ ${target.split('@')[0]} est maintenant admin`
            }, { quoted: msg })
        } catch (err) {
            await sock.sendMessage(jid, {
                text: `❌ Échec de la promotion : ${err.message}`
            }, { quoted: msg })
        }
    }
}
import { isGroup, botIsAdmin } from './_group-helper.js'

export default {
    name: 'link',
    description: 'Affiche le lien d\'invitation du groupe (admin requis)',
    async execute({ sock, msg, jid }) {
        if (!isGroup(jid)) {
            await sock.sendMessage(jid, { text: '❌ Commande uniquement en groupe' }, { quoted: msg })
            return
        }

        if (!(await botIsAdmin(sock, jid))) {
            await sock.sendMessage(jid, { text: '❌ Le bot doit être admin' }, { quoted: msg })
            return
        }

        try {
            const code = await sock.groupInviteCode(jid)
            await sock.sendMessage(jid, {
                text: `🔗 Lien d'invitation :\nhttps://chat.whatsapp.com/${code}`
            }, { quoted: msg })
        } catch (err) {
            await sock.sendMessage(jid, {
                text: `❌ Impossible de récupérer le lien : ${err.message}`
            }, { quoted: msg })
        }
    }
}
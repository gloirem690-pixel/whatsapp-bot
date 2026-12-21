import { isGroup, botIsAdmin } from './_group-helper.js'

export default {
    name: 'revoke',
    description: 'Réinitialise le lien d\'invitation du groupe (admin requis)',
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
            const newCode = await sock.groupRevokeInvite(jid)
            await sock.sendMessage(jid, {
                text: `✅ Lien réinitialisé.\n\nNouveau lien :\nhttps://chat.whatsapp.com/${newCode}`
            }, { quoted: msg })
        } catch (err) {
            await sock.sendMessage(jid, {
                text: `❌ Impossible de réinitialiser le lien : ${err.message}`
            }, { quoted: msg })
        }
    }
}
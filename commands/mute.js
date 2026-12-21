import { isGroup, canUseGroupCommand } from './_group-helper.js'

export default {
    name: 'mute',
    description: 'Active le mode annonce seule (seuls les admins écrivent)',
    async execute({ sock, msg, jid }) {
        if (!isGroup(jid)) return sock.sendMessage(jid, { text: '❌ Commande uniquement en groupe' }, { quoted: msg })
        if (!(await canUseGroupCommand(sock, jid, msg))) return sock.sendMessage(jid, { text: '❌ Admin requis.' }, { quoted: msg })
        try {
            await sock.groupSettingUpdate(jid, 'announcement')
            await sock.sendMessage(jid, { text: '🔇 Groupe en mode annonce seule. Seuls les admins peuvent écrire.' }, { quoted: msg })
        } catch (err) {
            await sock.sendMessage(jid, { text: `❌ Échec : ${err.message}` }, { quoted: msg })
        }
    }
}
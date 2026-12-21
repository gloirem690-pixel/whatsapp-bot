import { isGroup, canUseGroupCommand } from './_group-helper.js'

export default {
    name: 'unlock',
    description: 'Déverrouille les paramètres du groupe',
    async execute({ sock, msg, jid }) {
        if (!isGroup(jid)) return sock.sendMessage(jid, { text: '❌ Commande uniquement en groupe' }, { quoted: msg })
        if (!(await canUseGroupCommand(sock, jid, msg))) return sock.sendMessage(jid, { text: '❌ Admin requis.' }, { quoted: msg })
        try {
            await sock.groupSettingUpdate(jid, 'unlocked')
            await sock.sendMessage(jid, { text: '🔓 Paramètres du groupe déverrouillés. Tous les membres peuvent modifier.' }, { quoted: msg })
        } catch (err) {
            await sock.sendMessage(jid, { text: `❌ Échec : ${err.message}` }, { quoted: msg })
        }
    }
}
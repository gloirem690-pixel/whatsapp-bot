// commands/userinfo.js
import { getTarget } from './_group-helper.js'

export default {
    name: 'userinfo',
    description: 'Infos sur un utilisateur (réponds à un message ou mentionne @user)',
    async execute({ sock, msg, jid, args }) {
        const target = getTarget(msg, args) || msg.key.participant || jid

        if (!target) {
            await sock.sendMessage(jid, {
                text: 'Usage : réponds à un message ou mentionne @user avec .userinfo'
            }, { quoted: msg })
            return
        }

        try {
            const phone = target.split('@')[0].split(':')[0]

            // Photo de profil
            let ppUrl = null
            try {
                ppUrl = await sock.profilePictureUrl(target, 'image')
            } catch {
                ppUrl = null
            }

            // Statut "about" (bio WhatsApp)
            let about = null
            try {
                const status = await sock.fetchStatus(target)
                about = status?.status || null
            } catch {
                about = null
            }

            const lines = [
                `👤 *Informations utilisateur*`,
                '',
                `📞 *Numéro :* +${phone}`,
                `🆔 *JID :* ${target}`,
                `💬 *Bio :* ${about || '(non visible)'}`
            ]

            if (ppUrl) {
                await sock.sendMessage(jid, {
                    image: { url: ppUrl },
                    caption: lines.join('\n')
                }, { quoted: msg })
            } else {
                await sock.sendMessage(jid, { text: lines.join('\n') }, { quoted: msg })
            }
        } catch (err) {
            await sock.sendMessage(jid, {
                text: `❌ Impossible de récupérer les infos : ${err.message}`
            }, { quoted: msg })
        }
    }
}
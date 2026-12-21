// commands/groupinfo.js
export default {
    name: 'groupinfo',
    description: 'Affiche les informations du groupe (avec photo)',
    async execute({ sock, msg, jid }) {
        if (!jid.endsWith('@g.us')) {
            await sock.sendMessage(jid, { text: '❌ Commande uniquement en groupe' }, { quoted: msg })
            return
        }

        try {
            const meta = await sock.groupMetadata(jid)
            const admins = meta.participants.filter(
                p => p.admin === 'admin' || p.admin === 'superadmin'
            )

            const lines = [
                `👥 *${meta.subject || 'Sans nom'}*`,
                '',
                `🆔 *ID :* ${meta.id}`,
                `👤 *Membres :* ${meta.participants.length}`,
                `🛡️ *Admins :* ${admins.length}`,
                `📅 *Créé :* ${meta.creation
                    ? new Date(meta.creation * 1000).toLocaleDateString('fr-FR')
                    : '—'}`,
                `📝 *Description :* ${meta.desc || '(aucune)'}`
            ]

            // Photo de profil du groupe
            let ppUrl = null
            try {
                ppUrl = await sock.profilePictureUrl(jid, 'image')
            } catch {
                ppUrl = null
            }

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
// commands/menu.js
const PREFIX = '.'

// Catégories (ordre d'affichage)
const CATEGORIES = [
    {
        title: '🛡️ Administration de groupe',
        names: [
            'kick', 'add', 'promote', 'demote', 'link', 'revoke', 'tagall', 'groupinfo',
            'lock', 'unlock', 'setdesc', 'setsubject', 'admins', 'listadmins', 'members',
            'ban', 'unban', 'banlist', 'mute', 'unmute', 'purge'
        ]
    },
    { title: '⚠️ Modération & accueil', names: ['warn', 'warns', 'resetwarn', 'welcome', 'goodbye'] },
    { title: '🏆 Défi & activité', names: ['defi', 'groupstats'] },
    { title: 'ℹ️ Informations', names: ['ping', 'status', 'uptime', 'info', 'owner', 'userinfo'] },
    {
        title: '🧰 Utilitaires',
        names: ['weather', 'wiki', 'short', 'qrcode', 'password', 'ipinfo', 'quote', 'calc', 'convert', 'poll', 'remind', 'timer']
    },
    { title: '🤖 Intelligence artificielle', names: ['ai', 'resume', 'translate', 'describe', 'code'] },
    { title: '📥 Médias', names: ['vv', 'sticker', 'toimg', 'gif', 'compress', 'toaudio', 'setpp', 'vidgen', 'imagine', 'tts'] },
    { title: '🎉 Fun & jeux', names: ['dice', 'coinflip', '8ball', 'joke', 'truth', 'dare', 'rps', 'choose'] },
    { title: '💾 Sauvegarde', names: ['backup', 'restore'] },
    { title: '❓ Aide', names: ['menu', 'help'] }
]

export default {
    name: 'menu',
    description: 'Affiche la liste des commandes par catégorie',
    async execute({ sock, msg, jid, commands }) {
        const categorized = new Set()
        const lines = []

        // En-tête
        lines.push('╭━━━「 🤖 *MENU* 」━━━╮')
        lines.push('')

        for (const cat of CATEGORIES) {
            const inCat = cat.names
                .map(n => commands.get(n.toLowerCase()))
                .filter(Boolean)

            if (!inCat.length) continue

            lines.push(`*${cat.title}*`)
            for (const cmd of inCat) {
                categorized.add(cmd.name)
                lines.push(`  ${PREFIX}${cmd.name} — ${cmd.description}`)
            }
            lines.push('')
        }

        // Commandes non classées (fallback automatique)
        const others = [...commands.values()]
            .filter(c => !categorized.has(c.name))
            .sort((a, b) => a.name.localeCompare(b.name))

        if (others.length) {
            lines.push('*📦 Autres*')
            for (const cmd of others) {
                lines.push(`  ${PREFIX}${cmd.name} — ${cmd.description}`)
            }
            lines.push('')
        }

        lines.push(`_${commands.size} commandes disponibles_`)
        lines.push('_💡 Astuce : discute dans un groupe pour progresser dans le .defi !_')
        lines.push('╰━━━━━━━━━━━━━━━━━╯')

        await sock.sendMessage(jid, { text: lines.join('\n') }, { quoted: msg })
    }
}
const CHARS =
    'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()_+-='

export default {
    name: 'password',
    description: 'Génère un mot de passe aléatoire (ex: .password 20)',
    async execute({ sock, msg, jid, args }) {
        const length = Math.min(Math.max(parseInt(args[0]) || 16, 8), 64)

        const bytes = new Uint8Array(length)
        crypto.getRandomValues(bytes) // crypto natif Node 20

        const password = Array.from(bytes)
            .map(b => CHARS[b % CHARS.length])
            .join('')

        await sock.sendMessage(jid, {
            text: `🔐 Mot de passe (${length} caractères) :\n\n\`${password}\``
        }, { quoted: msg })
    }
}
// commands/ai.js
import { askAI } from '../lib/ai.js'
import { buildContextKey, getGroqMessages, addMessage, resetHistory } from '../lib/memory.js'
import { setAiMode, isAiModeActive } from '../lib/ai-mode.js'

export default {
    name: 'ai',
    description: 'Discute avec une IA. .ai <question> | .ai on | .ai off | .ai reset | .ai status',
    async execute({ sock, msg, jid, text }) {
        const isGroup = jid.endsWith('@g.us')
        const contextKey = buildContextKey(jid, isGroup)
        const sub = text.trim().toLowerCase()

        // --- .ai on : active le mode conversation libre ---
        if (sub === 'on') {
            await setAiMode(jid, true)
            await sock.sendMessage(jid, {
                text: [
                    '✅ *Mode IA activé*',
                    '',
                    'Tu peux maintenant discuter librement avec l\'IA sans taper `.ai`.',
                    '',
                    '• Tous les messages sans préfixe iront à l\'IA',
                    '• Les commandes (commençant par `.`) restent fonctionnelles',
                    '• `.ai off` pour désactiver',
                    '• `.ai reset` pour effacer l\'historique'
                ].join('\n')
            }, { quoted: msg })
            return
        }

        // --- .ai off : désactive le mode ---
        if (sub === 'off') {
            await setAiMode(jid, false)
            await sock.sendMessage(jid, {
                text: '✅ *Mode IA désactivé*\n\nUtilise `.ai <question>` pour discuter.'
            }, { quoted: msg })
            return
        }

        // --- .ai status : affiche l'état ---
        if (sub === 'status') {
            const active = await isAiModeActive(jid)
            await sock.sendMessage(jid, {
                text: active
                    ? '🤖 *Mode IA : ACTIVÉ*\n\nDiscute librement. `.ai off` pour désactiver.'
                    : '🤖 *Mode IA : DÉSACTIVÉ*\n\nUtilise `.ai <question>` ou `.ai on` pour activer.'
            }, { quoted: msg })
            return
        }

        // --- .ai reset : efface l'historique ---
        if (sub === 'reset') {
            await resetHistory(contextKey)
            await sock.sendMessage(jid, {
                text: '🧹 Historique effacé pour ce contexte.'
            }, { quoted: msg })
            return
        }

        // --- .ai sans argument : afficher l'aide ---
        if (!text.trim()) {
            await sock.sendMessage(jid, {
                text: [
                    '🤖 *Commandes IA*',
                    '',
                    '• `.ai <question>` — poser une question',
                    '• `.ai on` — mode conversation libre',
                    '• `.ai off` — désactiver le mode libre',
                    '• `.ai reset` — effacer l\'historique',
                    '• `.ai status` — voir l\'état du mode'
                ].join('\n')
            }, { quoted: msg })
            return
        }

        // --- Question IA normale ---
        let senderName = null
        if (isGroup && msg.key.participant) {
            const id = msg.key.participant.split('@')[0]
            senderName = msg.pushName || id
        }

        try {
            const history = await getGroqMessages(contextKey, 20)
            const messages = [...history, { role: 'user', content: text }]
            const reply = await askAI(messages)

            await addMessage(contextKey, 'user', text, senderName)
            await addMessage(contextKey, 'assistant', reply)

            await sock.sendMessage(jid, { text: reply }, { quoted: msg })
        } catch (err) {
            console.error('Erreur .ai:', err)
            await sock.sendMessage(jid, {
                text: `❌ Erreur IA : ${err.message}`
            }, { quoted: msg })
        }
    }
}
// commands/quiz.js
import {
    generateQuiz, createQuiz, getActiveQuiz, endQuiz,
    submitAnswer, getQuizResults, getUserStats, getGroupQuizHistory,
    getQuizSettings, updateQuizSettings, buildResultsText,
    CATEGORIES, DIFFICULTIES, AGE_RANGES
} from '../lib/quiz.js'
import { isGroup, canUseGroupCommand } from './_group-helper.js'

const DURATION_MS = 120_000 // 2 minutes

export default {
    name: 'quiz',
    description: 'Quiz intelligent : .quiz | .quiz help | .quiz stats | .quiz history | .quiz stop',
    async execute({ sock, msg, jid, args, text, logger }) {
        if (!isGroup(jid)) {
            await sock.sendMessage(jid, {
                text: '❌ La commande .quiz fonctionne uniquement dans un groupe.'
            }, { quoted: msg })
            return
        }

        const sub = (args[0] || 'start').toLowerCase()

        // --- AIDE ---
        if (sub === 'help') {
            await sock.sendMessage(jid, {
                text: [
                    '🧠 *Aide .quiz*',
                    '',
                    '• `.quiz` ou `.quiz start` — lance un nouveau quiz',
                    '• `.quiz stop` — arrête le quiz actif (admin)',
                    '• `.quiz stats` — tes statistiques personnelles',
                    '• `.quiz history` — historique des quiz du groupe',
                    '• `.quiz difficulty <facile|moyen|difficile>` — configure la difficulté',
                    '• `.quiz category <catégorie>` — configure la catégorie',
                    '• `.quiz age <enfant|adolescent|jeune-adulte|adulte|senior>` — configure la tranche d\'âge',
                    '',
                    'Réponds simplement *A*, *B*, *C* ou *D* pour participer.'
                ].join('\n')
            }, { quoted: msg })
            return
        }

        // --- STATS ---
        if (sub === 'stats') {
            const stats = await getUserStats(msg.key.participant || jid)
            await sock.sendMessage(jid, {
                text: [
                    '📊 *Tes statistiques de quiz*',
                    '',
                    `🎯 Participations : ${stats.total}`,
                    `✅ Bonnes réponses : ${stats.correct}`,
                    `❌ Mauvaises réponses : ${stats.wrong}`,
                    `📈 Taux de réussite : ${stats.rate} %`
                ].join('\n')
            }, { quoted: msg })
            return
        }

        // --- HISTORIQUE ---
        if (sub === 'history') {
            const history = await getGroupQuizHistory(jid, 10)
            if (!history.length) {
                await sock.sendMessage(jid, { text: '📜 Aucun quiz terminé dans ce groupe.' }, { quoted: msg })
                return
            }
            const lines = ['📜 *Historique des quiz*', '']
            for (const q of history) {
                const date = q.endedAt ? new Date(q.endedAt).toLocaleDateString('fr-FR') : '—'
                lines.push(`• ${date} — ${q.title} (${q.category})`)
            }
            await sock.sendMessage(jid, { text: lines.join('\n') }, { quoted: msg })
            return
        }

        // --- STOP (admin) ---
        if (sub === 'stop') {
            if (!(await canUseGroupCommand(sock, jid, msg))) {
                await sock.sendMessage(jid, { text: '❌ Admin requis.' }, { quoted: msg })
                return
            }
            const active = await getActiveQuiz(jid)
            if (!active) {
                await sock.sendMessage(jid, { text: 'ℹ️ Aucun quiz actif dans ce groupe.' }, { quoted: msg })
                return
            }
            await endQuiz(active._id)
            const results = await getQuizResults(active._id)
            await sock.sendMessage(jid, { text: buildResultsText(results) }, { quoted: msg })
            return
        }

        // --- CONFIGURATION ---
        if (sub === 'difficulty') {
            if (!(await canUseGroupCommand(sock, jid, msg))) {
                await sock.sendMessage(jid, { text: '❌ Admin requis.' }, { quoted: msg })
                return
            }
            const val = args[1]?.toLowerCase()
            const map = { 'facile': 'Facile', 'moyen': 'Moyen', 'difficile': 'Difficile' }
            if (!map[val]) {
                await sock.sendMessage(jid, { text: 'Usage : .quiz difficulty <facile|moyen|difficile>' }, { quoted: msg })
                return
            }
            await updateQuizSettings(jid, { difficulty: map[val] })
            await sock.sendMessage(jid, { text: `✅ Difficulté configurée : *${map[val]}*` }, { quoted: msg })
            return
        }

        if (sub === 'category') {
            if (!(await canUseGroupCommand(sock, jid, msg))) {
                await sock.sendMessage(jid, { text: '❌ Admin requis.' }, { quoted: msg })
                return
            }
            const val = args.slice(1).join(' ').trim()
            if (!val || !CATEGORIES.includes(val)) {
                await sock.sendMessage(jid, {
                    text: `Usage : .quiz category <catégorie>\nCatégories : ${CATEGORIES.join(', ')}`
                }, { quoted: msg })
                return
            }
            await updateQuizSettings(jid, { category: val })
            await sock.sendMessage(jid, { text: `✅ Catégorie configurée : *${val}*` }, { quoted: msg })
            return
        }

        if (sub === 'age') {
            if (!(await canUseGroupCommand(sock, jid, msg))) {
                await sock.sendMessage(jid, { text: '❌ Admin requis.' }, { quoted: msg })
                return
            }
            const val = args[1]?.toLowerCase()
            if (!AGE_RANGES[val]) {
                await sock.sendMessage(jid, {
                    text: `Usage : .quiz age <${Object.keys(AGE_RANGES).join('|')}>`
                }, { quoted: msg })
                return
            }
            await updateQuizSettings(jid, { ageRange: val })
            await sock.sendMessage(jid, {
                text: `✅ Tranche d'âge configurée : *${AGE_RANGES[val].label}*`
            }, { quoted: msg })
            return
        }

        // --- DÉMARRAGE D'UN QUIZ ---
        if (sub === 'start' || sub === '') {
            const active = await getActiveQuiz(jid)
            if (active) {
                await sock.sendMessage(jid, {
                    text: `⚠️ Un quiz est déjà actif : *${active.title}*\nRéponds A, B, C ou D pour participer.`
                }, { quoted: msg })
                return
            }

            await sock.sendMessage(jid, { text: '🧠 Génération du quiz...' }, { quoted: msg })

            try {
                const settings = await getQuizSettings(jid)
                const quizData = await generateQuiz({
                    category: settings.category,
                    difficulty: settings.difficulty,
                    ageRange: settings.ageRange
                })

                const quiz = await createQuiz(jid, quizData, DURATION_MS)

                await publishQuiz(sock, jid, msg, quiz)

                logger?.info({ quizId: quiz._id.toString(), groupId: jid }, 'Quiz créé')
            } catch (err) {
                logger?.error({ err }, 'Erreur génération quiz')
                await sock.sendMessage(jid, {
                    text: `❌ Impossible de générer le quiz : ${err.message}`
                }, { quoted: msg })
            }
            return
        }

        await sock.sendMessage(jid, {
            text: '❌ Sous-commande inconnue. Tape `.quiz help` pour l\'aide.'
        }, { quoted: msg })
    }
}

// ---------------------------------------------------------------------------
// Publication du quiz
// ---------------------------------------------------------------------------
async function publishQuiz(sock, jid, msg, quiz) {
    const text = [
        '╭━━━━━━━━━━━━━━━━━━╮',
        '🧠 *QUIZ DU JOUR*',
        '╰━━━━━━━━━━━━━━━━━━╯',
        '',
        `📚 Catégorie : ${quiz.category}`,
        `🎯 Difficulté : ${quiz.difficulty}`,
        '',
        '❓ *QUESTION :*',
        '',
        quiz.question,
        '',
        `A. ${quiz.options.A}`,
        `B. ${quiz.options.B}`,
        `C. ${quiz.options.C}`,
        `D. ${quiz.options.D}`,
        '',
        '━━━━━━━━━━━━━━━━━━',
        '📩 Réponds avec :',
        '',
        'A, B, C ou D',
        '',
        '⚠️ Une seule participation par personne !',
        '⏱️ Durée : 2 minutes',
        '',
        '━━━━━━━━━━━━━━━━━━',
        '🤖 QUIZ SYSTEM'
    ].join('\n')

    await sock.sendMessage(jid, { text }, { quoted: msg })
}
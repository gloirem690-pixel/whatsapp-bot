// lib/quiz.js
// Système de quiz intelligent : génération via Groq (JSON mode),
// persistance MongoDB, anti-double participation atomique,
// publication périodique des résultats.

import Groq from 'groq-sdk'

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })
const MODEL = 'openai/gpt-oss-120b'

let quizzesCol = null
let participantsCol = null
let settingsCol = null

// ---------------------------------------------------------------------------
// Initialisation
// ---------------------------------------------------------------------------
export async function initQuiz(mongoClient, dbName = 'bot') {
    const db = mongoClient.db(dbName)
    quizzesCol = db.collection('quizzes')
    participantsCol = db.collection('quiz_participants')
    settingsCol = db.collection('quiz_settings')

    // Index unique : un utilisateur ne peut participer qu'une fois par quiz
    await participantsCol.createIndex(
        { quizId: 1, userId: 1 },
        { unique: true }
    )
    await quizzesCol.createIndex({ groupId: 1, status: 1 })
    await quizzesCol.createIndex({ createdAt: -1 })
}

// ---------------------------------------------------------------------------
// Constantes
// ---------------------------------------------------------------------------
const CATEGORIES = [
    'Informatique', 'Technologie', 'Sciences', 'Culture générale',
    'Histoire', 'Géographie', 'Mathématiques', 'Jeux vidéo',
    'Anime et mangas', 'Cinéma', 'Logique', 'Nature', 'Espace',
    'Sport', 'Intelligence artificielle'
]

const DIFFICULTIES = ['Facile', 'Moyen', 'Difficile']

const AGE_RANGES = {
    'enfant': { label: '7-12 ans', prompt: 'vocabulaire simple, connaissances de base, questions concrètes' },
    'adolescent': { label: '13-17 ans', prompt: 'niveau collège/lycée, culture générale et sciences' },
    'jeune-adulte': { label: '18-25 ans', prompt: 'niveau universitaire, actualité et culture générale' },
    'adulte': { label: '26-40 ans', prompt: 'connaissances professionnelles et culture générale large' },
    'senior': { label: '41 ans et plus', prompt: 'culture générale, histoire, sciences, expérience de vie' }
}

const FALLBACK_QUIZZES = [
    {
        title: "Les mystères de l'espace",
        category: 'Espace',
        difficulty: 'Moyen',
        question: "Quelle planète possède les anneaux les plus célèbres du système solaire ?",
        options: { A: 'Mars', B: 'Saturne', C: 'Vénus', D: 'Mercure' },
        correctAnswer: 'B',
        explanation: "Saturne est célèbre pour son vaste système d'anneaux composé principalement de glace et de débris rocheux."
    },
    {
        title: "Les bases de l'informatique",
        category: 'Informatique',
        difficulty: 'Facile',
        question: "Que signifie l'acronyme HTML ?",
        options: {
            A: 'HyperText Markup Language',
            B: 'High Level Machine Language',
            C: 'Hyperlink Text Management Layer',
            D: 'Home Tool Markup Language'
        },
        correctAnswer: 'A',
        explanation: "HTML signifie HyperText Markup Language, le langage de balisage utilisé pour créer les pages web."
    },
    {
        title: 'La planète bleue',
        category: 'Géographie',
        difficulty: 'Facile',
        question: "Quel est le plus grand océan du monde ?",
        options: { A: 'Océan Atlantique', B: 'Océan Indien', C: 'Océan Pacifique', D: 'Océan Arctique' },
        correctAnswer: 'C',
        explanation: "L'océan Pacifique est le plus grand et le plus profond des océans, couvrant environ un tiers de la surface terrestre."
    }
]

// ---------------------------------------------------------------------------
// Génération via Groq
// ---------------------------------------------------------------------------
function buildQuizPrompt({ category, difficulty, ageRange }) {
    const age = AGE_RANGES[ageRange] || AGE_RANGES['jeune-adulte']
    const cat = category && CATEGORIES.includes(category)
        ? category
        : CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)]
    const diff = difficulty && DIFFICULTIES.includes(difficulty)
        ? difficulty
        : DIFFICULTIES[Math.floor(Math.random() * DIFFICULTIES.length)]

    return `Génère un quiz de culture générale en français.

Catégorie : ${cat}
Difficulté : ${diff}
Public : ${age.label} — ${age.prompt}

Réponds UNIQUEMENT avec un objet JSON valide, sans texte avant ni après, avec cette structure exacte :

{
  "title": "Titre accrocheur du quiz",
  "category": "${cat}",
  "difficulty": "${diff}",
  "question": "La question (une seule, claire, sans ambiguïté)",
  "options": {
    "A": "Proposition A",
    "B": "Proposition B",
    "C": "Proposition C",
    "D": "Proposition D"
  },
  "correctAnswer": "B",
  "explanation": "Explication claire de la bonne réponse (2-3 phrases)"
}

Règles strictes :
- La question doit être en français.
- Les 4 propositions doivent être plausibles et distinctes.
- Une seule proposition doit être correcte.
- "correctAnswer" doit être exactement "A", "B", "C" ou "D".
- Ne mets jamais la réponse correcte dans le champ "question".
- Évite les questions ambiguës ou à réponses multiples.`
}

function validateQuiz(q) {
    if (!q || typeof q !== 'object') throw new Error('Quiz invalide')
    if (!q.question || !q.options) throw new Error('Quiz incomplet')

    const keys = ['A', 'B', 'C', 'D']
    for (const k of keys) {
        if (!q.options[k] || typeof q.options[k] !== 'string' || !q.options[k].trim()) {
            throw new Error(`Option ${k} manquante ou vide`)
        }
    }

    if (!keys.includes(q.correctAnswer)) {
        throw new Error(`correctAnswer invalide: ${q.correctAnswer}`)
    }

    return {
        title: (q.title || 'Quiz').slice(0, 100),
        category: q.category || 'Culture générale',
        difficulty: q.difficulty || 'Moyen',
        question: q.question.trim(),
        options: {
            A: q.options.A.trim(),
            B: q.options.B.trim(),
            C: q.options.C.trim(),
            D: q.options.D.trim()
        },
        correctAnswer: q.correctAnswer,
        explanation: (q.explanation || 'Bonne réponse : ' + q.correctAnswer).slice(0, 500)
    }
}

export async function generateQuiz({ category, difficulty, ageRange } = {}) {
    try {
        const completion = await groq.chat.completions.create({
            model: MODEL,
            messages: [
                { role: 'system', content: 'Tu es un générateur de quiz. Tu réponds toujours avec un JSON valide uniquement.' },
                { role: 'user', content: buildQuizPrompt({ category, difficulty, ageRange }) }
            ],
            temperature: 0.7,
            max_tokens: 600,
            response_format: { type: 'json_object' }
        })

        const raw = completion.choices?.[0]?.message?.content
        if (!raw) throw new Error('Réponse Groq vide')

        const parsed = JSON.parse(raw)
        return validateQuiz(parsed)
    } catch (err) {
        console.error('[quiz] Génération Groq échouée:', err.message)
        const fallback = FALLBACK_QUIZZES[Math.floor(Math.random() * FALLBACK_QUIZZES.length)]
        return validateQuiz({ ...fallback })
    }
}

// ---------------------------------------------------------------------------
// Configuration par groupe
// ---------------------------------------------------------------------------
export async function getQuizSettings(groupId) {
    if (!settingsCol) return {}
    const doc = await settingsCol.findOne({ _id: groupId })
    return doc || {}
}

export async function updateQuizSettings(groupId, patch) {
    if (!settingsCol) throw new Error('Quiz non initialisé')
    await settingsCol.updateOne(
        { _id: groupId },
        { $set: { ...patch, updatedAt: new Date() } },
        { upsert: true }
    )
}

// ---------------------------------------------------------------------------
// Création / gestion des quiz
// ---------------------------------------------------------------------------
export async function createQuiz(groupId, quizData, durationMs = 120_000) {
    if (!quizzesCol) throw new Error('Quiz non initialisé')

    const now = new Date()
    const doc = {
        ...quizData,
        groupId,
        status: 'active',
        createdAt: now,
        expiresAt: new Date(now.getTime() + durationMs)
    }

    const result = await quizzesCol.insertOne(doc)
    return { ...doc, _id: result.insertedId }
}

export async function getActiveQuiz(groupId) {
    if (!quizzesCol) return null
    return quizzesCol.findOne({
        groupId,
        status: 'active',
        expiresAt: { $gt: new Date() }
    })
}

export async function endQuiz(quizId) {
    if (!quizzesCol) throw new Error('Quiz non initialisé')
    await quizzesCol.updateOne(
        { _id: quizId },
        { $set: { status: 'ended', endedAt: new Date() } }
    )
}

// ---------------------------------------------------------------------------
// Participation (ATOMIQUE)
// ---------------------------------------------------------------------------
export async function submitAnswer(quizId, userId, groupId, answer) {
    if (!participantsCol) throw new Error('Quiz non initialisé')

    const normalized = String(answer).trim().toUpperCase()
    if (!['A', 'B', 'C', 'D'].includes(normalized)) {
        return { status: 'invalid', answer: normalized }
    }

    const quiz = await quizzesCol.findOne({ _id: quizId })
    if (!quiz) return { status: 'quiz_not_found' }

    if (quiz.status !== 'active' || new Date(quiz.expiresAt) <= new Date()) {
        return { status: 'expired' }
    }

    const isCorrect = normalized === quiz.correctAnswer

    try {
        await participantsCol.insertOne({
            quizId,
            userId,
            groupId,
            answer: normalized,
            isCorrect,
            participatedAt: new Date()
        })

        return {
            status: 'accepted',
            answer: normalized,
            isCorrect,
            correctAnswer: quiz.correctAnswer
        }
    } catch (err) {
        if (err.code === 11000) {
            return { status: 'already_participated', answer: normalized }
        }
        throw err
    }
}

// ---------------------------------------------------------------------------
// Résultats
// ---------------------------------------------------------------------------
export async function getQuizResults(quizId) {
    if (!participantsCol || !quizzesCol) throw new Error('Quiz non initialisé')

    const quiz = await quizzesCol.findOne({ _id: quizId })
    if (!quiz) return null

    const participants = await participantsCol.find({ quizId }).toArray()
    const total = participants.length
    const correct = participants.filter(p => p.isCorrect).length
    const wrong = total - correct
    const rate = total > 0 ? Math.round((correct / total) * 100) : 0

    return { quiz, total, correct, wrong, rate, participants }
}

export async function getUserStats(userId) {
    if (!participantsCol) throw new Error('Quiz non initialisé')
    const docs = await participantsCol.find({ userId }).toArray()
    const total = docs.length
    const correct = docs.filter(d => d.isCorrect).length
    const wrong = total - correct
    const rate = total > 0 ? Math.round((correct / total) * 100) : 0
    return { total, correct, wrong, rate }
}

export async function getGroupQuizHistory(groupId, limit = 10) {
    if (!quizzesCol) throw new Error('Quiz non initialisé')
    return quizzesCol
        .find({ groupId, status: 'ended' })
        .sort({ endedAt: -1 })
        .limit(limit)
        .toArray()
}

// ---------------------------------------------------------------------------
// Formatage du texte des résultats
// ---------------------------------------------------------------------------
export function buildResultsText(results) {
    const { quiz, total, correct, wrong, rate } = results
    return [
        '╭━━━━━━━━━━━━━━━━━━╮',
        '🏆 *RÉSULTATS*',
        '╰━━━━━━━━━━━━━━━━━━╯',
        '',
        '❓ Question :',
        quiz.question,
        '',
        `👥 Participants : ${total}`,
        '',
        `✅ Bonnes réponses : ${correct}`,
        `❌ Mauvaises réponses : ${wrong}`,
        '',
        `📊 Taux de réussite : ${rate} %`,
        '',
        '━━━━━━━━━━━━━━━━━━',
        '',
        `💡 *BONNE RÉPONSE :* ${quiz.correctAnswer}. ${quiz.options[quiz.correctAnswer]}`,
        '',
        '📖 *Explication :*',
        quiz.explanation,
        '',
        '━━━━━━━━━━━━━━━━━━',
        '🤖 QUIZ SYSTEM'
    ].join('\n')
}

// ---------------------------------------------------------------------------
// Vérification des quiz expirés (appelée périodiquement par index.js)
// ---------------------------------------------------------------------------
/**
 * Parcourt les quiz actifs dont la date d'expiration est dépassée,
 * les marque comme terminés (atomique) et retourne la liste des résultats.
 *
 * Idempotent : si un autre processus a déjà terminé le quiz, il n'est pas
 * retourné (modifiedCount === 0).
 *
 * @returns {Promise<Array<{quizId: string, groupId: string, results: object}>>}
 */
export async function checkExpiredQuizzes() {
    if (!quizzesCol) return []

    const now = new Date()
    const expired = await quizzesCol
        .find({ status: 'active', expiresAt: { $lte: now } })
        .toArray()

    const toPublish = []

    for (const quiz of expired) {
        const updateResult = await quizzesCol.updateOne(
            { _id: quiz._id, status: 'active' },
            { $set: { status: 'ended', endedAt: now } }
        )

        if (updateResult.modifiedCount === 0) continue

        const results = await getQuizResults(quiz._id)
        if (results) {
            toPublish.push({
                quizId: quiz._id.toString(),
                groupId: quiz.groupId,
                results
            })
        }
    }

    return toPublish
}

export { CATEGORIES, DIFFICULTIES, AGE_RANGES }
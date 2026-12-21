// index.js
import 'dotenv/config'
import dns from 'node:dns'
dns.setServers(['8.8.8.8', '1.1.1.1'])

import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import pino from 'pino'
import { MongoClient } from 'mongodb'
import makeWASocket, {
    Browsers,
    DisconnectReason,
    fetchLatestBaileysVersion
} from '@qadeer-xtech/stablebail'

import { useMongoAuthState } from './session.js'
import { loadCommands, dispatch } from './handler.js'
import { initMemory } from './lib/memory.js'
import { initBans, isBanned } from './lib/bans.js'
import { initQuiz, checkExpiredQuizzes, buildResultsText } from './lib/quiz.js'
import { initAiMode } from './lib/ai-mode.js'
import { initHibernation, isHibernated } from './lib/hibernation.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const {
    PHONE_NUMBER,
    MONGO_URI,
    MONGO_DB = 'bot',
    SESSION_NAME = 'main',
    PORT = 3000,
    WATCHDOG_MS = 60000,
    PAIRING_WATCHDOG_MS = 300000,
    RESTART_DELAY_MS = 3000,
    RETRY_DELAY_MS = 5000,
    LOG_LEVEL = 'info',
    WELCOME_IMAGE_PATH = path.join(__dirname, 'assets', 'welcome.jpg')
} = process.env

if (!PHONE_NUMBER) throw new Error('PHONE_NUMBER manquant')
if (!MONGO_URI) throw new Error('MONGO_URI manquant')

const logger = pino({ level: LOG_LEVEL })

// ---------------------------------------------------------------------------
// Serveur HTTP requis par Render
// ---------------------------------------------------------------------------
const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('OK')
})
server.listen(Number(PORT), '0.0.0.0', () => {
    logger.info({ port: Number(PORT) }, 'Serveur HTTP en ecoute')
})

// ---------------------------------------------------------------------------
// MongoDB
// ---------------------------------------------------------------------------
const mongoClient = new MongoClient(MONGO_URI)
await mongoClient.connect()
const authCollection = mongoClient.db(MONGO_DB).collection('auth')
await authCollection.createIndex({ session: 1 })
logger.info({ db: MONGO_DB, session: SESSION_NAME }, 'Connecte a MongoDB')

// --- Memoire IA ---
try {
    await initMemory(mongoClient, MONGO_DB)
    logger.info({ db: MONGO_DB }, 'Memoire IA initialisee')
} catch (err) {
    logger.error({ err }, 'Echec init memoire IA')
}

// --- Bans ---
try {
    await initBans(mongoClient, MONGO_DB)
    logger.info({ db: MONGO_DB }, 'Bans initialises')
} catch (err) {
    logger.error({ err }, 'Echec init bans')
}

// --- Quiz ---
try {
    await initQuiz(mongoClient, MONGO_DB)
    logger.info({ db: MONGO_DB }, 'Quiz initialise')
} catch (err) {
    logger.error({ err }, 'Echec init quiz')
}

// --- AI mode (mode conversation libre) ---
try {
    await initAiMode(mongoClient, MONGO_DB)
    logger.info({ db: MONGO_DB }, 'AI mode initialise')
} catch (err) {
    logger.error({ err }, 'Echec init AI mode')
}

// --- Hibernation (silence total) ---
try {
    await initHibernation(mongoClient, MONGO_DB)
    logger.info({ db: MONGO_DB }, 'Hibernation initialisee')
} catch (err) {
    logger.error({ err }, 'Echec init hibernation')
}

const commands = await loadCommands(logger)

// ---------------------------------------------------------------------------
// Etat du bot
// ---------------------------------------------------------------------------
let sock = null
let restarting = false
let watchdogTimer = null
let pairingRequested = false
let welcomeSent = false

function clearWatchdog() {
    if (watchdogTimer) {
        clearTimeout(watchdogTimer)
        watchdogTimer = null
    }
}

async function restartBot(reason) {
    if (restarting) {
        logger.debug({ reason }, 'Redemarrage deja en cours, ignore')
        return
    }
    restarting = true
    logger.warn({ reason }, 'Redemarrage du bot WhatsApp (session MongoDB conservee)')

    clearWatchdog()

    try {
        sock?.ev.removeAllListeners()
        sock?.end(undefined)
    } catch (err) {
        logger.error({ err }, 'Erreur fermeture ancien socket')
    }

    await new Promise((resolve) => setTimeout(resolve, Number(RESTART_DELAY_MS)))
    restarting = false

    try {
        await connectToWhatsApp()
    } catch (err) {
        logger.error({ err }, 'Echec reconnexion, nouvelle tentative programmee')
        setTimeout(() => restartBot('retry-after-failed-reconnect'), Number(RETRY_DELAY_MS))
    }
}

// ---------------------------------------------------------------------------
// Identite dynamique
//   - avant enregistrement -> macOS/Safari (pairing rapide et fiable)
//   - apres enregistrement -> Android Phone (view-once complets)
// ---------------------------------------------------------------------------
function getBrowserIdentity(registered) {
    return registered
        ? Browsers.androidPhone('Chrome')
        : Browsers.macOS('Safari')
}

// ---------------------------------------------------------------------------
// Message de bienvenue (skip si hibernation active)
// ---------------------------------------------------------------------------
async function sendWelcome() {
    if (welcomeSent) return

    try {
        if (await isHibernated()) {
            logger.info('Hibernation active, message de bienvenue ignore')
            welcomeSent = true
            return
        }
    } catch { /* ignore */ }

    let ownerJid = null
    for (let i = 0; i < 10; i++) {
        const meId = sock?.user?.id || sock?.authState?.creds?.me?.id
        if (meId) {
            const phone = meId.split(':')[0].split('@')[0]
            ownerJid = `${phone}@s.whatsapp.net`
            break
        }
        await new Promise(r => setTimeout(r, 1000))
    }

    if (!ownerJid) {
        logger.warn('Impossible de determiner le JID du bot, bienvenue annulee')
        return
    }

    try {
        const caption = [
            '✅ *Bot en ligne*',
            '',
            `📅 ${new Date().toLocaleString('fr-FR', { timeZone: 'Africa/Kinshasa' })}`,
            `🔧 ${commands.size} commandes chargées`,
            '',
            'Tape `.menu` pour voir la liste.'
        ].join('\n')

        if (fs.existsSync(WELCOME_IMAGE_PATH)) {
            const imageBuffer = fs.readFileSync(WELCOME_IMAGE_PATH)
            await sock.sendMessage(ownerJid, { image: imageBuffer, caption })
        } else {
            await sock.sendMessage(ownerJid, { text: caption })
        }

        welcomeSent = true
        logger.info({ ownerJid }, 'Message de bienvenue envoye')
    } catch (err) {
        logger.error({ err }, 'Erreur envoi message de bienvenue')
    }
}

// ---------------------------------------------------------------------------
// Connexion WhatsApp
// ---------------------------------------------------------------------------
async function connectToWhatsApp() {
    const { state, saveCreds } = await useMongoAuthState(authCollection, SESSION_NAME, logger)

    const { version } = await fetchLatestBaileysVersion().catch((err) => {
        logger.warn({ err }, 'Impossible de recuperer la derniere version WA, utilisation du defaut')
        return { version: undefined }
    })

    pairingRequested = false

    const browserIdentity = getBrowserIdentity(state.creds.registered)

    logger.info(
        { registered: state.creds.registered, browser: state.creds.registered ? 'AndroidPhone' : 'macOS/Safari' },
        'Choix de l\'identite navigateur'
    )

    sock = makeWASocket({
        ...(version ? { version } : {}),
        logger,
        browser: browserIdentity,
        syncFullHistory: false,
        auth: {
            creds: state.creds,
            keys: state.keys
        }
    })

    const alreadyRegistered = sock.authState.creds.registered
    clearWatchdog()
    watchdogTimer = setTimeout(
        () => {
            logger.warn({ alreadyRegistered }, 'Watchdog declenche : connexion non aboutie a temps')
            restartBot('watchdog-timeout')
        },
        alreadyRegistered ? Number(WATCHDOG_MS) : Number(PAIRING_WATCHDOG_MS)
    )

    sock.ev.on('creds.update', saveCreds)

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update

        if (qr && !sock.authState.creds.registered && !pairingRequested) {
            pairingRequested = true
            try {
                const code = await sock.requestPairingCode(PHONE_NUMBER)
                logger.info({ code: `${code.slice(0, 2)}****` }, 'Code d\'appairage genere')
                console.log(`\n>>> Code d'appairage WhatsApp pour ${PHONE_NUMBER} : ${code}\n`)
                console.log('    WhatsApp > Parametres > Appareils connectes > Associer un appareil > Associer avec un numero de telephone\n')
            } catch (err) {
                logger.error({ err }, 'Echec demande code d\'appairage')
            }
        }

        if (connection === 'open') {
            clearWatchdog()
            logger.info('Connecte a WhatsApp')
            await sendWelcome()
        }

        if (connection === 'close') {
            clearWatchdog()
            const statusCode = lastDisconnect?.error?.output?.statusCode

            if (statusCode === DisconnectReason.loggedOut) {
                logger.fatal({ statusCode }, 'Deconnecte (logged out). Nouveau pairing necessaire.')
                return
            }

            const reason = statusCode === DisconnectReason.restartRequired
                ? 'restart-required'
                : `connection-closed-${statusCode ?? 'unknown'}`
            restartBot(reason)
        }
    })

    // -----------------------------------------------------------------------
    // MESSAGES.upsert : BLOCAGE HIBERNATION A L'ENTREE
    // -----------------------------------------------------------------------
    // Si hiberne :
    //   - Seul l'owner (fromMe) qui envoie une commande commencant par
    //     ".hibernate" est autorise a passer (pour .hibernate off / status / help)
    //   - TOUT le reste est silencieusement ignore
    // -----------------------------------------------------------------------
    sock.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify') return

        for (const msg of messages) {
            if (!msg.message) continue

            // Hibernation : check AVANT tout traitement
            try {
                if (await isHibernated()) {
                    const body =
                        msg.message?.conversation ||
                        msg.message?.extendedTextMessage?.text ||
                        ''
                    const trimmed = body.trim().toLowerCase()
                    const isFromOwner = msg.key.fromMe === true
                    const isHibernateCmd = trimmed.startsWith('.hibernate')

                    if (!(isFromOwner && isHibernateCmd)) {
                        // Silence total : on skip ce message
                        continue
                    }
                }
            } catch (err) {
                logger.error({ err }, 'Erreur check hibernation dans messages.upsert')
            }

            await dispatch({ sock, msg, commands, prefix: '.', logger }).catch((err) =>
                logger.error({ err }, 'Erreur non capturee dans dispatch')
            )
        }
    })

    // -----------------------------------------------------------------------
    // GROUP-PARTICIPANTS.UPDATE : skip si hibernation active
    // -----------------------------------------------------------------------
    sock.ev.on('group-participants.update', async ({ id, participants, action }) => {
        if (action !== 'add') return

        try {
            if (await isHibernated()) return
        } catch { /* ignore */ }

        for (const participant of participants) {
            try {
                if (await isBanned(id, participant)) {
                    logger.info({ group: id, user: participant }, 'Utilisateur banni detecte, re-expulsion')
                    await sock.groupParticipantsUpdate(id, [participant], 'remove')
                    await sock.sendMessage(id, {
                        text: '🚫 Un membre banni a tenté de revenir et a été ré-expulsé.'
                    }).catch(() => {})
                }
            } catch (err) {
                logger.error({ err, group: id, user: participant }, 'Erreur auto-expulsion')
            }
        }
    })
}

// ---------------------------------------------------------------------------
// TIMER QUIZ : skip si hibernation active
// ---------------------------------------------------------------------------
const QUIZ_CHECK_INTERVAL_MS = 30_000

const quizCheckInterval = setInterval(async () => {
    if (!sock) return
    try {
        if (await isHibernated()) return

        const expired = await checkExpiredQuizzes()
        if (expired.length === 0) return

        for (const item of expired) {
            try {
                await sock.sendMessage(item.groupId, {
                    text: buildResultsText(item.results)
                })
                logger.info(
                    { quizId: item.quizId, groupId: item.groupId },
                    'Resultats de quiz expires publies'
                )
            } catch (sendErr) {
                logger.error({ err: sendErr, quizId: item.quizId, groupId: item.groupId }, 'Erreur envoi resultats quiz')
            }
        }
    } catch (err) {
        logger.error({ err }, 'Erreur checkExpiredQuizzes')
    }
}, QUIZ_CHECK_INTERVAL_MS)

// ---------------------------------------------------------------------------
// Filets de securite
// ---------------------------------------------------------------------------
process.on('uncaughtException', (err) => {
    logger.fatal({ err }, 'uncaughtException : redemarrage du bot WhatsApp')
    restartBot('uncaughtException')
})

process.on('unhandledRejection', (reason) => {
    logger.fatal({ reason }, 'unhandledRejection : redemarrage du bot WhatsApp')
    restartBot('unhandledRejection')
})

process.on('SIGTERM', async () => {
    logger.info('SIGTERM recu, arret propre')
    clearWatchdog()
    clearInterval(quizCheckInterval)
    try { sock?.end(undefined) } catch { /* ignore */ }
    await mongoClient.close().catch(() => {})
    server.close(() => process.exit(0))
})

await connectToWhatsApp()

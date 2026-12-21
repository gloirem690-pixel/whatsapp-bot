// commands/vidgen.js
const PROXY_URL = process.env.VIDEO_PROXY_URL || 'http://localhost:8080'
const MODELE_DEFAUT = 'wan-fast' // modèle rapide et gratuit

export default {
    name: 'vidgen',
    description: 'Génère une vidéo à partir d\'un texte (ex: .vidgen un dauphin qui saute)',
    async execute({ sock, msg, jid, text }) {
        if (!text?.trim()) {
            await sock.sendMessage(jid, {
                text: 'Usage : .vidgen <description>\nEx : .vidgen un coucher de soleil sur la mer'
            }, { quoted: msg })
            return
        }

        try {
            // 1. Lancer la génération (job asynchrone)
            const submitRes = await fetch(`${PROXY_URL}/v1/videos`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: MODELE_DEFAUT,
                    prompt: text.trim()
                })
            })

            if (!submitRes.ok) {
                const errText = await submitRes.text()
                throw new Error(`Proxy HTTP ${submitRes.status} : ${errText.slice(0, 200)}`)
            }

            const job = await submitRes.json()
            const jobId = job.id

            if (!jobId) {
                throw new Error('Le proxy n\'a pas retourné d\'ID de job')
            }

            await sock.sendMessage(jid, {
                text: `🎬 Génération lancée (job \`${jobId}\`). Ça peut prendre 1 à 3 minutes...`
            }, { quoted: msg })

            // 2. Polling jusqu'à complétion
            const maxTentatives = 40 // ~4 minutes max (intervalle de 6s)
            let statut = 'pending'
            let tentatives = 0

            while (statut !== 'completed' && tentatives < maxTentatives) {
                await new Promise(r => setTimeout(r, 6000))
                tentatives++

                const pollRes = await fetch(`${PROXY_URL}/v1/videos/${jobId}`)
                if (!pollRes.ok) continue

                const pollData = await pollRes.json()
                statut = pollData.status

                if (statut === 'failed') {
                    throw new Error(pollData.error || 'Génération échouée')
                }
            }

            if (statut !== 'completed') {
                throw new Error('Timeout : la génération a pris trop de temps')
            }

            // 3. Télécharger la vidéo
            const videoRes = await fetch(`${PROXY_URL}/v1/videos/${jobId}/content`)
            if (!videoRes.ok) {
                throw new Error(`Téléchargement vidéo HTTP ${videoRes.status}`)
            }

            const videoBuffer = Buffer.from(await videoRes.arrayBuffer())

            await sock.sendMessage(jid, {
                video: videoBuffer,
                caption: `🎬 _${text.trim().slice(0, 100)}_`
            }, { quoted: msg })
        } catch (err) {
            console.error('Erreur .vidgen:', err)
            await sock.sendMessage(jid, {
                text: `❌ Impossible de générer la vidéo : ${err.message}`
            }, { quoted: msg })
        }
    }
}
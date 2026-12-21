import dns from 'node:dns'
dns.setServers(['8.8.8.8', '1.1.1.1'])
import 'dotenv/config'
import { MongoClient } from 'mongodb'

const client = new MongoClient(process.env.MONGO_URI)
await client.connect()

const db = client.db(process.env.MONGO_DB || 'bot_dev')
const res = await db.collection('auth').deleteMany({})

console.log(`✅ Supprimé ${res.deletedCount} documents de session dans ${process.env.MONGO_DB}`)
await client.close()
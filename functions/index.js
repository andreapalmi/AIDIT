// index.js  
import * as functions from "firebase-functions/v2";  
import cors from "cors";  
import express from "express";  
import dotenv from "dotenv";  
import OpenAI from "openai";  
import admin from "firebase-admin";  
import nodemailer from "nodemailer";  
import { FieldValue } from "firebase-admin/firestore";  
import { onDocumentCreated, onDocumentWritten } from "firebase-functions/v2/firestore";  
import { onSchedule } from "firebase-functions/v2/scheduler";  
import crypto from "crypto";  
import { URL } from "url"; 

// Crawler deps  
import axios from "axios";  
import * as cheerio from "cheerio";  
import { XMLParser } from "fast-xml-parser";  

dotenv.config();  

/* -----------------------------------  
NORMALIZZAZIONE (BACKEND) - ROBUSTA
----------------------------------- */  
function normalizeValue(value) {  
  if (!value) return "";  

  // converte in stringa, lowercase, toglie spazi  
  let v = value.toString().toLowerCase().trim();  

  // rimuove accenti e caratteri strani (es. "lombardía" -> "lombardia")  
  v = v.normalize("NFD").replace(/[\u0300-\u036f]/g, "");  

  // mapping sinonimi e correzioni comuni  
  const mappings = {  
    // regioni  
    "lombardy": "lombardia",  
    "lombardía": "lombardia",  
    "lombardia ": "lombardia",  
    "trento": "trentino",  
    "trentino-alto adige": "trentino",  
    "trentino alto adige": "trentino",  
    "alto adige": "trentino",  
    "venet": "veneto",  
    "venetia": "veneto",  
    "piemont": "piemonte",  
    "marche region": "marche",  
    // NUOVE MAPPATURE (Punto 2.1)
    "ue":"europa", "eu":"europa", "europe":"europa", "european union":"europa",
    "italy":"italia", "nationwide":"italia", "national":"italia",
    // FINE NUOVE MAPPATURE
    "emilia romagna": "emilia-romagna",  
    "friuli venezia giulia": "friuli-venezia-giulia",  
    "toscany": "toscana",  
    "sardegna": "sardegna",  
    // settori  
    "informatica": "digitale",  
    "information technology": "digitale",  
    "ict": "digitale",  
    "it": "digitale",  
    "tech": "digitale",  
    "manifactura": "manifattura",  
    "manifacturing": "manifattura",  
    "manufacturing": "manifattura",  
    "tourism": "turismo",  
    "hospitality": "turismo",  
    "viaggi": "turismo",  
    "transport": "trasporti",  
    "logistica": "trasporti",  
    "shipping": "trasporti"  
  };  

  if (mappings[v]) return mappings[v];  

  // fallback: togli plurali tipo "trasportis" -> "trasporti"  
  if (v.endsWith("s")) {  
    const singular = v.slice(0, -1);  
    if (mappings[singular]) return mappings[singular];  
    return singular;  
  }  

  return v;  
}  

/* -----------------------------------  
FIREBASE ADMIN  
----------------------------------- */  
if (!admin.apps.length) {  
admin.initializeApp();  
}  
const db = admin.firestore();  


/* -----------------------------------  
OPENAI (usa la chiave da process.env)  
----------------------------------- */  
let openaiClient = null;  

async function getOpenAI() {  
  if (openaiClient) return openaiClient;  

  // Legge la variabile d'ambiente OPENAI_API_KEY  
  const apiKey = process.env.OPENAI_API_KEY;  

  if (!apiKey) {  
    console.warn("❌ Nessuna API key OpenAI trovata in process.env. L'arricchimento AI sarà disabilitato.");  
    return null;  
  }  

  openaiClient = new OpenAI({ apiKey });  
  return openaiClient;  
}  


/* -----------------------------------  
EMAIL (non usata ora)  
----------------------------------- */  
const transporter = nodemailer.createTransport({  
host: process.env.SMTP_HOST,  
port: process.env.SMTP_PORT,  
secure: false,  
auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }  
});  

/* -----------------------------------  
EXPRESS  
----------------------------------- */  
const app = express();  

// --- Added by fixer: make all routes work with or without '/api' prefix ---
app.use((req, res, next) => {
  if (req.path === '/api') {
    req.url = '/';
  } else if (req.path.startsWith('/api/')) {
    req.url = req.url.replace(/^\/api/, '');
  }
  next();
});

app.use(cors({ origin: true }));  
app.use(express.json());  

/* -----------------------------------  
OPZIONI HTTP CONDIVISE  
----------------------------------- */  
const HTTP_OPTS_TEXT = {  
timeout: 25000,  
responseType: "text",  
maxRedirects: 5,  
headers: {  
"User-Agent": "Mozilla/5.0 (AIDIT-Crawler; +https://aidit.app)",  
"Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",  
"Accept-Language": "it-IT,it;q=0.9,en-US;q=0.8,en;q=0.7"  
}  
};  
const HTTP_OPTS_JSON = {  
...HTTP_OPTS_TEXT,  
responseType: "json",  
headers: { ...HTTP_OPTS_TEXT.headers, "Accept": "application/json,text/plain,*/*" }  
};  
// PUNTO 2: Opzioni per scaricare il PDF come arraybuffer/binary  
const HTTP_OPTS_BINARY = {  
  timeout: 30000,  
  responseType: "arraybuffer", // necessario per PDF  
  maxRedirects: 5,  
  headers: {  
    "User-Agent": "Mozilla/5.0 (AIDIT-Crawler; +https://aidit.app)",  
    "Accept": "*/*",  
    "Accept-Language": "it-IT,it;q=0.9,en-US;q=0.8,en;q=0.7"  
  }  
};  


/* -----------------------------------  
COSTANTI REMINDER  
----------------------------------- */  
const FINAL_REMINDER_LEAD_HOURS = 24; // ultimo promemoria 24h prima  
const REMINDER_WINDOW_MINUTES = 90; // finestra ± per i reminder  
const QUIET_START = 20; // niente invii 20:00–08:00  
const QUIET_END = 8;  

/* -----------------------------------  
UTILITY DI PULIZIA E PARSING (NUOVO)  
----------------------------------- */  
function extractSourceFromUrl(url) {  
  try {  
    if (!url) return null;  
    const host = new URL(url).hostname.replace("www.", "");  
    return host;  
  } catch {  
    return null;  
  }  
}  

// PUNTO 1: Pulizia descrizioni PDF e testo sporco  
function cleanDescription(text = "") {  
  if (!text) return "Descrizione non disponibile. Apri il documento per i dettagli.";  

  // Gestione PDF/Blocchi sporchi (come richiesto)  
  if (text.startsWith("%PDF")) return "Descrizione non disponibile. Apri il documento PDF per i dettagli.";  
    
  // Rimuovi blocchi di codice JS/HTML e pulisci  
  let cleaned = text  
    .replace(/<[^>]+>/g, " ")       // tag HTML  
    .replace(/document\.addEventListener[\s\S]+?\}\);/g, "") // script js  
    .replace(/\s+/g, " ")            // spazi multipli  
    .trim()  
    .slice(0, 500); // max 500 char per la preview  

  if (!cleaned) return "Descrizione non disponibile. Apri il documento per i dettagli.";  
  return cleaned;  
}  

function extractDeadline(text = "") {  
  if (!text) return null;  

  // Match vari formati di date  
  const patterns = [  
    /\b(\d{1,2} [a-zA-Z]+ 20\d{2})\b/,   // es: 10 novembre 2025  
    /\b(\d{1,2}\/\d{1,2}\/20\d{2})\b/,   // es: 30/06/2026  
    /\b(20\d{2}-\d{2}-\d{2})\b/         // es: 2025-11-10  
  ];  

  for (const p of patterns) {  
    const m = text.match(p);  
    if (m) {  
      let raw = m[1];  
      // Normalizza in YYYY-MM-DD  
      try {  
        let d = new Date(raw);  
        if (!isNaN(d.getTime())) {  
          return d.toISOString().split("T")[0];  
        }  
      } catch {  
        return null;  
      }  
    }  
  }  
  return null;  
}  

// NUOVA FUNZIONE: Pulizia avanzata per eliminare codice e PDF crudo
function sanitizeText(text) {
  if (!text) return "";
  return text
    .replace(/<script.*?>.*?<\/script>/gi, "")               // rimuovi script
    .replace(/%PDF-[\d.]+/g, "")                              // rimuovi intestazioni PDF
    .replace(/function\s*\(.*?\)\s*{.*?}/gs, "")              // rimuovi funzioni JS
    .replace(/<[^>]+>/g, " ")                                 // rimuovi tutti gli altri tag HTML residui
    .replace(/[\r\n]+/g, " ")                                 // normalizza a spazi
    .replace(/\s{2,}/g, " ")                                  // rimuovi spazi multipli
    .trim();
}

// NUOVA FUNZIONE: Identifica bandi "spazzatura"
function isGarbageItem(it) {
  const title = (it.title || "").toLowerCase();
  const description = (it.description || "").toLowerCase();
  const url = (it.url || "").toLowerCase();
  
  // Filtro 1: Titoli e parole chiave spazzatura
  const badTitles = [
    "accesso all'area riservata",
    "confindustria cuneo",
    "fondi interprofessionali formazione",
    "le agevolazioni",
    "bandi e programmi eu",
    "confindustria ancona",
    "maggiori informazioni",
    "news", "aggiornamenti", "newsletter", "social", "cookie", "privacy", "login"
  ];
  if (badTitles.some(bad => title.includes(bad))) return true;

  // Filtro 2: Descrizione troppo corta E non è un PDF
  if (!description.trim() || description.length < 30) {
     // Permetti il passaggio se è un file PDF (dal titolo o dalla descrizione di fallback)
     if (title.endsWith('.pdf') || isPdfUrl(url) || description.startsWith("descrizione non disponibile")) {
        return false;
     }
     return true; // Scarta se descrizione troppo corta e non è un PDF
  }
  
  // Filtro 3: Contenuto crudo
  if (description.startsWith("function(d, s, id)") || description.startsWith("%pdf")) return true;
 
  // Filtro 4: Notizie generiche da hub (Opzionale: non implementato qui per non bloccare troppo)
  // Per ora non lo implementiamo per dare priorità agli altri filtri.
 
  return false;
}

/* -----------------------------------  
NORMALIZZAZIONI  
----------------------------------- */  
function normalizeCompany(raw) {  
const sector = raw.sector ? raw.sector.toString() : "";  
const region = raw.region ? raw.region.toString() : "";  
const normalizedSector = normalizeValue(sector);  
const normalizedRegion = normalizeValue(region);  

return {  
...raw,  
sector: normalizedSector,  
region: normalizedRegion,  
// Aggiunti campi per visibilità in Firestore (DEBUG)  
normalizedSector: normalizedSector,  
normalizedRegion: normalizedRegion,  
};  
}  

function normalizeOpportunity(raw) {  
  const clean = {};  
  clean.title = (raw.title || "").toString().trim();  
    
  // Applica pulizia alla descrizione (PUNTO 1)  
  clean.description = cleanDescription(raw.description || "");  
    
  clean.url = (raw.url || "").toString().trim();  

  // settore e regione con fallback  
  let sector = raw.sector || raw.sector_hint || raw.category || "";  
  let region = raw.region || raw.area || "";  
  const sourceName = (raw.sourceName || "").toLowerCase(); 
  const sourceUrl = (raw.sourceUrl || "").toLowerCase();
  const sourceHost = extractSourceFromUrl(raw.sourceUrl || "");
  const sourceCheck = sourceName + sourceUrl;

  // Inferenza base se i campi sono vuoti (Punto 2.2)  
  // Inferenza Regione da Source (più affidabile per le Confindustrie)
  let inferredRegion = "";
  if (sourceCheck.includes("lombard") || sourceCheck.includes("milano") || sourceCheck.includes("bergamo")) inferredRegion = "lombardia";
  else if (sourceCheck.includes("veneto") || sourceCheck.includes("venezia")) inferredRegion = "veneto";
  else if (sourceCheck.includes("piemonte") || sourceCheck.includes("cuneo")) inferredRegion = "piemonte";
  else if (sourceCheck.includes("marche") || sourceCheck.includes("ancona")) inferredRegion = "marche";
  else if (sourceCheck.includes("toscana") || sourceCheck.includes("toscany")) inferredRegion = "toscana";
  else if (sourceCheck.includes("friuli")) inferredRegion = "friuli-venezia-giulia";
  else if (sourceCheck.includes("emilia-romagna") || sourceCheck.includes("emilia")) inferredRegion = "emilia-romagna";
  else if (sourceCheck.includes("life") || sourceCheck.includes("european")) inferredRegion = "europa";
  
  if (!region && inferredRegion) region = inferredRegion;

  if (!sector) {  
    if (sourceCheck.includes("digit") || sourceCheck.includes("ict") || sourceCheck.includes("tech")) sector = "digitale";  
    else if (sourceCheck.includes("turis") || sourceCheck.includes("hospitality")) sector = "turismo";  
    else if (sourceCheck.includes("manif") || sourceCheck.includes("prod")) sector = "manifattura";  
    else if (sourceCheck.includes("transp") || sourceCheck.includes("logist")) sector = "trasporti";  
  }  

  if (!sector) sector = "generico";  
  if (!region) region = "italia";  

  clean.sector = normalizeValue(sector);  
  clean.region = normalizeValue(region);  
  clean.normalizedSector = clean.sector;  
  clean.normalizedRegion = clean.region;  

  // deadline normalizzata (usa la nuova utility)  
  const extractedDeadline = extractDeadline(raw.deadline || raw.description || raw.title);  
  if (extractedDeadline) {  
      clean.deadline = extractedDeadline;  
  } else if (raw.deadline) {  
    // Fallback sulla vecchia logica se la nuova estrazione fallisce  
    const d = new Date(raw.deadline);  
    clean.deadline = !isNaN(d) ? d.toISOString().split("T")[0] : (raw.deadline || "").toString().trim();  
  }  

  // PUNTO 2: Assicurare la fonte  
  clean.source = raw.source || raw.sourceName || extractSourceFromUrl(clean.url || raw.sourceUrl) || "Fonte non disponibile";  

  // 💡 NUOVI CAMPI STRUTTURATI (Modifica 1)  
  clean.fundingType = normalizeValue(raw.fundingType || "");  
  clean.amountHint = typeof raw.amountHint === "number" ? raw.amountHint : null;  
  clean.minMaxFunding = raw.minMaxFunding || "";   
  clean.fundingRate = raw.fundingRate || "";       
  clean.eligibleEntities = Array.isArray(raw.eligibleEntities) ? raw.eligibleEntities.map(normalizeValue) : [];  
  clean.requirements = Array.isArray(raw.requirements) ? raw.requirements.map(r => r.toString().trim()) : [];  
  clean.contactInfo = raw.contactInfo || {};  
  clean.relatedDocs = Array.isArray(raw.relatedDocs) ? raw.relatedDocs : [];  
  clean.aiSummary = raw.aiSummary || ""; // Aggiunto aiSummary  
  clean.fullText = raw.fullText || ""; // Aggiunto fullText per la KB  

  // metadati  
  if (raw.category) clean.category = normalizeValue(raw.category);  
  if (raw.area) clean.area = normalizeValue(raw.area);  
  clean.sourceName = (raw.sourceName || "").toString().trim();  
  clean.sourceUrl = (raw.sourceUrl || "").toString().trim();  

  clean.createdAt = FieldValue.serverTimestamp();  
  clean.createdAtLocal = new Date().toISOString();  

  // SOSTITUZIONE PUNTO 2: ID Determin. con GUID fallback
  // Preferisci un identificativo del feed (guid/id) se presente, altrimenti resta compatibile
  const guid = (raw.guid || raw.id || "").toString().trim();
  const baseIdStr = guid
    ? `${(raw.title||"").trim()}|${(raw.url||"").trim()}|${guid}`
    : `${(raw.title||"").trim()}|${(raw.url||"").trim()}`;
  clean.__id = crypto.createHash("md5").update(baseIdStr).digest("hex");
  // FINE SOSTITUZIONE PUNTO 2

  return clean;  
}  

function normalizeKnowledgeDoc(raw) {  
return {  
title: (raw.title || "").toString().trim(),  
content: (raw.content || "").toString().trim()  
};  
}  

/* -----------------------------------  
UTILS  
----------------------------------- */  
async function getCompany(companyId) {  
const snap = await db.collection("companies").doc(companyId).get();  
if (!snap.exists) return null;  
return normalizeCompany({ id: snap.id, ...snap.data() });  
}  

async function getKnowledgeFor(company) {  
const maxDocs = 3;  

let sectorText = "";  
if (company?.sector) {  
const sectorDocs = await db.collection("knowledge_sectors").doc(company.sector)  
.collection("docs").limit(maxDocs).get();  
sectorText = sectorDocs.docs.map(d => {  
const x = d.data() || {};  
return `- ${x.title || "Senza titolo"}: ${x.content || ""}`;  
}).join("\n");  
}  

let regionText = "";  
if (company?.region) {  
const regionDocs = await db.collection("knowledge_regions").doc(company.region)  
.collection("docs").limit(maxDocs).get();  
regionText = regionDocs.docs.map(d => {  
const x = d.data() || {};  
return `- ${x.title || "Senza titolo"}: ${x.content || ""}`;  
}).join("\n");  
}  

const kb = [  
sectorText ? `📚 Conoscenza Settore (${company.sector}):\n${sectorText}` : "",  
regionText ? `📍 Conoscenza Regione (${company.region}):\n${regionText}` : ""  
].filter(Boolean).join("\n\n");  

return kb || "(Nessuna conoscenza globale disponibile)";  
}  

async function saveMessage(companyId, { sender, type, text, title = "", url = "", opportunityId = "", meta = {}, matched = [], opportunityCount = 0 }) { 
    // Aggiunti matched e opportunityCount per la nuova logica di benvenuto
    const doc = {  
        sender,  
        type,  
        text,  
        title,  
        url,  
        opportunityId, 
        meta,  
        matched,
        opportunityCount,
        createdAt: FieldValue.serverTimestamp(),  
        createdAtLocal: new Date().toISOString()  
    };  
    await db.collection("companies").doc(companyId).collection("messages").add(doc);  
}  

function buildSystemPrompt(company, knowledge, oppBrief = "", oppFocusDetails = "") {  
return [  
    // PUNTO 4: Prompt dell'agente più consulenziale  
    `Sei "AIDIT", l’agente AI che aiuta le aziende locali a crescere.`,  
    `⚠️ Non chiamarti mai NextCollab. Usa solo "AIDIT".`,  
    `Rispondi con istruzioni pratiche, sintetiche e verificabili.`,  
    `Quando parli di un bando, includi (se disponibili): requisiti, documenti richiesti, scadenze, intensità aiuto/percentuali, importi min/max, modalità di candidatura, tempistiche di istruttoria, errori frequenti da evitare.`,  
    `Se una data o un dettaglio non risulta presente nei testi, dillo chiaramente e proponi il prossimo passo concreto (es: contattare sportello X, scaricare allegato Y).`,  
    `Dati aziendali: nome="${company?.name}", settore="${company?.sector}", regione="${company?.region}", size="${company?.size}".`,  
    `Conoscenza globale (settore/territorio):\n${knowledge}`,  
    oppBrief ? `Opportunità già segnalate a questa azienda:\n${oppBrief}` : '',  
    oppFocusDetails ? oppFocusDetails : ''  
  ].filter(Boolean).join("\n");  
}  

/* -----------------------------------  
FUZZY MATCHING HELPERS  
----------------------------------- */  
function levenshtein(a, b) {  
  const m = [];  
  if (!(a && b)) return 999;  
  for (let i = 0; i <= b.length; i++) m[i] = [i];  
  for (let j = 0; j <= a.length; j++) m[0][j] = j;  
  for (let i = 1; i <= b.length; i++) {  
    for (let j = 1; j <= a.length; j++) {  
      m[i][j] = b.charAt(i - 1) === a.charAt(j - 1)  
        ? m[i - 1][j - 1]  
        : Math.min(m[i - 1][j - 1] + 1, m[i][j - 1] + 1, m[i - 1][j] + 1);  
    }  
  }  
  return m[b.length][a.length];  
}  

function isSimilar(a, b) {  
  if (!a || !b) return false;  
  if (a === b) return true;  
  const dist = levenshtein(a, b);  
  const threshold = Math.floor(Math.max(a.length, b.length) * 0.3);  
  return dist <= threshold;  
}  

/* -----------------------------------  
KNOWLEDGE BASE (PUNTO 5)  
----------------------------------- */  
async function embedText(text){  
  const client = await getOpenAI();  
  if (!client) return null;  
  const r = await client.embeddings.create({  
    model: "text-embedding-3-small",  
    input: text  
  });  
  return r.data?.[0]?.embedding || null;  
}  
function chunkText(txt, maxLen=1400){  
  const sents = txt.split(/(?<=\.)\s+/);  
  const out = [];  
  let buf = "";  
  for (const s of sents){  
    if ((buf + " " + s).length > maxLen){  
      if (buf.trim()) out.push(buf.trim());  
      buf = s;  
    } else {  
      buf += (buf ? " " : "") + s;  
    }  
  }  
  if (buf.trim()) out.push(buf.trim());  
  return out.slice(0, 60); // massimo 60 pezzi  
}  
async function upsertOpportunityKnowledge(oppId, fullText){  
  if (!fullText || fullText.length < 200) return { created: 0 };  
  const chunks = chunkText(fullText);  
  const col = db.collection("knowledge_opps").doc(oppId).collection("chunks");  

  // se già presente, non duplicare  
  const snap = await col.limit(1).get();  
  if (!snap.empty) return { created: 0 };  

  let created = 0;  
  for (let i=0;i<chunks.length;i++){  
    const text = chunks[i];  
    const embedding = await embedText(text);  
    if (!embedding) break;  
    await col.doc(String(i).padStart(4,"0")).set({  
      chunkIndex: i,  
      text,  
      embedding,  
      createdAt: new Date().toISOString()  
    });  
    created++;  
  }  
  await db.collection("opportunities").doc(oppId).set({ hasKb: created>0 }, { merge:true });  
  return { created };  
}  
function cosineSim(a, b){  
  let dot=0, na=0, nb=0;  
  for (let i=0;i<a.length;i++){  
    const x=a[i], y=b[i];  
    dot+=x*y; na+=x*x; nb+=y*y;  
  }  
  return dot / (Math.sqrt(na)*Math.sqrt(nb) + 1e-8);  
}  
async function retrieveTopChunks(oppId, query, k=6){  
  const qEmb = await embedText(query);  
  if (!qEmb) return [];  
  const col = db.collection("knowledge_opps").doc(oppId).collection("chunks");  
  const snap = await col.get();  
  const scored = [];  
  snap.forEach(d=>{  
    const x = d.data();  
    if (Array.isArray(x.embedding)) {  
      const score = cosineSim(qEmb, x.embedding);  
      scored.push({ text:x.text, score });  
    }  
  });  
  scored.sort((a,b)=>b.score - a.score);  
  return scored.slice(0, k);  
}  


/* -----------------------------------  
KNOWLEDGE DEMO  
----------------------------------- */  
async function upsertKnowledgeDoc(collectionRoot, key, docData) {  
const clean = normalizeKnowledgeDoc(docData);  
if (!clean.title) return;  

const base = clean.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");  
const short = crypto.createHash("md5").update(clean.title).digest("hex").slice(0, 6);  
const docId = `${base}-${short}`;  

const ref = db.collection(collectionRoot).doc(key).collection("docs").doc(docId);  
await ref.set(clean, { merge: true });  
}  

app.get("/addKnowledgeDemo", async (req, res) => {  
try {  
const sector = normalizeValue(req.query.sector || "digitale");  
const region = normalizeValue(req.query.region || "veneto");  

const sectorDocs = [  
{ title: "Voucher per la digitalizzazione delle PMI", content: "Contributi a fondo perduto fino al 50% su software, consulenza, formazione." },  
{ title: "Cybersecurity di base", content: "Adozione di backup automatici, MFA, e formazione periodica del personale." }  
];  

const regionDocs = [  
{ title: `Sportelli unici – Regione ${region}`, content: "Gli sportelli SUAP forniscono assistenza su bandi e pratiche amministrative." },  
{ title: "Tempistiche tipiche bandi regionali", content: "Fase di apertura 30-60 gg; erogazione contributo entro 90-180 gg dalla chiusura." }  
];  

for (const d of sectorDocs) await upsertKnowledgeDoc("knowledge_sectors", sector, d);  
for (const d of regionDocs) await upsertKnowledgeDoc("knowledge_regions", region, d);  

res.json({ success: true, message: "Knowledge demo inserita 👍", sector, region });  
} catch (err) {  
console.error("Errore addKnowledgeDemo:", err);  
res.status(500).json({ success: false, message: "Errore addKnowledgeDemo" });  
}  
});  

/* -----------------------------------  
OPPORTUNITÀ (ID deterministico)  
----------------------------------- */  
function opportunityDeterministicId(clean) {  
// Ora usiamo l'hash MD5 del titolo + url  
return clean.__id;  
}  

async function upsertOpportunity(raw) {  
  const clean = normalizeOpportunity(raw);  
  const id = clean.__id; // Uso l'ID calcolato in normalizeOpportunity (PUNTO 4)  
  const ref = db.collection("opportunities").doc(id);  
  const snap = await ref.get();  

  // PUNTO 4: Log espliciti
  if (!snap.exists) {  
    console.log("➕ Nuova opportunity:", clean.title, id);
    // Inizializza con hasKb: false  
    await ref.set({ ...clean, __id: id, hasKb: false }, { merge: false });  

    // CREA KB se c'è fullText (ottenuto dal crawler/pdf)  
    const fullText = (clean.fullText || "").trim(); // Usa clean.fullText  
    if (fullText.length > 200) {  
      await upsertOpportunityKnowledge(id, fullText);  
    }  
    return { created: true, id };  
  } else {  
    console.log("⚠️ Già presente (update merge):", clean.title, id);
    // Aggiorna  
    await ref.set({ ...clean, __id: id }, { merge: true });  
    return { created: false, id };  
  }
  // FINE PUNTO 4
}  

/* -----------------------------------  
MATCHING & MESSAGGI  
----------------------------------- */  
function isExpired(deadlineISO) {  
if (!deadlineISO || deadlineISO === "n.d.") return false; // Modificato: non filtrare "n.d."
const today = new Date();  
const end = new Date(deadlineISO + "T23:59:59Z"); // fine giornata deadline in UTC  
return today > end;  
}  

function inQuietHours(date = new Date()) {  
const h = date.getHours();  
return h >= QUIET_START || h < QUIET_END;  
}  

// --- SOSTITUZIONE PUNTO 3.1: Logica di Matching Robusta ---

const NEIGHBORS = {
  lombardia: ["piemonte","trentino","veneto","emilia-romagna"],
  piemonte: ["valle-d-aosta","lombardia","liguria"],
  veneto: ["lombardia","trentino","friuli-venezia-giulia","emilia-romagna"],
  trentino: ["veneto","lombardia"],
  "emilia-romagna": ["lombardia","veneto","toscana","liguria","marche"],
  toscana: ["liguria","emilia-romagna","marche","umbria","lazio"],
  liguria: ["piemonte","lombardia","toscana"],
  marche: ["emilia-romagna","toscana","umbria","abruzzo"],
  umbria: ["toscana","marche","lazio"],
  lazio: ["toscana","umbria","abruzzo","molise","campania"],
  abruzzo: ["marche","lazio","molise"],
  molise: ["abruzzo","lazio","campania","puglia"],
  campania: ["lazio","molise","puglia","basilicata"],
  puglia: ["molise","campania","basilicata"],
  basilicata: ["puglia","campania","calabria"],
  calabria: ["basilicata","sicilia"],
  sicilia: ["calabria"],
  sardegna: [],
  "friuli-venezia-giulia": ["veneto"]
};

function regionTier(companyRegion, oppRegion){
  if (!oppRegion) return 0;
  if (oppRegion === companyRegion) return 3;            // locale
  if (oppRegion === "italia" || oppRegion === "europa") return 2; // nazionale/EU
  if (NEIGHBORS[companyRegion]?.includes(oppRegion)) return 1;     // confinante
  return 0; // fuori area
}

function sectorTier(companySector, oppSector){
  if (!oppSector || oppSector === "generico") return 1; // generico = ok ma debole
  if (oppSector === companySector) return 3;            // match pieno
  if (isSimilar(oppSector, companySector)) return 2;    // fuzzy (es. "digitale" vs "ict")
  return 0; // altro settore
}

function computeMatchScore(company, opp){
  const cr = normalizeValue(company.region);
  const cs = normalizeValue(company.sector);
  const or = normalizeValue(opp.region);
  const os = normalizeValue(opp.sector);

  const r = regionTier(cr, or);
  const s = sectorTier(cs, os);

  // punteggio (pesiamo di più la regione)
  const score = (r*10) + (s*5);

  return { rTier: r, sTier: s, score };
}

// matchOpportunities resta per compatibilità, ma implementa la nuova policy di base
async function matchOpportunities(company, opportunity) {
  const companySector = normalizeValue(company.sector);
  const companyRegion = normalizeValue(company.region); // ✅ FIX BUG (Punto 1)
  const oppSector = normalizeValue(opportunity.sector);
  const oppRegion  = normalizeValue(opportunity.region);

  // scarta scadute
  if (isExpired(opportunity.deadline)) return false;

  const r = regionTier(companyRegion, oppRegion);
  const s = sectorTier(companySector, oppSector);

  if (s === 0) return false;                 // settore sbagliato
  if (r === 3) return true;                  // stessa regione (Tier 3)
  if (r === 2) return true;                  // nazionale/EU (Tier 2)
  return false;                              // ignora confinanti e fuori area
}

// NUOVA FUNZIONE (Punto 3.2): Selezione opportunità con logica di ranking e fallback
async function selectForCompany(company, allOpps, MIN_LOCAL = 5) {
  const cr = normalizeValue(company.region);
  const cs = normalizeValue(company.sector);

  const bucketLocal = [];
  const bucketNational = [];
  const bucketNeighbor = [];

  for (const opp of allOpps) {
    if (isExpired(opp.deadline)) continue;

    const or = normalizeValue(opp.region);
    const os = normalizeValue(opp.sector);
    const r = regionTier(cr, or);
    const s = sectorTier(cs, os);

    if (s === 0) continue; // settore sbagliato

    const item = { opp, r, s };

    if (r === 3) bucketLocal.push(item);
    else if (r === 2) bucketNational.push(item);
    else if (r === 1 && s >= 2) bucketNeighbor.push(item); // confinanti solo se settore forte (sTier >= 2)
  }

  const byRank = arr =>
    arr.sort((a,b) => {
      // ordina: r desc, deadline asc (n.d. in fondo), poi s desc
      const rdiff = b.r - a.r;
      if (rdiff !== 0) return rdiff;

      // Sposta 'n.d.' in fondo
      const da = a.opp.deadline === "n.d." ? "9999-12-31" : a.opp.deadline || "9999-12-31";
      const db = b.opp.deadline === "n.d." ? "9999-12-31" : b.opp.deadline || "9999-12-31";
      if (da < db) return -1; if (da > db) return 1;

      return b.s - a.s; // Secondario: Tier Settore (il migliore prima)
    }).map(x => x.opp);

  const local = byRank(bucketLocal);
  if (local.length >= MIN_LOCAL) return local;

  const national = byRank(bucketNational);
  const combined = [...local, ...national];
  if (combined.length >= MIN_LOCAL) return combined;

  const neighbor = byRank(bucketNeighbor);
  return [...combined, ...neighbor];
}

// --- FINE SOSTITUZIONE PUNTO 3.1 ---

function buildMessagePayload(kind, opp) {  
// kind: "initial" | "mid" | "final" | "welcome_batch"  
const baseTitle =  
kind === "initial" ? `📢 ${opp.title}` :  
kind === "mid" ? `⏳ Promemoria: ${opp.title}` :  
kind === "final" ? `🚨 Ultime ore: ${opp.title}` :  
`📊 Hai opportunità attive`; // Titolo generico per welcome_batch  

const metaBits = [];  
if (opp.category) metaBits.push(`Categoria: ${opp.category}`);  
if (opp.sector) metaBits.push(`Settore: ${opp.sector}`);  
if (opp.area || opp.region) metaBits.push(`Area: ${opp.area || opp.region}`);  
if (opp.sourceName || opp.source) metaBits.push(`Fonte: ${opp.sourceName || opp.source}`); // Usa source o sourceName  

const footer = opp.url ? `🔗 Link: ${opp.url}` : (opp.sourceUrl ? `🔗 Link: ${opp.sourceUrl}` : "");  
const intro =  
kind === "initial" ? `Nuova opportunità per la tua azienda: ${opp.title}` :  
kind === "mid" ? `Ti ricordiamo il bando già segnalato: ${opp.title}` :  
kind === "final" ? `Ultimo promemoria prima della chiusura del bando: ${opp.title}` :  
`Benvenuto in AIDIT! Abbiamo trovato opportunità per il tuo settore/territorio. Controlla il dettaglio!`; // Intro generica per welcome_batch  

const deadlineLine = opp.deadline ? `Scadenza: ${opp.deadline}` : "";  

return {  
title: baseTitle,  
text: [intro, opp.description || "", deadlineLine, metaBits.join(" — "), footer]  
.filter(Boolean).join(" — "),  
url: opp.url || opp.sourceUrl || "",  
meta: {  
category: opp.category || "",  
sector: opp.sector || "",  
area: opp.area || opp.region || "",  
sourceName: opp.sourceName || opp.source || "", // Usa source o sourceName  
sourceUrl: opp.sourceUrl || "",  
aiSummary: opp.aiSummary || "", // Inserito aiSummary nel meta per il frontend  
kind  
}  
};  
}  

async function sendOpportunityMessage(kind, company, opportunity) {  
// blocco notturno  
if (inQuietHours()) return;  
// non inviare se scaduta  
if (isExpired(opportunity.deadline)) return;  

const payload = buildMessagePayload(kind, opportunity);  

// Modifica 2: Aggiunto opportunityId a saveMessage  
await saveMessage(company.id, {  
  sender: "system",  
  type: "opportunity",  
  title: payload.title,  
  text: payload.text,  
  url: payload.url,  
  opportunityId: opportunity.__id || opportunity.id || "",  
  meta: payload.meta  
});  
}  

/* Stato per-azienda/per-bando:  
companies/{companyId}/opportunity_status/{oppId}  
{  
firstNotifiedAt: ISO | null,  
midReminderSentAt: ISO | null,  
finalReminderSentAt: ISO | null,  
midPlannedAt: ISO | null,  
finalPlannedAt: ISO | null  
}  
*/  
function computeReminderPlan(deadlineISO, firstISO) {  
const first = new Date(firstISO);  
const deadline = new Date(deadlineISO + "T23:59:59Z");  
const midMillis = first.getTime() + (deadline.getTime() - first.getTime()) / 2;  
const finalMillis = deadline.getTime() - FINAL_REMINDER_LEAD_HOURS * 3600 * 1000;  

return {  
midPlannedAt: new Date(midMillis).toISOString(),  
finalPlannedAt: new Date(finalMillis).toISOString()  
};  
}  

function isWithinWindow(targetISO, now = new Date()) {  
if (!targetISO) return false;  
const t = new Date(targetISO).getTime();  
const n = now.getTime();  
const window = REMINDER_WINDOW_MINUTES * 60 * 1000;  
return n >= (t - window) && n <= (t + window);  
}  

/* -----------------------------------  
REMINDER ENGINE  
----------------------------------- */  
async function processRemindersForCompany(company, opportunity, now = new Date()) {  
// non fare nulla se scaduto  
if (isExpired(opportunity.deadline)) return;  

const oppId = opportunity.__id || opportunity.id || opportunity._id || opportunity.hash;  
const statusRef = db.collection("companies").doc(company.id)  
.collection("opportunity_status").doc(oppId);  
const statusSnap = await statusRef.get();  
if (!statusSnap.exists) return; // nessuna notifica iniziale ancora  
const status = statusSnap.data() || {};  
const nowISO = now.toISOString();  

// Se non abbiamo pianificazioni ma esiste deadline, calcolale  
if (opportunity.deadline && opportunity.deadline !== "n.d." && (!status.midPlannedAt || !status.finalPlannedAt) && status.firstNotifiedAt) { // Modificato: controlla "n.d."
const plan = computeReminderPlan(opportunity.deadline, status.firstNotifiedAt);  
const midPlannedAt = plan.midPlannedAt;  
const finalPlannedAt = plan.finalPlannedAt;  
await statusRef.set({ midPlannedAt, finalPlannedAt }, { merge: true });  
}  

// MID  
if (!status.midReminderSentAt && status.midPlannedAt && isWithinWindow(status.midPlannedAt, now)) {  
await sendOpportunityMessage("mid", company, opportunity);  
await statusRef.set({ midReminderSentAt: nowISO }, { merge: true });  
}  

// FINAL  
if (!status.finalReminderSentAt && status.finalPlannedAt && isWithinWindow(status.finalPlannedAt, now)) {  
await sendOpportunityMessage("final", company, opportunity);  
await statusRef.set({ finalReminderSentAt: nowISO }, { merge: true });  
}  
}  

/* -----------------------------------  
CRAWLER (rss | json_api | html_list | custom)  
----------------------------------- */  
const KEYWORDS = [  
  "bando","avviso","contributo","incentivo","agevolazione","finanziamento",  
  "call for","misura","voucher","fondi","fondimpresa","fondirigenti","fesr","pnrr","fsc"  
];  
const MONTHS_IT = [  
"gennaio","febbraio","marzo","aprile","maggio","giugno",  
"luglio","agosto","settembre","ottobre","novembre","dicembre"  
];  

const RE_DATE = [  
  /\b(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})\b/ig,  
  /\b(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})\b/ig,  
  new RegExp(String.raw`\b(\d{1,2})\s+(${MONTHS_IT.join("|")}|gen|feb|mar|apr|mag|giu|lug|ago|set|sett|ott|nov|dic)\.?\s+(\d{4})\b`, "ig"),  
];  
const RE_EUR = /\b(?:€\s*|euro\s*)?([\d\.]{1,3}(?:\.\d{3})*(?:,\d{1,2})|\d+(?:,\d{1,2})?)\s*(?:€|euro)?\b/ig;  
// Helpers per Polite Crawling  
const lastHitByHost = new Map();  
const PER_HOST_DELAY_MS = 1000;  
function sleep(ms){ return new Promise(r=>setTimeout(r,ms)); }  
function hostFrom(url){ try { return new URL(url).host; } catch { return ""; } }  
async function politeFetch(url, opts) {  
  const h = hostFrom(url);  
  const last = lastHitByHost.get(h) || 0;  
  const wait = Math.max(0, PER_HOST_DELAY_MS - (Date.now() - last));  
  if (wait) await sleep(wait);  
  lastHitByHost.set(h, Date.now());  
  return axios.get(url, opts);  
}  
function canonicalUrl(u){  
  try {  
    const x = new URL(u);  
    x.hash = "";  
    ["utm_source","utm_medium","utm_campaign","utm_term","utm_content","gclid","fbclid"].forEach(p=>x.searchParams.delete(p));  
    return x.href;  
  } catch { return u; }  
}  

function extractDeadlineFromText(txt) {  
if (!txt) return null;  
const lower = txt.toLowerCase();  
const re = new RegExp(String.raw`(\b\d{1,2})\s+(${MONTHS_IT.join("|")})(?:\s+(\d{4}))?`, "i");  
const m = lower.match(re);  
if (!m) return null;  
const day = parseInt(m[1], 10);  
const monthIndex = MONTHS_IT.indexOf(m[2]);  
if (day < 1 || day > 31 || monthIndex < 0) return null;  
const year = m[3] ? parseInt(m[3], 10) : (new Date()).getFullYear();  
const iso = new Date(Date.UTC(year, monthIndex, day)).toISOString().split("T")[0];  
return iso;  
}  

function isLikelyNavigation(href = "", text = "") {  
  const t = (text || "").toLowerCase();  
  const h = (href || "").toLowerCase();  
  const navWords = [  
    "login","iscriv","cookie","privacy","contatti",  
    "facebook","twitter","instagram","linkedin","youtube",  
    "mailto","javascript:","#content","salta ai contenuti",  
    "home","chi siamo","società","continua","leggi","about"  
  ];  
  if (t.length < 15) return true;  
  return navWords.some(w => t.includes(w) || h.includes(w));  
}  
function hasKeyword(s = "") {  
const x = s.toLowerCase();  
return KEYWORDS.some(k => x.includes(k));  
}  
function passesFilter(blob, noFilter) {  
return noFilter ? true : hasKeyword(blob);  
}  
function completeUrl(url, base) {  
try {  
if (!url) return "";  
if (url.startsWith("http")) return canonicalUrl(url);  
return canonicalUrl(new URL(url, base).href);  
} catch (_) {  
return url || "";  
}  
}  

/* ----- Parser RSS / ATOM ----- */  
async function parseRSS(source, opts={}) {  
try {  
const res = await axios.get(source.url, { timeout: 20000 });  
const parser = new XMLParser({ ignoreAttributes: false });  
const feed = parser.parse(res.data);  

// Estraggo gli item (compatibilità RSS/Atom)  
const items = feed?.rss?.channel?.item || feed?.feed?.entry || [];  
console.log("DEBUG parseRSS items trovati:", items.length);  

// SOSTITUZIONE PUNTO 1: Canonicalizza URL e prende GUID
return items.map((it) => {
  const title = it.title || it["title"]?.["#text"] || "Senza titolo";
  const rawLink = it.link?.["@_href"] || it.link || "";
  const link = completeUrl(rawLink, source.url);
  const desc = it.description || it.summary || "";
  const deadline = it.pubDate || it.updated || null;
  const guid = (it.guid?.["#text"] || it.guid || it.id || "").toString();

  return {
    source: source.name,
    sourceId: source.id,
    title: String(title).trim(),
    url: link,
    description: String(desc).trim(),
    deadline: deadline ? new Date(deadline).toISOString().slice(0, 10) : "n.d.",
    sector: source.sector_hint || "",
    region: source.region || "italia",
    raw: it,
    guid
  };
});
// FINE SOSTITUZIONE PUNTO 1
} catch (e) {  
console.error("parseRSS error", e);  
return [];  
}  
}  

/* ----- Parser JSON API ----- */  
function pick(obj, keys) {  
for (const k of keys) {  
if (obj && obj[k] != null && obj[k] !== "") return obj[k];  
}  
return "";  
}  
function flattenArrayCandidates(json) {  
if (Array.isArray(json)) return json;  
const candidates = ["items","results","data","entries","records","list","content","documents","hits"];  
for (const k of candidates) {  
const v = json?.[k];  
if (Array.isArray(v)) return v;  
}  
for (const k of Object.keys(json || {})) {  
if (Array.isArray(json[k])) return json[k];  
}  
return [];  
}  
async function parseJSON(source, { noFilter = false } = {}) {  
const out = [];  
const { data } = await axios.get(source.url, HTTP_OPTS_JSON);  
const arr = flattenArrayCandidates(data);  

for (const item of arr) {  
const title = (pick(item, ["title","titolo","name","denominazione","subject"]) || "").toString().trim();  
const description = (pick(item, ["description","descrizione","abstract","summary","testo"]) || "").toString().trim();  
const linkRaw = pick(item, ["link","url","href","permalink"]);  
const url = completeUrl((linkRaw || "").toString().trim(), source.url);  
if (!title || !url) continue;  

const blob = `${title} ${description} ${url}`;  
if (!passesFilter(blob, noFilter)) continue;  

let deadline = pick(item, ["deadline","scadenza","due_date","endDate","data_scadenza"]) || "";  
if (!deadline) deadline = extractDeadlineFromText(`${title} ${description}`) || "";  

out.push({  
title,  
description,  
url,  
sector: source.sector_hint || "",  
region: source.region || "",  
deadline: deadline || null,  
category: source.category || "",  
area: source.area || "",  
sourceName: source.name || "",  
sourceUrl: source.url || ""  
});  
}  
return out;  
}  

// Nuove funzioni helper per estrazione avanzata  
function extractMainText(html, baseUrl=""){  
  const $ = cheerio.load(html);  
  ["header","nav","aside","footer",".sidebar",".menu",".breadcrumb",".share",".cookie",".newsletter",".social"]  
    .forEach(sel => $(sel).remove());  
  const ogTitle = $('meta[property="og:title"]').attr('content') || $('title').text() || "";  
  const ogDesc = $('meta[name="description"]').attr('content') || "";  
  const main = $('main, article, .post, .entry, .content, .contenuto').first();  
  const txt = (main.length ? main.text() : $('body').text())  
    .replace(/\s+/g," ")  
    .trim();  
  return {  
    title: ogTitle.trim(),  
    description: (ogDesc || txt.slice(0, 1400)).trim(),  
    fulltext: txt,  
    links: $('a').map((_,a)=>({ text: $(a).text().replace(/\s+/g," ").trim(), href: completeUrl($(a).attr('href')||"", baseUrl) })).get()  
  };  
}  
function extractDates(text){  
  const found = new Set();  
  const MONTHS_IT_SHORT = ["gen","feb","mar","apr","mag","giu","lug","ago","set","sett","ott","nov","dic"];  
    
  const toISODate = (day, month, year) => {  
      const mIdx = isNaN(month) ? (  
          (()=> {  
              const s = month.toLowerCase().replace(".","");  
              const long = MONTHS_IT.indexOf(s);  
              if (long>=0) return long;  
              const map = { gen:0,feb:1,mar:2,apr:3,mag:4,giu:5,lug:6,ago:7,set:8,sett:8,ott:9,nov:10,dic:11 };  
              return map[s] ?? -1;  
          })()  
      ) : (Number(month)-1);  
      const y = Number(year) < 100 ? 2000+Number(year) : Number(year);  
      if (mIdx<0) return null;  
      const d = new Date(Date.UTC(y, mIdx, Number(day)));  
      return isNaN(d.getTime()) ? null : d.toISOString().slice(0,10);  
  }  

  for (const re of RE_DATE) {  
    let m; re.lastIndex = 0;  
    while ((m = re.exec(text)) !== null) {  
      let iso = null;  
      if (re === RE_DATE[0] || re === RE_DATE[1]) {  
        if (m[3] && (m[3].length === 4 || m[3].length === 2)) {  
              iso = toISODate(m[1], m[2], m[3]);  
        }  
      } else {  
        if (m.length >= 4) {  
          const day = isNaN(m[1]) ? m[2] : m[1];  
          const month = isNaN(m[1]) ? m[1] : m[2];  
          const year = m[3];  
          iso = toISODate(day, month, year);  
        }  
      }  
        
      if (iso) found.add(iso);  
    }  
  }  
  return Array.from(found).sort();  
}  
function extractAmountsEUR(text){  
  const out = [];  
  let m; RE_EUR.lastIndex = 0;  
  while ((m = RE_EUR.exec(text)) !== null) {  
    const raw = (m[1]||"").replace(/\./g,"").replace(",",".");  
    const val = parseFloat(raw);  
    if (!isNaN(val)) out.push(val);  
  }  
  return out.sort((a,b)=>b-a);  
}  
function extractRegionFromText(t){  
  const map = {  
    "lombardia":["lombardia","lombardy","milano","brescia","bergamo","monza","pavia","como","varese","lecco","sondrio","mantova","cremona","lodi"],  
    "marche":["marche","ancona","pesaro","urbino","macerta","fermo","ascoli"],  
    "piemonte":["piemonte","torino","cuneo","novara","asti","alessandria","vercelli","biella","verbano"],  
    "veneto":["veneto","venice","venezia","verona","vicenza","padova","treviso","rovigo","belluno"],  
    "trentino":["trentino","alto adige","bolzano","trento","sudtirol","alto-adige"]  
  };  
  const L = t.toLowerCase();  
  for (const [reg, kws] of Object.entries(map)) {  
    if (kws.some(k => L.includes(k))) return reg;  
  }  
  return "";  
}  
function extractSectorFromText(t){  
  const pairs = [  
    ["digitale", ["digitale","ict","it","software","cyber","ai","cloud","e-commerce","innovazione","industry 4.0","iot"]],  
    ["manifattura", ["manifattur","fabbrica","meccanica","produzion","stampaggio","automazione"]],  
    ["turismo", ["turismo","ospitalità","hospitality","albergh","ristoraz","b&b","accoglienza"]],  
    ["trasporti", ["trasport","logistica","spedizion","shipping","mobilità","autotrasporto","portuale"]]  
  ];  
  const L = t.toLowerCase();  
  for (const [sec, kws] of pairs) {  
    if (kws.some(k => L.includes(k))) return sec;  
  }  
  return "";  
}  
function pageTitleFromUrl(u){  
  try {  
    const { pathname, host } = new URL(u);  
    const last = pathname.split("/").filter(Boolean).pop() || host;  
    return decodeURIComponent(last.replace(/[-_]+/g," ")).trim();  
  } catch { return u; }  
}  

// FIX DEPLOY: Dynamic import of pdf-parse  
async function extractPdfText(buffer){  
  try {  
    // FIX: Importazione Dinamica  
    const { default: pdfParse } = await import('pdf-parse');  
    // @ts-ignore  
    const data = await pdfParse(buffer);  
    return (data.text || "").replace(/\s+/g," ").trim();  
  } catch (e) {  
    console.warn("pdf-parse failed:", e?.message || e);  
    return "";  
  }  
}  
function isPdfUrl(u=""){ return /\.pdf($|\?)/i.test(u); }  
async function fetchPdfBuffer(url){  
  const res = await politeFetch(url, HTTP_OPTS_BINARY);  
  return Buffer.from(res.data);  
}  
function fileTitleFromUrl(u){  
  try {  
    const { pathname } = new URL(u);  
    const last = pathname.split("/").filter(Boolean).pop() || "Documento";  
    return decodeURIComponent(last.replace(/[-_]+/g," ")).replace(/\.pdf$/i,"").trim();  
  } catch { return "Documento"; }  
}  
async function extractOpportunityFromPdf({ url, source }){  
  const canon = canonicalUrl(url);  
  try {  
    const buf = await fetchPdfBuffer(canon);  
    const fullText = (await extractPdfText(buf)).slice(0, 120000); // Aumento a 120k  
    const title = fileTitleFromUrl(canon) || "Documento PDF";  
    const description = fullText.slice(0, 1400);  

    // scadenza (semplice ricerca date nel testo)  
    const dates = extractDates(fullText);  
    const deadline = dates.length ? dates.sort().reverse()[0] : null;  

    return {  
      title,  
      description: cleanDescription(description), // Pulisci la descrizione estratta  
      url: canon,  
      deadline,  
      sector: "generico",  
      region: "italia",  
      category: "pdf",  
      sourceName: source.name || "",  
      sourceUrl: source.url || "",  
      amountHint: null,  
      fullText // serve per la knowledge base  
    };  
  } catch (e) {  
      console.warn(`Error processing PDF at ${url}: ${e.message}`);  
      return null;  
  }  
}  

async function extractOpportunityFromDetail({ url, html, source }) {  
  const canon = canonicalUrl(url);  
  const { title, description, fulltext } = extractMainText(html, canon);  
    
  const fullText = fulltext; // FIX 1.1: Unifica il nome del campo (Problema A)  
  const textForNLP = `${title}\n\n${description}\n\n${fullText}`.slice(0, 20000); // Usa fullText  
    
  // Regole deterministiche  
  const dates = extractDates(textForNLP);  
  const amounts = extractAmountsEUR(textForNLP);  
  const deadline = dates.length ? dates.sort().reverse()[0] : null;  
  let region = normalizeValue(source.region || extractRegionFromText(textForNLP));  
  let sector = normalizeValue(source.sector_hint || extractSectorFromText(textForNLP));  
  const category = source.category ? normalizeValue(source.category) : "";  

  // Arricchimento (facoltativo) con OpenAI  
  const client = await getOpenAI(); // USATO getOpenAI()  
  if (client) {  
    try {  
      const sys = `Sei un estrattore di campi per bandi. Rispondi in JSON compatto con campi:  
{ "title": string, "summary": string, "deadline": "YYYY-MM-DD" | "", "sector": "", "region": "", "category": "", "amount_hint": number | null }.  
Regole:  
- "deadline": se incertezza, lascia stringa vuota. Deve essere una scadenza, non data di pubblicazione.  
- "sector"/"region": usa tassonomia semplice: sector ∈ {digitale, manifattura, turismo, trasporti, generico, ""}; region ∈ {lombardia, veneto, piemonte, trentino, marche, italia, ""}.  
- "amount_hint": cifra singola in euro (numero), se citate molte soglie prendi la più alta.`;  
      const user = `URL: ${canon}  
SOURCE: ${source.name || ""}  
TESTO:${textForNLP}`.slice(0, 18000);  

      const cmp = await client.chat.completions.create({ // USATO client  
        model: "gpt-4o-mini",  
        messages:[{role:"system", content: sys},{role:"user", content: user}],  
        temperature: 0.2  
      });  
      const raw = (cmp.choices?.[0]?.message?.content || "{}").trim();  
      const parsed = JSON.parse(raw);  

      if (parsed.title) parsed.title = String(parsed.title).trim();  
      if (parsed.summary) parsed.summary = String(parsed.summary).trim();  
      if (parsed.deadline) {  
        const d = new Date(parsed.deadline);  
        if (!isNaN(d)) parsed.deadline = d.toISOString().slice(0,10);  
        else parsed.deadline = "";  
      }  

      // Merge con fallback deterministico  
      const finalTitle = parsed.title || title || pageTitleFromUrl(canon);  
      const finalDesc  = parsed.summary || description || (fullText || "").slice(0, 1400); // Usa fullText  
      const finalDeadline = parsed.deadline || deadline || null;  
      region = normalizeValue(parsed.region || region || "");  
      sector = normalizeValue(parsed.sector || sector || "");  
      const amount = typeof parsed.amount_hint === "number" ? parsed.amount_hint : (amounts[0] || null);  

      // Costruisci opportunità normalizzata  
      return {  
        title: finalTitle,  
        description: cleanDescription(finalDesc), // Usa cleanDescription per la descrizione finale  
        url: canon,  
        deadline: finalDeadline,  
        sector,  
        region,  
        category,  
        sourceName: source.name || "",  
        sourceUrl: source.url || "",  
        amountHint: amount,  
        fullText: fullText // Usa fullText  
      };  
    } catch (e) {  
      console.warn("OpenAI enrich failed, using regex-only:", e?.message || e);  
      // Fallback puro  
      return {  
        title: title || pageTitleFromUrl(canon),  
        description: cleanDescription(description || (fullText || "").slice(0, 1400)), // Usa fullText e cleanDescription  
        url: canon,  
        deadline,  
        sector,  
        region,  
        category,  
        sourceName: source.name || "",  
        sourceUrl: source.url || "",  
        amountHint: amounts[0] || null,  
        fullText: fullText // Usa fullText  
      };  
    }  
  } else {  
    // Nessun OpenAI → solo regole deterministiche  
    return {  
      title: title || pageTitleFromUrl(canon),  
      description: cleanDescription(description || (fullText || "").slice(0, 1400)), // Usa fullText e cleanDescription  
      url: canon,  
      deadline,  
      sector,  
      region,  
      category,  
      sourceName: source.name || "",  
      sourceUrl: source.url || "",  
      amountHint: amounts[0] || null,  
      fullText: fullText // Usa fullText  
    };  
  }  
}  

/* ----- Parser HTML “lista link” ----- */  
async function parseHTMLList(source, { noFilter = false } = {}) {  
  const out = [];  
  const res = await politeFetch(source.url, HTTP_OPTS_TEXT);  
  const { title: pageTitle, description: pageDesc, fulltext, links } = extractMainText(res.data, source.url);  

  // 1) Se la pagina stessa è già un "dettaglio" con keyword, considerala  
  const blobSelf = `${pageTitle} ${pageDesc} ${source.url}`;  
  const selfHasKW = KEYWORDS.some(k => blobSelf.toLowerCase().includes(k));  
  if (selfHasKW && passesFilter(blobSelf, noFilter)) {  
    const op = await extractOpportunityFromDetail({ url: source.url, html: res.data, source });  
    if (op) out.push(op);  
  }  

  // 2) Seleziona link candidati (no nav) e score  
  const candidates = links  
    .filter(l => l.href && l.text && !isLikelyNavigation(l.href, l.text))  
    .map(l => ({ ...l, score: scoreLink(l.text, l.href) }))  
    .filter(l => l.score >= 3)          
    .sort((a,b)=>b.score - a.score)  
    .slice(0, 25);                          

  // 3) Drill-down sui candidati (PUNTO 4: PDF)  
  for (const c of candidates) {  
    try {  
      let op = null;  
      if (isPdfUrl(c.href)) { // Usa il parser PDF  
          op = await extractOpportunityFromPdf({ url: c.href, source });  
      } else { // Usa il parser HTML  
          const det = await politeFetch(c.href, HTTP_OPTS_TEXT);  
          op = await extractOpportunityFromDetail({ url: c.href, html: det.data, source });  
      }  
        
      if (op) out.push(op);  
    } catch (e) {  
      console.warn("detail fetch error", c.href, e?.message || e);  
    }  
  }  
  return out;  
}  
function scoreLink(text, href){  
  const t = (text||"").toLowerCase();  
  let s = 0;  
  KEYWORDS.forEach(k => { if (t.includes(k)) s += 3; });  
  if (/\b(pdf|documento|avviso|bando)\b/.test(t)) s += 2;  
  if (/\d{4}/.test(t)) s += 1;  
  if (href && !href.includes("#")) s += 1;  
  return s;  
}  

/* ----- Parser custom (placeholder) ----- */  
async function parseCustom(_source, _opts = {}) {  
return [];  
}  

/* -----------------------------------  
CRAWL + MATCH (per scheduler)  
----------------------------------- */  
async function crawlAllSources({ noFilter = false } = {}) {  
  const snap = await db.collection("sources").where("enabled", "==", true).get();  
  const results = []; // FIX 1.2: Inizializza results (Problema B)  
  let totalFound = 0;  

  for (const d of snap.docs) {  
    const source = { id: d.id, ...d.data() };  
    const type = (source.parser || "").toString().trim().toLowerCase();  
    console.log(`🌐 Crawling [${type}] ${source.name} → ${source.url} noFilter=${noFilter}`);  

    try {  
      let items = [];  
      if (type === "rss") items = await parseRSS(source, { noFilter });  
      else if (type === "json_api") items = await parseJSON(source, { noFilter });  
      else if (type === "html_list") items = await parseHTMLList(source, { noFilter });  
      else if (type === "custom") items = await parseCustom(source, { noFilter });  
      else items = await parseHTMLList(source, { noFilter });  

      let saved = 0;  
      for (let it of items) {  
        // 1. Pulizia preventiva di titolo e descrizione
        it.title = sanitizeText(it.title);
        it.description = sanitizeText(it.description || it.text);
        
        // 2. Controllo filtro qualità (garbage filter)
        if (isGarbageItem(it)) {
          // No debug log qui, solo nell'endpoint di ingest manuale
          continue;
        }
        
        // Non saltiamo se è "n.d."
        if (it.deadline && it.deadline !== "n.d." && isExpired(it.deadline)) continue;  

        const { created, id } = await upsertOpportunity(it);  
        // Modificato per usare il campo source e __id corretto  
        const normalized = normalizeOpportunity(it);  
        results.push({ source: normalized.source || normalized.sourceName || source.name, title: normalized.title, created, id });  
        if (created) saved++;  
      }  
      totalFound += items.length;  
      console.log(`✅ Fonte ${source.name}: trovati=${items.length}, salvati-nuovi=${saved}`);  
    } catch (err) {  
      console.error(`❌ Errore parsing fonte ${source.name}:`, err?.message || err);  
      results.push({ source: source.name, error: err?.message || String(err) });  
    }  
  }  
  return { totalFound, results }; // FIX: Ritorna anche results  
}  

/* -----------------------------------  
TRIGGER: onOpportunityCreated  
(non invia l'iniziale; delega al job 09:30)  
----------------------------------- */  
export const onOpportunityCreated = onDocumentCreated(  
{ document: "opportunities/{opportunityId}", region: "us-central1", timeoutSeconds: 540 },  
async (event) => {  
  const opportunity = event.data?.data();  
  if (!opportunity) return;  

  // Assicura l'ID corretto  
  const oppId = event.params.opportunityId;  
  const fullText = opportunity.fullText || ""; // Recupera fullText salvato  

  // PUNTO 6: Crea la KB se il documento è stato appena creato  
  if (fullText && !opportunity.hasKb) {  
      await upsertOpportunityKnowledge(oppId, fullText);  
  }  
  console.log("🆕 Nuova opportunity salvata:", oppId, opportunity.title);  
}  
);  

/* -----------------------------------  
    TRIGGER: onCompanyCreated  
    → invia subito riepilogo opportunità esistenti  
----------------------------------- */  
export const onCompanyCreated = onDocumentCreated(  
  { document: "companies/{companyId}", region: "us-central1" },  
  async (event) => {  
    const company = normalizeCompany({ id: event.params.companyId, ...event.data?.data() });  
    if (!company || !company.sector || !company.region) return;  

    console.log(`🏢 Nuova azienda registrata: ${company.name || company.id}`);  

    const oppSnap = await db.collection("opportunities").get();  
    const nowISO = new Date();  

    // SOSTITUZIONE LOGICA MATCHING (Punto 3.2)
    const allOpps = oppSnap.docs.map(d => ({ ...d.data(), __id: d.data().__id || d.id }));
    const matched = await selectForCompany(company, allOpps, 5); // 5 è un buon default
    // FINE SOSTITUZIONE LOGICA MATCHING

    // --- NUOVA LOGICA: Salva un solo messaggio di benvenuto/batch (type: "welcome") ---
    const companyName = company.name || "Azienda";
    const welcomeText = `👋 Ciao ${companyName}!\nSono AIDIT, il tuo assistente digitale.\nTi aiuto a scoprire bandi, incentivi e opportunità mirate per la tua azienda.`;
    const featuresText = `📌 Con me puoi:\n– Scoprire bandi adatti al tuo settore/territorio\n– Ricevere promemoria scadenze\n– Fare domande sui bandi per chiarimenti\n– Ottenere report chiari senza perdere tempo`;
    let introMessage = welcomeText + "\n\n" + featuresText;

    if (matched.length > 0) {
        introMessage += `\n\n🔎 Ho già trovato per te **${matched.length} opportunità** interessanti. Clicca il pulsante "Visualizza opportunità" sotto questo messaggio.`;
    } else {
        introMessage += `\n\n🔎 Non ho trovato opportunità immediate, ma sono pronto per rispondere alle tue domande!`;
    }

    const messageId = crypto.randomUUID();  
    await db.collection("companies").doc(company.id).collection("messages").doc(messageId).set({  
        sender: "ai",  
        type: "welcome", // NUOVO TIPO: welcome
        text: introMessage, // Messaggio di benvenuto e funzioni
        opportunityCount: matched.length, // Contatore
        matched: matched.map((opp) => ({ // Dati opportunità (da mostrare on-demand)
            __id: opp.__id || crypto.randomUUID(),  
            title: opp.title || "Senza titolo",  
            description: opp.description || "",  
            url: opp.url || "",  
            deadline: opp.deadline || "",  
            region: opp.region || "",  
            sector: opp.sector || "",  
            aiSummary: opp.aiSummary || "",  
            source: opp.source || opp.sourceName || "Fonte non disponibile" 
        })),  
        meta: { kind: "welcome_batch" },  
        createdAt: FieldValue.serverTimestamp(),  
        createdAtLocal: nowISO.toISOString()  
    });  
    // --- FINE NUOVA LOGICA ---

    // Aggiornamento degli status reminder (rimane per il reminder schedulato)
    for (const opp of matched) {  
      const statusRef = db.collection("companies").doc(company.id)  
        .collection("opportunity_status").doc(opp.__id);  
        let updates = {  
          firstNotifiedAt: nowISO.toISOString(),  
          midPlannedAt: null,  
          finalPlannedAt: null,  
          midReminderSentAt: null,  
          finalReminderSentAt: null  
        };  
        if (opp.deadline && opp.deadline !== "n.d.") { // Modificato: controlla "n.d."
          const plan = computeReminderPlan(opp.deadline, nowISO.toISOString());  
          updates.midPlannedAt = plan.midPlannedAt;  
          updates.finalPlannedAt = plan.finalPlannedAt;  
        }  
        await statusRef.set(updates, { merge: true });  
      }  
  }  
);  

/* -----------------------------------  
    TRIGGER: onCompanyUpdated  
----------------------------------- */  
export const onCompanyUpdated = onDocumentWritten(  
  { document: "companies/{companyId}", region: "us-central1" },  
  async (event) => {  
    const before = event.data?.before?.data() || {};  
    const after = event.data?.after?.data() || {};  
    if (!after) return;  

    const beforeSectorNorm = normalizeValue(before.sector);  
    const afterSectorNorm = normalizeValue(after.sector);  
    const beforeRegionNorm = normalizeValue(before.region);  
    const afterRegionNorm = normalizeValue(after.region);  
      
    if (beforeSectorNorm === afterSectorNorm && beforeRegionNorm === afterRegionNorm) return;  

    const company = normalizeCompany({ id: event.params.companyId, ...after });  
    if (!company.sector || !company.region) return;  

    console.log(`🔄 Azienda aggiornata: ${company.name || company.id} → nuovo settore/regione`);  

    const oppSnap = await db.collection("opportunities").get();  
    const now = new Date();  
    const nowISO = now.toISOString();  
    
    // SOSTITUZIONE LOGICA MATCHING (Punto 3.2)
    const allOpps = oppSnap.docs.map(d => ({ ...d.data(), __id: d.data().__id || d.id }));
    const matched = await selectForCompany(company, allOpps, 5);
    // FINE SOSTITUZIONE LOGICA MATCHING

    if (matched.length > 0) {  
        
        // --- NUOVA LOGICA: Messaggio di aggiornamento ---
        const messageId = crypto.randomUUID();  
        await db.collection("companies").doc(company.id).collection("messages").doc(messageId).set({  
            sender: "ai",  
            type: "welcome",  // Tipo welcome riutilizzato
            text: `📊 Hai aggiornato i tuoi dati aziendali. Abbiamo trovato ${matched.length} opportunità rilevanti per il tuo nuovo profilo. Clicca il pulsante "Visualizza opportunità" sotto questo messaggio.`,  
            opportunityCount: matched.length,  
            matched: matched.map((opp) => ({  
                __id: opp.__id || crypto.randomUUID(),  
                title: opp.title || "Senza titolo",  
                description: opp.description || "",  
                url: opp.url || "",  
                deadline: opp.deadline || "",  
                region: opp.region || "",  
                sector: opp.sector || "",  
                aiSummary: opp.aiSummary || "",  
                source: opp.source || opp.sourceName || "Fonte non disponibile" 
            })),  
            meta: { kind: "profile_update_batch" },  
            createdAt: FieldValue.serverTimestamp(),  
            createdAtLocal: nowISO  
        });  
        // --- FINE NUOVA LOGICA ---

      for (const opp of matched) {  
        const statusRef = db.collection("companies").doc(company.id)  
          .collection("opportunity_status").doc(opp.__id);  
          
        // Verifica lo stato esistente per non sovrascrivere i promemoria se già notificati  
        const existingStatusSnap = await statusRef.get();  
        const existingStatus = existingStatusSnap.data() || {};  
        const firstNotified = existingStatus.firstNotifiedAt || nowISO;  

        let updates = { firstNotifiedAt: firstNotified };  

        if (opp.deadline && opp.deadline !== "n.d." && !existingStatus.midPlannedAt) { // Modificato: controlla "n.d."
          const plan = computeReminderPlan(opp.deadline, firstNotified);  
          updates.midPlannedAt = plan.midPlannedAt;  
          updates.finalPlannedAt = plan.finalPlannedAt;  
          updates.midReminderSentAt = null;  
          updates.finalReminderSentAt = null;  
        }  
        await statusRef.set(updates, { merge: true });  
      }  
    }  
  }  
);  


/* -----------------------------------  
CHAT AI (PUNTO 7)  
----------------------------------- */  
app.get("/ping", (req, res) => res.send({ success: true, message: "Server attivo!" }));  

app.post("/generateAI", async (req, res) => {  
try {  
  const { nomeAzienda, domanda } = req.body;  
  console.log("DEBUG richiesta ricevuta:", nomeAzienda, domanda);  

  const companyRef = db.collection("companies").doc(nomeAzienda);  
  const companySnap = await companyRef.get();  

  if (!companySnap.exists) {  
    console.log("DEBUG: azienda non trovata:", nomeAzienda);  
    return res.json({ success: false, risposta: `Azienda "${nomeAzienda}" non trovata.` });  
  }  

  const companyData = companySnap.data();  
  console.log("DEBUG dati azienda:", companyData);  

  if (!companyData.name || !companyData.region || !companyData.sector) {  
    console.log("DEBUG campi mancanti:", companyData);  
    return res.json({ success: false, risposta: "Errore nel recuperare i dati!" });  
  }  

  // --- Logica completa di OpenAI ---  
  const company = normalizeCompany({ id: nomeAzienda, ...companyData });  
  let domandaPulita = domanda;  
    
  let oppFocus = null;  
  let oppFocusDetails = "";  
  const oppIdMatch = domanda.match(/OppID:([a-z0-9]+)/i);  

  let contextChunks = []; // PUNTO 7: Inizializza contesti KB  

  if (oppIdMatch) {  
    const oppId = oppIdMatch[1];  
    const snap = await db.collection("opportunities").doc(oppId).get();  
    if (snap.exists) {  
      oppFocus = { id: oppId, ...snap.data() };  
      domandaPulita = domanda.replace(/OppID:[a-z0-9]+/i, "").trim();  
        
      const summaryOrDescription = oppFocus.aiSummary  
        ? `📌 Riassunto AI:\n${oppFocus.aiSummary}`  
        : `Descrizione: ${oppFocus.description.slice(0, 500)}...`;  

      oppFocusDetails = `Dettagli opportunità selezionata:  
- Titolo: ${oppFocus.title}  
- Scadenza: ${oppFocus.deadline||"n.d."}  
- Settore: ${oppFocus.sector}, Regione: ${oppFocus.region}  
- Fonte: ${oppFocus.sourceName || oppFocus.source || "n.d."} (${oppFocus.url || oppFocus.sourceUrl || "n.d."})  
${summaryOrDescription}`;  

      // PUNTO 7: Recupera i chunk della Knowledge Base  
      try {  
        if (oppFocus.hasKb) { // Solo se la KB è stata creata  
            contextChunks = await retrieveTopChunks(oppFocus.id, domandaPulita, 6);  
        }  
          
        // PUNTO 3: Fallback su fullText se KB è vuota  
        if ((!contextChunks || contextChunks.length === 0) && oppFocus.fullText) {  
          const F = oppFocus.fullText;  
          const approx = [  
            F.slice(0, 1200),  
            F.slice(1200, 2400),  
            F.slice(F.length - 1400) // coda (spesso contatti/scadenze)  
          ].filter(Boolean);  
          contextChunks = approx.map((t) => ({ text: t, score: 0.5 }));  
        }  

      } catch (e) {  
        console.warn("KB retrieval failed:", e?.message || e);  
        // Fallback robusto se il retrieval fallisce (es. embedding error)  
        if (oppFocus.fullText) {  
          contextChunks = [{ text: oppFocus.fullText.slice(0, 2000), score: 0.4 }];  
        }  
      }  
    }  
  }  
  await saveMessage(company.id, { sender: "user", type: "chat", text: domandaPulita });  

  const knowledge = await getKnowledgeFor(company);  

  const oppMsgsSnap = await db.collection("companies").doc(company.id)  
    .collection("messages")  
    .where("type", "==", "opportunity")  
    .orderBy("createdAt", "desc")  
    .limit(12)  
    .get();  

  // NON usiamo più i messaggi, ma andiamo a prendere direttamente i documenti  
  // Se un messaggio è un batch, usiamo i suoi matched come contesto  
  const oppDocIds = new Set();  
  oppMsgsSnap.docs.forEach(docSnap => {  
    const data = docSnap.data();  
    if (data.opportunityId && data.opportunityId !== "batch") {  
      oppDocIds.add(data.opportunityId);  
    } else if (data.opportunityId === "batch" && Array.isArray(data.matched)) {  
      data.matched.forEach(opp => {  
        if (opp.__id) oppDocIds.add(opp.__id);  
      });  
    }  
  });  
    
  const oppDocs = [];  
  for (const id of Array.from(oppDocIds)) {  
    const s = await db.collection("opportunities").doc(id).get();  
    if (s.exists) oppDocs.push({ id, ...s.data() });  
  }  

  const oppBrief = oppDocs.slice(0,6).map((o,i)=>(  
    `${i+1}) ${o.title}\n`+  
    (o.aiSummary?`  Riassunto: ${o.aiSummary.slice(0,60)}...\n`:`  Scadenza: ${o.deadline||"n.d."}\n`)  
  )).join("\n");  


  const client = await getOpenAI();  
  if (!client) {  
    const rispostaDemo = `Risposta demo per ${company.name} (${company.sector}, ${company.region}).\nDomanda: "${domandaPulita}".\nConoscenza:\n${knowledge}`;  
    await saveMessage(company.id, { sender: "ai", type: "chat", text: rispostaDemo });  
    return res.json({ success: true, risposta: rispostaDemo });  
  } else {  
      
    // PUNTO 7: Aggiungi contesto KB al System Prompt  
    const contextBlock = contextChunks.length  
      ? "\n\n=== CONTESTO DAL BANDO ===\n" + contextChunks.map((c,i)=>`[${i+1}] ${c.text}`).join("\n---\n")  
      : "";  
        
    const systemPrompt = buildSystemPrompt(company, knowledge, oppBrief, oppFocusDetails);  

    // Combina istruzioni di base e contesto KB  
    const combinedSystemContent = "Sei AIDIT, rispondi solo usando i dati reali presenti nei testi sotto. Se manca un dato, dichiaralo." + contextBlock + "\n\n" + systemPrompt;  

    const completion = await client.chat.completions.create({  
      model: "gpt-4o-mini",  
      messages: [  
        { role: "system", content: combinedSystemContent },  
        { role: "user", content: domandaPulita }  
      ]  
    });  

    const risposta = completion.choices?.[0]?.message?.content?.trim() || "Nessuna risposta generata.";  
    await saveMessage(company.id, { sender: "ai", type: "chat", text: risposta });  
    return res.json({ success: true, risposta });  
  }  
} catch (error) {  
  console.error("DEBUG errore generateAI:", error);  
  return res.json({ success: false, risposta: "Errore interno nella funzione." });  
}  
});  

/* -----------------------------------  
TEST MANUALE / DEBUG  
----------------------------------- */  
app.get("/testFlow", async (req, res) => {  
try {  
const companiesSnap = await db.collection("companies").get();  
const opportunitiesSnap = await db.collection("opportunities").get();  

for (const companyDoc of companiesSnap.docs) {  
const company = normalizeCompany({ id: companyDoc.id, ...companyDoc.data() });  
for (const oppDoc of opportunitiesSnap.docs) {  
const opp = { ...oppDoc.data(), __id: oppDoc.id };  
if (await matchOpportunities(company, opp) && !isExpired(opp.deadline)) {  
await processRemindersForCompany(company, opp, new Date());  
}  
}  
}  
res.send("Flusso reminder eseguito!");  
} catch (error) {  
console.error("Errore testFlow:", error);  
res.send("Errore durante il flusso reminder.");  
}  
});  

// NUOVO ENDPOINT: /forceMatch  
app.get("/forceMatch", async (req, res) => {  
  try {  
    const companyId = req.query.companyId;  
    if (!companyId) return res.status(400).json({ success: false, message: "Missing companyId" });  

    const company = await getCompany(companyId);  
    if (!company) return res.status(404).json({ success: false, message: "Company not found" });  

    const oppSnap = await db.collection("opportunities").get();  
    const now = new Date();  
    const nowISO = now.toISOString();  
    
    // SOSTITUZIONE LOGICA MATCHING (Punto 3.2)
    const allOpps = oppSnap.docs.map(d => ({ ...d.data(), __id: d.data().__id || d.id }));
    const matched = await selectForCompany(company, allOpps, 5);
    // FINE SOSTITUZIONE LOGICA MATCHING

    //if (matched.length === 0) {  
    //  return res.json({ success: true, message: "Nessuna opportunità trovata per questa azienda", company });  
    //}  

    // --- NUOVA LOGICA: Messaggio di benvenuto/batch forzato (type: "welcome") ---
    const companyName = company.name || "Azienda";
    const introMessage = `📊 Opportunità attive trovate per te! Abbiamo trovato **${matched.length} bandi** rilevanti. Clicca il pulsante "Visualizza opportunità" sotto questo messaggio.`;

    const messageId = crypto.randomUUID();  
    await db.collection("companies").doc(company.id).collection("messages").doc(messageId).set({  
        sender: "ai",  
        type: "welcome",  // Tipo welcome riutilizzato
        text: introMessage,  
        opportunityCount: matched.length,  
        matched: matched.map((opp) => ({  
            __id: opp.__id || crypto.randomUUID(),  
            title: opp.title || "Senza titolo",  
            description: opp.description || "",  
            url: opp.url || "",  
            deadline: opp.deadline || "",  
            region: opp.region || "",  
            sector: opp.sector || "",  
            aiSummary: opp.aiSummary || "",  
            source: opp.source || opp.sourceName || "Fonte non disponibile" 
        })),  
        meta: { kind: "forced_batch" },  
        createdAt: FieldValue.serverTimestamp(),  
        createdAtLocal: nowISO  
    });  
    // --- FINE NUOVA LOGICA ---

      
    // PIANIFICA i reminder  
    for (const opp of matched) {  
      const statusRef = db.collection("companies").doc(company.id)  
        .collection("opportunity_status").doc(opp.__id);  
        
      const existingStatusSnap = await statusRef.get();  
      const existingStatus = existingStatusSnap.data() || {};  
      const firstNotified = existingStatus.firstNotifiedAt || nowISO;  
        
      const updates = { firstNotifiedAt: firstNotified };  
      if (opp.deadline && opp.deadline !== "n.d." && !existingStatus.midPlannedAt) { // Modificato: controlla "n.d."
        const plan = computeReminderPlan(opp.deadline, nowISO);  
        updates.midPlannedAt = plan.midPlannedAt;  
        updates.finalPlannedAt = plan.finalPlannedAt;  
        updates.midReminderSentAt = null;  
        updates.finalReminderSentAt = null;  
      }  
      await statusRef.set(updates, { merge: true });  
    }  


    res.json({ success: true, message: `Trovate ${matched.length} opportunità`, matched });  
  } catch (err) {  
    console.error("Errore forceMatch:", err);  
    res.status(500).json({ success: false, message: "Errore interno" });  
  }  
});  

// NUOVO ENDPOINT: /cleanFakeOpps  
app.get("/cleanFakeOpps", async (req, res) => {  
    const titlesToClean = [  
      "salta ai contenuti", "home", "chi siamo", "società", "continua", "leggi", "about"  
    ];  
    const regex = new RegExp(titlesToClean.join("|"), "i");  
    let deletedCount = 0;  
      
    try {  
        const snap = await db.collection("opportunities").get();  

        const batch = db.batch();  
        snap.forEach(doc => {  
            const data = doc.data();  
            const title = data.title || "";  
            const url = data.url || "";  

            if (regex.test(title) || regex.test(url) || title.length < 15) {  
                batch.delete(doc.ref);  
                deletedCount++;  
            }  
        });  

        await batch.commit();  

        res.json({ success: true, message: `Pulizia completata. ${deletedCount} opportunità rimosse.`, deletedCount });  
    } catch (err) {  
        console.error("Errore cleanFakeOpps:", err);  
        res.status(500).json({ success: false, message: "Errore durante la pulizia" });  
    }  
});  

// PUNTO 6.2: Endpoint per Ingestione Knowledge URL  
app.post("/ingestKnowledgeUrl", async (req, res) => {  
  try {  
    const { url, sector = "", region = "" } = req.body || {};  
    if (!url) return res.status(400).json({ success:false, message:"Missing url" });  

    const canon = canonicalUrl(url);  
    let title = pageTitleFromUrl(canon);  
    let fullText = "";  
    let short = "";  
      
    if (isPdfUrl(canon)) {  
      const buf = await fetchPdfBuffer(canon);  
      fullText = await extractPdfText(buf);  
      title = fileTitleFromUrl(canon) || title;  
      short = fullText.slice(0, 1400);  
    } else {  
      const r = await politeFetch(canon, HTTP_OPTS_TEXT);  
      const { title: t, description, fulltext: ft } = extractMainText(r.data, canon);  
      title = t || title;  
      fullText = ft || "";  
      short = description || fullText.slice(0, 1400);  
    }  

    // Sintesi con AI (se disponibile)  
    let summary = cleanDescription(short);  
    const client = await getOpenAI();  
    if (client && fullText) {  
      const sys = "Riepiloga per PMI italiane in 6-10 bullet, pratico e non accademico.";  
      const user = (fullText.length > 10000 ? fullText.slice(0, 10000) : fullText);  
      const cmp = await client.chat.completions.create({  
        model: "gpt-4o-mini",  
        messages: [{ role:"system", content: sys }, { role:"user", content: user }],  
        temperature: 0.2  
      });  
      summary = cmp.choices?.[0]?.message?.content?.trim() || summary;  
    }  

    const doc = { title: title || "Documento", content: summary + `\n\nFonte: ${extractSourceFromUrl(canon) || canon}` };  

    // Salva per settore e/o regione  
    if (sector) await upsertKnowledgeDoc("knowledge_sectors", normalizeValue(sector), doc);  
    if (region) await upsertKnowledgeDoc("knowledge_regions", normalizeValue(region), doc);  
    if (!sector && !region) await upsertKnowledgeDoc("knowledge_sectors", "generico", doc);  

    res.json({ success:true, inserted:true, sector: normalizeValue(sector), region: normalizeValue(region), title });  
  } catch (e) {  
    console.error("ingestKnowledgeUrl error:", e);  
    res.status(500).json({ success:false, message:"Errore ingestKnowledgeUrl" });  
  }  
});  


// FIX 2: Cambiato da app.get a app.post  
app.post("/ingestSource", async (req, res) => {  
  try {  
    // PUNTO 3: Aggiunta modalità debug
    const { url, name, parser="html_list", region="", sector_hint="", category="", enabled=true, debug=false } = req.body || {};
    // FINE PUNTO 3
    
    if (!url) return res.status(400).json({ success:false, message:"Missing url" });  
    const id = crypto.createHash("md5").update(canonicalUrl(url)).digest("hex").slice(0, 24);  
    await db.collection("sources").doc(id).set({  
      url: canonicalUrl(url), name: name || new URL(url).host, parser,  
      region: normalizeValue(region), sector_hint: normalizeValue(sector_hint),  
      category: normalizeValue(category), enabled: !!enabled, updatedAt: new Date().toISOString()  
    }, { merge:true });  

    const src = (await db.collection("sources").doc(id).get()).data();  
    let items = [];  
    const type = (src.parser||"").toLowerCase();  
    if (type === "rss") items = await parseRSS(src, { noFilter:false });  
    else if (type === "json_api") items = await parseJSON(src, { noFilter:false });  
    else items = await parseHTMLList(src, { noFilter:false });  

    let saved = 0;  
    const results = []; // FIX 1.3: Inizializza results (Problema B)  

    // SOSTITUZIONE LOGICA DI ITERAZIONE: Applica Sanitize e Garbage Filter
    for (let it of items) {
      // 1. Pulizia preventiva di titolo e descrizione
      it.title = sanitizeText(it.title);
      it.description = sanitizeText(it.description || it.text);
      
      // 2. Controllo filtro qualità (garbage filter)
      if (isGarbageItem(it)) {
        if (debug) results.push({ source: src.name, title: it.title, skipped: true, reason: "garbage-item" });
        continue;
      }
      
      // 3. Skip per scadenza (non bloccare "n.d.")
      if (it.deadline && it.deadline !== "n.d." && isExpired(it.deadline)) {
        if (debug) {
          const idCandidate = crypto.createHash("md5")
            .update(`${(it.title||"").trim()}|${(it.url||"").trim()}|${(it.guid||it.id||"")}`)
            .digest("hex");
          results.push({
            source: src.name,
            title: it.title,
            skipped: true,
            reason: "expired",
            idCandidate
          });
        }
        continue;
      }
      
      // 4. Filtro per keyword (opzionale se si vuole attivare per RSS/JSON)
      const blob = `${it.title||""} ${it.description||""} ${it.url||""}`;
      if (!passesFilter(blob, false)) { // false = applica filtro KEYWORDS
         if (debug) results.push({ source: src.name, title: it.title, skipped: true, reason: "no-keyword" });
         continue;
      }

      const { created, id: oppId } = await upsertOpportunity(it);
      results.push({ source: src.name, title: it.title, created, id: oppId });
      if (created) saved++;
    }
    // FINE SOSTITUZIONE LOGICA DI ITERAZIONE

    res.json({ success:true, message:`Fonte registrata e scansionata (${saved}/${items.length} bandi processati).`, id, items: items.length, results }); // FIX: Ritorna results  
  } catch (e) {  
    console.error("ingestSource error:", e);  
    res.status(500).json({ success:false, message:"Errore ingestSource" });  
  }  
});  

app.get("/sources", async (_req, res) => {  
  const snap = await db.collection("sources").get();  
  const rows = snap.docs.map(d => ({ id:d.id, ...(d.data()) }));  
  res.json({ success:true, count: rows.length, sources: rows });  
});  


/* -----------------------------------  
HTTP PROBE / DEBUG FETCH  
----------------------------------- */  
app.get("/httpProbe", async (req, res) => {  
try {  
const testUrl = "https://example.org/";  
const r = await axios.get(testUrl, HTTP_OPTS_TEXT);  
res.json({  
success: true,  
status: r.status,  
contentType: r.headers["content-type"] || null,  
length: typeof r.data === "string" ? r.data.length : 0,  
preview: typeof r.data === "string" ? r.data.slice(0, 300) : "[non-text]"  
});  
} catch (err) {  
console.error("❌ Errore httpProbe:", err?.message || err);  
res.status(500).json({ success: false, error: err?.message || String(err) });  
}  
});  

app.get("/debugFetch", async (req, res) => {  
try {  
const url = (req.query.url || "").toString();  
if (!url || !/^https?:\/\//i.test(url)) {  
return res.status(400).json({ success: false, error: "Param 'url' mancante o non http/https" });  
}  
const r = await axios.get(url, HTTP_OPTS_TEXT);  
res.json({  
success: true,  
status: r.status,  
contentType: r.headers["content-type"] || null,  
length: typeof r.data === "string" ? r.data.length : 0,  
preview: typeof r.data === "string" ? r.data.slice(0, 500) : "[non-text]"  
});  
} catch (err) {  
res.status(500).json({ success: false, error: err?.message || String(err) });  
}  
});  

/* -----------------------------------  
CRAWL HTTP (per test manuale)  
----------------------------------- */  
app.get("/crawlSources", async (req, res) => {  
try {  
const noFilter = String(req.query.noFilter || "") === "1";  
const { totalFound, results } = await crawlAllSources({ noFilter }); // FIX: Chiama con destructuring  
res.json({ success: true, found: totalFound, results });  
} catch (error) {  
console.error("Errore crawlSources:", error);  
res.status(500).json({ success: false, message: "Errore durante il crawl" });  
}  
});  

/* -----------------------------------  
SCHEDULER 07:30 Europe/Rome → CRAWL + REMINDER (mid/final)  
----------------------------------- */  
export const scheduledCrawl = onSchedule(  
{  
schedule: "30 7 * * *",  
timeZone: "Europe/Rome",  
region: "us-central1",  
timeoutSeconds: 1200,  
memory: "2GiB"  
},  
async () => {  
console.log("⏰ scheduledCrawl 07:30: start crawl");  
const { totalFound } = await crawlAllSources({ noFilter: false }); // FIX: Chiama con destructuring e ignora results  

console.log("⏰ scheduledCrawl 07:30: sweep reminders");  
const companiesSnap = await db.collection("companies").get();  
const oppSnap = await db.collection("opportunities").get();  
const now = new Date();  

for (const companyDoc of companiesSnap.docs) {  
const company = normalizeCompany({ id: companyDoc.id, ...companyDoc.data() });  
for (const oppDoc of oppSnap.docs) {  
const opp = { ...oppDoc.data(), __id: oppDoc.id };  
if (await matchOpportunities(company, opp) && !isExpired(opp.deadline)) {  
await processRemindersForCompany(company, opp, now);  
}  
}  
}  
console.log("⏰ scheduledCrawl 07:30: done");  
}  
);  

// PUNTO 6.4: Scheduler settimanale per knowledge  
export const scheduledKnowledgeCrawl = onSchedule(  
  {  
    schedule: "0 6 * * 1", // ogni lunedì alle 06:00  
    timeZone: "Europe/Rome",  
    region: "us-central1",  
    timeoutSeconds: 1200,  
    memory: "2GiB"  
  },  
  async () => {  
    console.log("⏰ scheduledKnowledgeCrawl: start");  
    try {  
      const snap = await db.collection("knowledge_websources").where("enabled","==",true).get();  
      for (const d of snap.docs) {  
        const src = { id: d.id, ...d.data() };  
        const type = (src.parser || "html_list").toLowerCase();  
        let items = [];  
        if (type === "rss") items = await parseRSS(src, { noFilter: true });  
        else if (type === "json_api") items = await parseJSON(src, { noFilter: true });  
        else items = await parseHTMLList(src, { noFilter: true });  

        for (const it of items.slice(0, 20)) { // limite per run  
          const canon = canonicalUrl(it.url || it.sourceUrl || "");  
          if (!canon) continue;  
          let fullText = "", title = pageTitleFromUrl(canon), short = "";  
          try {  
            if (isPdfUrl(canon)) {  
              const buf = await fetchPdfBuffer(canon);  
              fullText = await extractPdfText(buf);  
              title = fileTitleFromUrl(canon) || title;  
              short = fullText.slice(0, 1400);  
            } else {  
              const r = await politeFetch(canon, HTTP_OPTS_TEXT);  
              const { title: t, description, fulltext: ft } = extractMainText(r.data, canon);  
              title = t || title;  
              fullText = ft || "";  
              short = description || fullText.slice(0, 1400);  
            }  

            let summary = cleanDescription(short);  
            const client = await getOpenAI();  
            if (client && fullText) {  
              const sys = "Riepiloga per PMI italiane in 6-10 bullet, pratico, focus su cosa fare.";  
              const user = (fullText.length > 10000 ? fullText.slice(0, 10000) : fullText);  
              const cmp = await client.chat.completions.create({  
                model: "gpt-4o-mini",  
                messages: [  
                  { role:"system", content:"Riepiloga per PMI italiane in 6-10 bullet, pratico, focus su cosa fare." },  
                  { role:"user", content: fullText.slice(0, 10000) }  
                ],  
                temperature: 0.2  
              });  
              summary = cmp.choices?.[0]?.message?.content?.trim() || summary;  
            }  

            const doc = { title: title || "Documento", content: summary + `\n\nFonte: ${extractSourceFromUrl(canon) || canon}` };  
            if (src.sector) await upsertKnowledgeDoc("knowledge_sectors", normalizeValue(src.sector), doc);  
            if (src.region) await upsertKnowledgeDoc("knowledge_regions", normalizeValue(src.region), doc);  
            if (!src.sector && !src.region) await upsertKnowledgeDoc("knowledge_sectors", "generico", doc);  

          } catch (e) {  
            console.warn("knowledge item failed", canon, e?.message || e);  
          }  
        }  
      }  
    } catch (e) {  
      console.error("⏰ scheduledKnowledgeCrawl error:", e?.message || e);  
    }  
    console.log("⏰ scheduledKnowledgeCrawl: done");  
  }  
);  


/* -----------------------------------  
EXPORT EXPRESS (timeout/memoria estesi)  
----------------------------------- */  
export const api = functions.https.onRequest(
  { timeoutSeconds: 1200, memory: "2GiB", region: "us-central1" },
  app
);


// PUNTO 5: Endpoint di "purge" per test
app.post("/purgeOpportunitiesBySource", async (req, res) => {
  try {
    const { sourceName, sourceUrl } = req.body || {};
    if (!sourceName && !sourceUrl) {
      return res.status(400).json({ success:false, message:"Provide sourceName or sourceUrl" });
    }
    // Determina l'host per la corrispondenza con 'source' in Firestore
    const host = sourceUrl ? (extractSourceFromUrl(sourceUrl) || "") : "";
    
    // Non è efficiente, ma per un endpoint di test è accettabile
    const snap = await db.collection("opportunities").get();

    const batch = db.batch();
    let count = 0;
    snap.forEach(doc => {
      const x = doc.data() || {};
      const matches =
        (sourceName && (x.sourceName === sourceName || x.source === sourceName)) ||
        (host && (x.source === host || (x.sourceUrl && extractSourceFromUrl(x.sourceUrl) === host)));
        
      if (matches) {
        batch.delete(doc.ref);
        count++;
      }
    });
    await batch.commit();
    res.json({ success:true, deleted: count, host: host });
  } catch (e) {
    console.error("purgeOpportunitiesBySource error:", e);  
    res.status(500).json({ success:false, message:"Errore purge" });
  }
});
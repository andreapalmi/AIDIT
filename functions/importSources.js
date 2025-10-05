// importSources.js
import admin from "firebase-admin";
import fs from "fs";

// Carica la chiave privata scaricata da Firebase
const serviceAccount = JSON.parse(fs.readFileSync("serviceAccountKey.json", "utf8"));

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  projectId: serviceAccount.project_id
});

const db = admin.firestore();

async function importSources() {
  try {
    const data = JSON.parse(fs.readFileSync("sources.json", "utf8"));

    for (const src of data) {
      const id = src.id;
      if (!id) {
        console.error("❌ Documento senza ID, saltato:", src);
        continue;
      }

      const payload = { ...src };
      delete payload.id; // ID lo usiamo come docId

      await db.collection("sources").doc(id).set(payload, { merge: true });
      console.log(`✅ Caricato/aggiornato: ${id}`);
    }

    console.log("🎉 Import completato!");
    process.exit(0);
  } catch (err) {
    console.error("❌ Errore durante import:", err);
    process.exit(1);
  }
}

importSources();

// Charge backend/.env s'il existe. Importé en premier dans index.ts.
try {
  process.loadEnvFile()
} catch {
  // pas de .env : on garde les valeurs par défaut
}

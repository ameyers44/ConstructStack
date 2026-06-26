import dotenv from "dotenv";
dotenv.config();
import pkg from "pg";
const { Pool } = pkg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name")
  .then(r => { console.log("TABLES:"); r.rows.forEach(t => console.log("  " + t.table_name)); pool.end(); })
  .catch(e => { console.error("ERROR:", e.message); pool.end(); });
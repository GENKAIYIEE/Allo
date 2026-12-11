const postgres = require('postgres');
const fs = require('fs');

const envFile = fs.existsSync('.env.local') ? '.env.local' : '.env';
const directUrlLine = fs.readFileSync(envFile, 'utf-8').split('\n').find(line => line.startsWith('DIRECT_URL='));
const directUrl = directUrlLine ? directUrlLine.split('=')[1].replace(/"/g, '').trim() : null;

if (!directUrl) {
  console.error("No DIRECT_URL found in env file.");
  process.exit(1);
}

const sql = postgres(directUrl, { ssl: 'require' });

async function run() {
  try {
    console.log("Adding sync columns to public.profiles...");
    await sql`ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS career_profiles JSONB DEFAULT NULL;`;
    await sql`ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS active_career_profile_id TEXT DEFAULT NULL;`;
    await sql`ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS preferences JSONB DEFAULT NULL;`;
    console.log("Successfully added sync columns to public.profiles!");
  } catch (err) {
    console.error("Error:", err);
    process.exit(1);
  } finally {
    await sql.end();
  }
}

run();

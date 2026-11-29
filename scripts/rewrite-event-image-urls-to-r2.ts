/**
 * Rewrite Supabase Storage image URLs to R2 in the Supabase database.
 *
 * Updates columns that store the full Supabase public URL for events,
 * event instances, and bands.
 *
 * Usage:
 *   npx tsx scripts/rewrite-event-image-urls-to-r2.ts [--dry-run]
 */
import { config } from 'dotenv';
import { resolve } from 'path';
import { existsSync } from 'fs';
import { createClient } from '@supabase/supabase-js';

const envLocal = resolve(process.cwd(), '.env.local');
if (existsSync(envLocal)) config({ path: envLocal });
else config();

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env.local');
}

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const R2_PUBLIC_BASE = (process.env.R2_PUBLIC_BASE || 'https://b48b8db5523423efbc98e06efa3ca805.r2.cloudflarestorage.com').replace(/\/$/, '');
const R2_BUCKET = process.env.R2_BUCKET || 'johnny-gs';
const SUPABASE_STORAGE_BASE = 'https://kvirwlcodrpwnwzvfcqr.supabase.co/storage/v1/object/public';

// Only rewrite URLs under this Supabase path (the one we copied to R2).
// Change this if you want to rewrite a different prefix, but make sure the
// objects exist in R2 under the same relative path first.
const PREFIX = 'johnny-gs-brunch/gallery';

const OLD_BASE = `${SUPABASE_STORAGE_BASE}/gallery/${PREFIX}`;
const NEW_BASE = `${R2_PUBLIC_BASE}/${R2_BUCKET}/gallery/${PREFIX}`;

const TARGETS = [
  { table: 'events', column: 'image_url' },
  { table: 'event_instances', column: 'custom_image_url' },
  { table: 'bands', column: 'image_url' },
];

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  if (dryRun) console.log('🏃 Dry run: no database updates will be made.\n');

  let total = 0;
  for (const { table, column } of TARGETS) {
    const { data, error } = await supabaseAdmin
      .from(table)
      .select(`id, ${column}`)
      .not(column, 'is', null)
      .ilike(column, `${OLD_BASE}%`);

    if (error) throw new Error(`Failed to select ${table}.${column}: ${error.message}`);
    if (!data || data.length === 0) continue;

    console.log(`${table}.${column}: ${data.length} record(s)`);
    for (const row of data) {
      const oldUrl = row[column] as string;
      const newUrl = oldUrl.split(OLD_BASE).join(NEW_BASE);
      console.log(`  ${row.id}`);
      console.log(`    old: ${oldUrl}`);
      console.log(`    new: ${newUrl}`);
      if (!dryRun) {
        const { error: updateError } = await supabaseAdmin
          .from(table)
          .update({ [column]: newUrl })
          .eq('id', row.id);
        if (updateError) throw new Error(`Failed to update ${table} ${row.id}: ${updateError.message}`);
      }
    }
    total += data.length;
  }

  console.log(`\n${dryRun ? 'Dry run complete' : 'Update complete'}: ${total} record(s) would be updated.`);
}

main().catch((err) => {
  console.error('❌', err);
  process.exit(1);
});

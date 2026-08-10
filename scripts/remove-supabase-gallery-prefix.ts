/**
 * Remove Supabase Storage gallery images that are used only on the /events page.
 *
 * It finds files in the `gallery` project, then excludes any image that is also
 * referenced elsewhere in the project source (e.g. content.json). The rest is
 * deleted from Supabase Storage.
 *
 * Usage:
 *   npx tsx scripts/remove-supabase-gallery-prefix.ts [--dry-run]
 */
import { config } from 'dotenv';
import { resolve } from 'path';
import { existsSync, readFileSync } from 'fs';
import { createClient } from '@supabase/supabase-js';
import { glob } from 'glob';

const envLocal = resolve(process.cwd(), '.env.local');
if (existsSync(envLocal)) config({ path: envLocal });
else config();

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SUPABASE_BUCKET = 'gallery';

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env.local');
}

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function getProjectSourceFiles(): string[] {
  return glob.sync('src/**/*.{ts,tsx,json,md}', {
    cwd: process.cwd(),
    ignore: ['node_modules/**', '.next/**', '.git/**', '.vercel/**'],
  });
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  if (dryRun) console.log('🏃 Dry run: no objects will be deleted.\n');

  // Find gallery images used by the /events page
  const { data, error } = await supabaseAdmin
    .from('files_assets')
    .select('id, file_url')
    .eq('type', 'Images')
    .eq('project', 'Gallery')
    .ilike('file_url', 'johnny-gs-brunch/gallery/%');

  if (error) throw new Error(`Failed to fetch files_assets: ${error.message}`);
  if (!data || data.length === 0) {
    console.log('No gallery images found in files_assets for the /events page.');
    return;
  }

  const sourceFiles = getProjectSourceFiles();
  const sourceContents = sourceFiles.map((file) => readFileSync(file, 'utf-8'));

  const toRemove: string[] = [];
  const excluded: string[] = [];

  for (const row of data) {
    const fileName = row.file_url ? row.file_url.split('/').pop() : '';
    const isReferencedElsewhere = sourceContents.some((content) =>
      fileName ? content.includes(fileName) : false
    );

    if (isReferencedElsewhere) {
      excluded.push(row.file_url as string);
    } else {
      toRemove.push(row.file_url as string);
    }
  }

  if (excluded.length > 0) {
    console.log(`Excluded ${excluded.length} object(s) because they are also referenced in project source files:`);
    for (const path of excluded) {
      console.log(`  - ${path}`);
    }
    console.log('');
  }

  if (toRemove.length === 0) {
    console.log('No objects left to remove.');
    return;
  }

  console.log(`Found ${toRemove.length} gallery object(s) used only on /events:`);
  for (const path of toRemove) {
    console.log(`  - ${path}`);
  }

  if (dryRun) {
    console.log(`\nDry run: would remove ${toRemove.length} object(s) from Supabase bucket '${SUPABASE_BUCKET}'.`);
    return;
  }

  const { data: removed, error: removeError } = await supabaseAdmin.storage
    .from(SUPABASE_BUCKET)
    .remove(toRemove);

  if (removeError) throw new Error(`Failed to remove objects: ${removeError.message}`);

  console.log(`\n✓ Removed ${removed?.length ?? toRemove.length} object(s) from Supabase bucket '${SUPABASE_BUCKET}'.`);
}

main().catch((err) => {
  console.error('❌', err);
  process.exit(1);
});

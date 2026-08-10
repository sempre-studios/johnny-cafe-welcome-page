/**
 * Remove the `johnny-gs-brunch/gallery` prefix from the Supabase `gallery` bucket.
 *
 * Usage:
 *   npx tsx scripts/remove-supabase-gallery-prefix.ts [--dry-run]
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
const SUPABASE_BUCKET = 'gallery';
const SUPABASE_PREFIX = 'johnny-gs-brunch/gallery';

function normalizeObjectName(name: string) {
  return name.split('/').map((segment) => {
    try {
      return decodeURIComponent(segment);
    } catch {
      return segment;
    }
  }).join('/');
}

function getSupabaseClient() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env.local');
  }
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function listSupabaseObjects(supabase: ReturnType<typeof createClient>, bucket: string, prefix = ''): Promise<string[]> {
  const { data, error } = await supabase.storage.from(bucket).list(prefix, {
    limit: 1000,
    sortBy: { column: 'name', order: 'asc' },
  });
  if (error) throw new Error(`Failed to list ${bucket}/${prefix}: ${error.message}`);
  if (!data) return [];

  const files: string[] = [];
  for (const item of data as any[]) {
    const fullPath = prefix ? `${prefix}/${item.name}` : item.name;
    if (item.id && item.metadata) {
      files.push(normalizeObjectName(fullPath));
    } else if (!item.id || !item.metadata) {
      const nested = await listSupabaseObjects(supabase, bucket, fullPath);
      files.push(...nested);
    }
  }
  return files;
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const supabase = getSupabaseClient();

  const objects = await listSupabaseObjects(supabase, SUPABASE_BUCKET, SUPABASE_PREFIX);
  if (objects.length === 0) {
    console.log('No objects found to remove.');
    return;
  }

  if (dryRun) {
    console.log(`🏃 Dry run: would remove ${objects.length} object(s) from ${SUPABASE_BUCKET}/${SUPABASE_PREFIX}\n`);
    for (const object of objects) {
      console.log(`  - ${object}`);
    }
    return;
  }

  const { data, error } = await supabase.storage.from(SUPABASE_BUCKET).remove(objects);
  if (error) throw new Error(`Failed to remove objects: ${error.message}`);

  console.log(`✓ Removed ${data?.length ?? objects.length} object(s) from ${SUPABASE_BUCKET}/${SUPABASE_PREFIX}`);
}

main().catch((err) => {
  console.error('❌', err);
  process.exit(1);
});

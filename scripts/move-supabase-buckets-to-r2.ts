/**
 * Migrate Supabase Storage images to Cloudflare R2 (johnny-gs bucket)
 * for the johnny-cafe-welcome-page project.
 *
 * Usage:
 *   npx tsx scripts/move-supabase-buckets-to-r2.ts [--dry-run]
 *
 * Required env in .env.local:
 *   R2_ENDPOINT=https://b48b8db5523423efbc98e06efa3ca805.r2.cloudflarestorage.com
 *   R2_ACCESS_KEY_ID=...
 *   R2_SECRET_ACCESS_KEY=...
 *   R2_BUCKET=johnny-gs
 *   R2_PUBLIC_BASE=https://b48b8db5523423efbc98e06efa3ca805.r2.cloudflarestorage.com
 *   NEXT_PUBLIC_SUPABASE_URL=https://kvirwlcodrpwnwzvfcqr.supabase.co
 *   SUPABASE_SERVICE_ROLE_KEY=...
 */
import { config } from 'dotenv';
import { resolve } from 'path';
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { createClient } from '@supabase/supabase-js';
import { glob } from 'glob';
import path from 'path';

const envLocal = resolve(process.cwd(), '.env.local');
if (existsSync(envLocal)) config({ path: envLocal });
else config();

const DEFAULT_R2_BASE = 'https://b48b8db5523423efbc98e06efa3ca805.r2.cloudflarestorage.com';
const R2_ENDPOINT = process.env.R2_ENDPOINT || DEFAULT_R2_BASE;
const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID;
const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY;
const R2_BUCKET = process.env.R2_BUCKET || 'johnny-gs';
const R2_PUBLIC_BASE = (process.env.R2_PUBLIC_BASE || R2_ENDPOINT).replace(/\/$/, '');
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const SUPABASE_ORIGIN = 'https://kvirwlcodrpwnwzvfcqr.supabase.co';
const SUPABASE_STORAGE_BASE = `${SUPABASE_ORIGIN}/storage/v1/object/public`;
const SUPABASE_BUCKETS = [{ name: 'gallery', prefix: 'johnny-gs-brunch/gallery' }];

const IMAGE_URL_REGEX = /https?:\/\/[^"'\s)]+?\.(?:jpg|jpeg|png|webp|gif|svg)(?:\?[^"'\s)]*)?/gi;

const CONTENT_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
};

interface MigrationItem {
  oldUrl: string;
  newUrl: string;
  r2Key: string;
}

function getContentType(filePath: string) {
  const ext = path.extname(filePath).toLowerCase().replace('.', '');
  return CONTENT_TYPES[ext] || 'application/octet-stream';
}

function encodeObjectPath(objectName: string) {
  return objectName.split('/').map(encodeURIComponent).join('/');
}

function normalizeObjectName(name: string) {
  return name.split('/').map((segment) => {
    try {
      return decodeURIComponent(segment);
    } catch {
      return segment;
    }
  }).join('/');
}

function getSupabasePublicUrl(bucket: string, objectName: string) {
  return `${SUPABASE_STORAGE_BASE}/${bucket}/${encodeObjectPath(objectName)}`;
}

function getR2PublicUrl(bucket: string, objectName: string) {
  return `${R2_PUBLIC_BASE}/${R2_BUCKET}/${bucket}/${encodeObjectPath(objectName)}`;
}

function getR2ExternalUrl(r2Key: string) {
  return `${R2_PUBLIC_BASE}/${R2_BUCKET}/${r2Key}`;
}

function getS3Client() {
  if (!R2_ENDPOINT || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) {
    throw new Error('R2_ENDPOINT, R2_ACCESS_KEY_ID, and R2_SECRET_ACCESS_KEY must be set in .env.local');
  }
  return new S3Client({
    region: 'auto',
    endpoint: R2_ENDPOINT,
    forcePathStyle: true,
    credentials: {
      accessKeyId: R2_ACCESS_KEY_ID,
      secretAccessKey: R2_SECRET_ACCESS_KEY,
    },
  });
}

function getSupabaseClient() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env.local');
  }
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function downloadBuffer(url: string, dryRun: boolean) {
  if (dryRun) return Buffer.from([]);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to download ${url}: ${res.status} ${res.statusText}`);
  return Buffer.from(await res.arrayBuffer());
}

async function uploadBuffer(s3: S3Client | undefined, key: string, buffer: Buffer, contentType: string, dryRun: boolean) {
  if (dryRun) return;
  if (!s3) throw new Error('S3 client not initialized');
  await s3.send(new PutObjectCommand({
    Bucket: R2_BUCKET,
    Key: key,
    Body: buffer,
    ContentType: contentType,
  }));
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

function collectSourceImageUrls(): Set<string> {
  const srcFiles = glob.sync('src/**/*.{ts,tsx,json,md}', {
    cwd: process.cwd(),
    ignore: ['node_modules/**', '.next/**', '.git/**', '.vercel/**'],
  });
  const rootFiles = glob.sync('*.{json,md}', {
    cwd: process.cwd(),
    ignore: ['package-lock.json', 'firebase-*.json', 'tsconfig.tsbuildinfo', 'node_modules/**', '.next/**', '.git/**', '.vercel/**'],
  });

  const urls = new Set<string>();
  for (const file of [...srcFiles, ...rootFiles]) {
    const content = readFileSync(file, 'utf-8');
    const matches = content.match(IMAGE_URL_REGEX) || [];
    for (const url of matches) {
      if (url.startsWith(SUPABASE_ORIGIN) || url.startsWith('https://hebbkx1anhila5yf.public.blob.vercel-storage.com')) {
        urls.add(url);
      }
    }
  }
  return urls;
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  if (dryRun) console.log('🏃 Dry run: no uploads or file changes will be made.\n');

  const s3 = dryRun ? undefined : getS3Client();
  const supabase = getSupabaseClient();

  console.log('🔍 Collecting source image URLs and Supabase objects...');
  const sourceUrls = collectSourceImageUrls();

  const uploadQueue: (MigrationItem & { bucket?: string; objectName?: string })[] = [];
  const sourceToR2 = new Map<string, string>();
  const baseReplacements = new Map<string, string>();

  for (const { name: bucket, prefix } of SUPABASE_BUCKETS) {
    const r2Base = `${R2_PUBLIC_BASE}/${R2_BUCKET}/${bucket}`;
    baseReplacements.set(`${SUPABASE_STORAGE_BASE}/${bucket}`, r2Base);

    const listed = await listSupabaseObjects(supabase, bucket, prefix);
    for (const objectName of listed) {
      const oldUrl = getSupabasePublicUrl(bucket, objectName);
      const r2Key = `${bucket}/${objectName}`;
      const newUrl = getR2PublicUrl(bucket, objectName);
      uploadQueue.push({ oldUrl, newUrl, r2Key, bucket, objectName });
    }
  }

  for (const oldUrl of sourceUrls) {
    if (oldUrl.startsWith(SUPABASE_ORIGIN)) continue;
    const url = new URL(oldUrl);
    const fileName = path.basename(url.pathname);
    const r2Key = `external/${fileName}`;
    const newUrl = getR2ExternalUrl(r2Key);
    uploadQueue.push({ oldUrl, newUrl, r2Key });
  }

  console.log(`📦 ${uploadQueue.length} object(s) queued for upload to ${R2_BUCKET}.\n`);

  let uploaded = 0;
  let failed = 0;
  for (let i = 0; i < uploadQueue.length; i++) {
    const item = uploadQueue[i];
    console.log(`[${i + 1}/${uploadQueue.length}] ${item.r2Key}`);
    try {
      const buffer = await downloadBuffer(item.oldUrl, dryRun);
      await uploadBuffer(s3, item.r2Key, buffer, getContentType(item.r2Key), dryRun);
      uploaded++;
      if (item.r2Key.startsWith('external/')) {
        sourceToR2.set(item.oldUrl, item.newUrl);
      }
      console.log(`  ✓ ${item.newUrl}`);
    } catch (err: any) {
      failed++;
      console.error(`  ✗ ${err.message}`);
    }
  }

  console.log('\n📝 Replacing image URLs in source files...');
  const srcFiles = glob.sync('src/**/*.{ts,tsx,json,md}', {
    cwd: process.cwd(),
    ignore: ['node_modules/**', '.next/**', '.git/**', '.vercel/**'],
  });
  const rootFiles = glob.sync('*.{json,md}', {
    cwd: process.cwd(),
    ignore: ['package-lock.json', 'firebase-*.json', 'tsconfig.tsbuildinfo', 'node_modules/**', '.next/**', '.git/**', '.vercel/**'],
  });

  let updatedFiles = 0;
  for (const file of [...srcFiles, ...rootFiles]) {
    let content = readFileSync(file, 'utf-8');
    let updated = false;

    for (const [oldBase, newBase] of baseReplacements) {
      if (content.includes(oldBase)) {
        content = content.split(oldBase).join(newBase);
        updated = true;
      }
    }

    for (const [oldUrl, newUrl] of sourceToR2) {
      if (!content.includes(oldUrl)) continue;
      content = content.split(oldUrl).join(newUrl);
      updated = true;
    }

    if (updated) {
      updatedFiles++;
      if (!dryRun) {
        writeFileSync(file, content, 'utf-8');
        console.log(`  ✓ ${file}`);
      } else {
        console.log(`  (dry-run) ${file}`);
      }
    }
  }

  const report = {
    runAt: new Date().toISOString(),
    dryRun,
    r2Bucket: R2_BUCKET,
    r2PublicBase: R2_PUBLIC_BASE,
    totalObjects: uploadQueue.length,
    uploaded,
    failed,
    objects: uploadQueue.map((item) => ({
      r2Key: item.r2Key,
      newUrl: item.newUrl,
      source: item.oldUrl,
    })),
  };
  const reportPath = 'supabase-to-r2-migration-report.json';
  if (!dryRun) writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8');

  console.log(`\n${dryRun ? 'Dry run complete' : 'Migration complete'}:`);
  console.log(`  - Queued: ${uploadQueue.length}`);
  console.log(`  - ${dryRun ? 'Would upload' : 'Uploaded'}: ${uploaded}`);
  console.log(`  - ${dryRun ? 'Would fail' : 'Failed'}: ${failed}`);
  console.log(`  - ${dryRun ? 'Would update' : 'Files updated'}: ${updatedFiles}`);
  if (!dryRun) console.log(`  - Report saved to: ${reportPath}`);
}

main().catch((err) => {
  console.error('❌', err);
  process.exit(1);
});

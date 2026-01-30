#!/usr/bin/env node

/**
 * Script to remove a menu item from the database
 * 
 * Removes "Johnny G's Philly Steak" by archiving it (soft delete)
 * or permanently deleting it (hard delete) based on flags
 * 
 * Usage:
 *   npx tsx scripts/remove-menu-item.ts --dry-run              (preview changes)
 *   npx tsx scripts/remove-menu-item.ts                       (archive item - default)
 *   npx tsx scripts/remove-menu-item.ts --hard-delete        (permanently delete)
 */

// Load environment variables from .env.local FIRST
import * as dotenv from 'dotenv'
import * as path from 'path'
dotenv.config({ path: path.join(process.cwd(), '.env.local') })

// Create Supabase admin client directly to ensure env vars are loaded
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:54321'
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseServiceRoleKey) {
  throw new Error('SUPABASE_SERVICE_ROLE_KEY is required. Please check your .env.local file.')
}

const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
})

// Items to remove
const ITEMS_TO_REMOVE = [
  "Johnny G's Philly Steak",
  "Corned Beef Pickled Cabbage Roll"
]

interface MenuItem {
  id: number
  name: string
  description: string | null
  price_cents: number | null
  menu_category_id: number | null
  category_name?: string
  is_archived: boolean
  is_visible: boolean
}

/**
 * Format price in cents to dollars for display
 */
function formatPrice(cents: number | null): string {
  if (cents === null) return 'N/A'
  return `$${(cents / 100).toFixed(2)}`
}

/**
 * Find menu items by names
 */
async function findMenuItems(itemNames: string[]): Promise<MenuItem[]> {
  // Get all menu items matching the names
  const { data: items, error: itemsError } = await supabaseAdmin
    .from('menu_items')
    .select('id, name, description, price_cents, menu_category_id, is_archived, is_visible')
    .in('name', itemNames)

  if (itemsError) {
    throw new Error(`Failed to fetch menu items: ${itemsError.message}`)
  }

  if (!items || items.length === 0) {
    return []
  }

  // Get all unique category IDs
  const categoryIds = [...new Set(items.map((item: any) => item.menu_category_id).filter(Boolean))]
  
  // Fetch category names
  const categoryMap = new Map<number, string>()
  if (categoryIds.length > 0) {
    const { data: categories, error: categoryError } = await supabaseAdmin
      .from('menu_categories')
      .select('id, name')
      .in('id', categoryIds)

    if (!categoryError && categories) {
      categories.forEach((cat: any) => {
        categoryMap.set(cat.id, cat.name)
      })
    }
  }

  // Transform items with category names
  return items.map((item: any) => ({
    id: item.id,
    name: item.name,
    description: item.description,
    price_cents: item.price_cents,
    menu_category_id: item.menu_category_id,
    category_name: item.menu_category_id ? (categoryMap.get(item.menu_category_id) || 'Unknown') : 'Unknown',
    is_archived: item.is_archived || false,
    is_visible: item.is_visible !== false
  }))
}

/**
 * Archive a menu item (soft delete)
 */
async function archiveMenuItem(itemId: number): Promise<boolean> {
  const { error } = await supabaseAdmin
    .from('menu_items')
    .update({
      is_archived: true,
      is_visible: false
    })
    .eq('id', itemId)

  if (error) {
    console.error(`  ❌ Error archiving item ${itemId}: ${error.message}`)
    return false
  }

  return true
}

/**
 * Permanently delete a menu item (hard delete)
 */
async function deleteMenuItem(itemId: number): Promise<boolean> {
  const { error } = await supabaseAdmin
    .from('menu_items')
    .delete()
    .eq('id', itemId)

  if (error) {
    console.error(`  ❌ Error deleting item ${itemId}: ${error.message}`)
    return false
  }

  return true
}

/**
 * Main function to remove menu items
 */
async function removeMenuItems(dryRun: boolean = false, hardDelete: boolean = false): Promise<void> {
  console.log('='.repeat(60))
  console.log('Remove Menu Items Script')
  console.log('='.repeat(60))
  console.log(`Mode: ${dryRun ? 'DRY RUN (no changes will be made)' : 'LIVE (changes will be saved)'}`)
  console.log(`Action: ${hardDelete ? 'PERMANENT DELETE' : 'ARCHIVE (soft delete)'}`)
  console.log(`Items to remove: ${ITEMS_TO_REMOVE.length}`)
  ITEMS_TO_REMOVE.forEach((name, idx) => {
    console.log(`   ${idx + 1}. ${name}`)
  })
  console.log('='.repeat(60))
  console.log()

  try {
    // Find the items
    console.log(`Searching for ${ITEMS_TO_REMOVE.length} item(s)...`)
    const items = await findMenuItems(ITEMS_TO_REMOVE)

    if (items.length === 0) {
      console.log(`⚠️  No items found in the database.`)
      return
    }

    // Show found items
    console.log(`✅ Found ${items.length} item(s):\n`)
    items.forEach((item, idx) => {
      console.log(`${idx + 1}. ${item.name}`)
      console.log(`   ID: ${item.id}`)
      console.log(`   Category: ${item.category_name}`)
      console.log(`   Price: ${formatPrice(item.price_cents)}`)
      console.log(`   Description: ${item.description || 'N/A'}`)
      console.log(`   Currently archived: ${item.is_archived ? 'Yes' : 'No'}`)
      console.log(`   Currently visible: ${item.is_visible ? 'Yes' : 'No'}`)
      console.log()
    })

    // Check for missing items
    const foundNames = new Set(items.map(item => item.name))
    const missingItems = ITEMS_TO_REMOVE.filter(name => !foundNames.has(name))
    if (missingItems.length > 0) {
      console.log(`⚠️  The following items were not found:`)
      missingItems.forEach(name => console.log(`   - ${name}`))
      console.log()
    }

    // Filter out already archived items (unless hard delete)
    const itemsToProcess = items.filter(item => {
      if (item.is_archived && !hardDelete) {
        console.log(`⚠️  "${item.name}" is already archived. Skipping.`)
        return false
      }
      return true
    })

    if (itemsToProcess.length === 0) {
      console.log('⚠️  No items to process (all are already archived).')
      if (!hardDelete) {
        console.log('   Use --hard-delete to permanently remove archived items from the database.')
      }
      return
    }

    console.log(`📝 Processing ${itemsToProcess.length} item(s):\n`)

    let successCount = 0
    let errorCount = 0

    // Process each item
    for (const item of itemsToProcess) {
      if (dryRun) {
        if (hardDelete) {
          console.log(`  [DRY RUN] Would permanently delete: ${item.name} (ID: ${item.id})`)
        } else {
          console.log(`  [DRY RUN] Would archive: ${item.name} (ID: ${item.id})`)
        }
        successCount++
      } else {
        let success = false
        if (hardDelete) {
          console.log(`  Permanently deleting: ${item.name}...`)
          success = await deleteMenuItem(item.id)
          if (success) {
            console.log(`    ✅ Deleted successfully`)
            successCount++
          } else {
            errorCount++
          }
        } else {
          console.log(`  Archiving: ${item.name}...`)
          success = await archiveMenuItem(item.id)
          if (success) {
            console.log(`    ✅ Archived successfully`)
            successCount++
          } else {
            errorCount++
          }
        }
      }
      console.log()
    }

    console.log('='.repeat(60))
    console.log('Summary')
    console.log('='.repeat(60))
    console.log(`Items searched: ${ITEMS_TO_REMOVE.length}`)
    console.log(`Items found: ${items.length}`)
    console.log(`Items to process: ${itemsToProcess.length}`)
    if (dryRun) {
      console.log(`Items that would be ${hardDelete ? 'deleted' : 'archived'}: ${successCount}`)
      console.log('\n⚠️  This was a DRY RUN. No changes were made to the database.')
      console.log('Run without --dry-run to apply changes.')
    } else {
      console.log(`Items ${hardDelete ? 'deleted' : 'archived'} successfully: ${successCount}`)
      console.log(`Items with errors: ${errorCount}`)
    }
    console.log('='.repeat(60))

  } catch (error) {
    console.error('\n❌ Error:', error instanceof Error ? error.message : 'Unknown error')
    process.exit(1)
  }
}

// Parse command line arguments
const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run') || args.includes('-d')
const hardDelete = args.includes('--hard-delete') || args.includes('--delete')

// Run the script
removeMenuItems(dryRun, hardDelete)
  .then(() => {
    console.log('\n✅ Script completed successfully')
    process.exit(0)
  })
  .catch((error) => {
    console.error('\n❌ Script failed:', error)
    process.exit(1)
  })

#!/usr/bin/env node

/**
 * Script to update menu item prices based on category-specific increases
 * 
 * Price Updates:
 * - All Breakfast items: +$1.00
 * - Eggs Benedict: +$2.00
 * - Omelettes: +$1.00
 * - Burgers: +$2.00
 * - Salads: +$1.00
 * - All Entrées: +$2.00
 * 
 * Usage:
 *   npx tsx scripts/update-menu-prices.ts --dry-run  (preview changes)
 *   npx tsx scripts/update-menu-prices.ts            (execute changes)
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

// Category slugs and their corresponding price increases (in cents)
const PRICE_INCREASES: Record<string, number> = {
  'basic': 100,            // +$1.00 (Breakfast Tea/Coffee)
  'breakfast': 100,        // +$1.00
  'eggs_benedict': 200,   // +$2.00
  'omelettes': 100,       // +$1.00
  'burgers': 200,         // +$2.00
  'salads': 100,          // +$1.00
  'lunch_entree': 200     // +$2.00
}

// Category slugs to process
const CATEGORY_SLUGS = Object.keys(PRICE_INCREASES)

interface MenuItem {
  id: number
  name: string
  price_cents: number | null
  menu_category_id: number | null
  category_slug?: string
  category_name?: string
  price_increase_cents?: number
}

/**
 * Format price in cents to dollars for display
 */
function formatPrice(cents: number | null): string {
  if (cents === null) return 'N/A'
  return `$${(cents / 100).toFixed(2)}`
}

/**
 * Query menu items from the database for all relevant categories
 */
async function getMenuItems(): Promise<MenuItem[]> {
  // First, get the category IDs for all relevant categories
  const { data: categories, error: categoryError } = await supabaseAdmin
    .from('menu_categories')
    .select('id, slug, name')
    .in('slug', CATEGORY_SLUGS)

  if (categoryError) {
    throw new Error(`Failed to fetch categories: ${categoryError.message}`)
  }

  if (!categories || categories.length === 0) {
    return []
  }

  const categoryIds = categories.map(cat => cat.id)
  const categoryMap = new Map(categories.map(cat => [cat.id, cat]))

  // Then, get menu items in those categories
  const { data: items, error: itemsError } = await supabaseAdmin
    .from('menu_items')
    .select('id, name, price_cents, menu_category_id')
    .in('menu_category_id', categoryIds)
    .is('is_archived', false)

  if (itemsError) {
    throw new Error(`Failed to fetch menu items: ${itemsError.message}`)
  }

  // Transform the data to include category information and price increase
  return (items || []).map((item: any) => {
    const category = categoryMap.get(item.menu_category_id)
    const categorySlug = category?.slug || ''
    const priceIncrease = PRICE_INCREASES[categorySlug] || 0

    return {
      id: item.id,
      name: item.name,
      price_cents: item.price_cents,
      menu_category_id: item.menu_category_id,
      category_slug: category?.slug,
      category_name: category?.name,
      price_increase_cents: priceIncrease
    }
  })
}

/**
 * Update a single menu item's price
 */
async function updateMenuItemPrice(itemId: number, newPriceCents: number): Promise<boolean> {
  const { error } = await supabaseAdmin
    .from('menu_items')
    .update({ price_cents: newPriceCents })
    .eq('id', itemId)

  if (error) {
    console.error(`  ❌ Error updating item ${itemId}: ${error.message}`)
    return false
  }

  return true
}

/**
 * Main function to update menu prices
 */
async function updateMenuPrices(dryRun: boolean = false): Promise<void> {
  console.log('='.repeat(60))
  console.log('Menu Price Update Script')
  console.log('='.repeat(60))
  console.log(`Mode: ${dryRun ? 'DRY RUN (no changes will be made)' : 'LIVE (changes will be saved)'}`)
  console.log('\nPrice Updates:')
  console.log('  - Basic (Breakfast Tea/Coffee): +$1.00')
  console.log('  - All Breakfast items: +$1.00')
  console.log('  - Eggs Benedict: +$2.00')
  console.log('  - Omelettes: +$1.00')
  console.log('  - Burgers: +$2.00')
  console.log('  - Salads: +$1.00')
  console.log('  - All Entrées: +$2.00')
  console.log('='.repeat(60))
  console.log()

  try {
    // Fetch menu items
    console.log('Fetching menu items...')
    const items = await getMenuItems()

    if (items.length === 0) {
      console.log('⚠️  No menu items found in the specified categories.')
      return
    }

    console.log(`✅ Found ${items.length} menu item(s)\n`)

    // Filter items with valid prices and price increases
    const itemsToUpdate = items.filter(
      item => item.price_cents !== null && 
              item.price_cents !== undefined && 
              item.price_increase_cents !== undefined &&
              item.price_increase_cents > 0
    )
    const itemsWithoutPrices = items.filter(
      item => item.price_cents === null || item.price_cents === undefined
    )
    const itemsWithoutIncreases = items.filter(
      item => !item.price_increase_cents || item.price_increase_cents === 0
    )

    if (itemsWithoutPrices.length > 0) {
      console.log(`⚠️  ${itemsWithoutPrices.length} item(s) without prices (will be skipped):`)
      itemsWithoutPrices.forEach(item => {
        console.log(`   - ${item.name} (ID: ${item.id}, Category: ${item.category_name || 'N/A'})`)
      })
      console.log()
    }

    if (itemsWithoutIncreases.length > 0) {
      console.log(`⚠️  ${itemsWithoutIncreases.length} item(s) in categories without price increases (will be skipped):`)
      itemsWithoutIncreases.forEach(item => {
        console.log(`   - ${item.name} (ID: ${item.id}, Category: ${item.category_name || 'N/A'})`)
      })
      console.log()
    }

    if (itemsToUpdate.length === 0) {
      console.log('⚠️  No items to update.')
      return
    }

    // Group items by category for better reporting
    const itemsByCategory = new Map<string, MenuItem[]>()
    itemsToUpdate.forEach(item => {
      const categoryKey = item.category_name || 'Unknown'
      if (!itemsByCategory.has(categoryKey)) {
        itemsByCategory.set(categoryKey, [])
      }
      itemsByCategory.get(categoryKey)!.push(item)
    })

    console.log(`📝 Updating ${itemsToUpdate.length} item(s) across ${itemsByCategory.size} category/categories:\n`)

    let successCount = 0
    let errorCount = 0

    // Process items by category
    for (const [categoryName, categoryItems] of itemsByCategory.entries()) {
      console.log(`Category: ${categoryName}`)
      console.log(`  Items: ${categoryItems.length}`)
      console.log()

      // Process each item in the category
      for (const item of categoryItems) {
        const oldPriceCents = item.price_cents!
        const increaseCents = item.price_increase_cents!
        const newPriceCents = oldPriceCents + increaseCents

        console.log(`  ${item.name}`)
        console.log(`    Current price: ${formatPrice(oldPriceCents)}`)
        console.log(`    Increase: ${formatPrice(increaseCents)}`)
        console.log(`    New price: ${formatPrice(newPriceCents)}`)

        if (dryRun) {
          console.log(`    [DRY RUN] Would update item ID ${item.id}`)
          successCount++
        } else {
          const success = await updateMenuItemPrice(item.id, newPriceCents)
          if (success) {
            console.log(`    ✅ Updated successfully`)
            successCount++
          } else {
            errorCount++
          }
        }
        console.log()
      }
    }

    // Summary
    console.log('='.repeat(60))
    console.log('Summary')
    console.log('='.repeat(60))
    console.log(`Total items found: ${items.length}`)
    console.log(`Items to update: ${itemsToUpdate.length}`)
    console.log(`Items without prices: ${itemsWithoutPrices.length}`)
    console.log(`Items without price increases: ${itemsWithoutIncreases.length}`)
    if (dryRun) {
      console.log(`Items that would be updated: ${successCount}`)
      console.log('\n⚠️  This was a DRY RUN. No changes were made to the database.')
      console.log('Run without --dry-run to apply changes.')
    } else {
      console.log(`Items updated successfully: ${successCount}`)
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

// Run the script
updateMenuPrices(dryRun)
  .then(() => {
    console.log('\n✅ Script completed successfully')
    process.exit(0)
  })
  .catch((error) => {
    console.error('\n❌ Script failed:', error)
    process.exit(1)
  })

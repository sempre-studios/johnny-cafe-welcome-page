#!/usr/bin/env node

/**
 * Script to revert the last price update (second run) and only update Breakfast Tea/Coffee
 * 
 * This reverts the second run's price increases:
 * - Breakfast items: -$1.00
 * - Eggs Benedict: -$2.00
 * - Omelettes: -$1.00
 * - Burgers: -$2.00
 * - Salads: -$1.00
 * - Lunch Entree: -$2.00
 * - Basic: -$1.00 (will be handled separately)
 * 
 * Then applies +$1.00 only to Breakfast Tea/Coffee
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

// Category slugs and their corresponding price decreases to revert (in cents)
const PRICE_DECREASES: Record<string, number> = {
  'breakfast': 100,        // -$1.00 (revert second run)
  'eggs_benedict': 200,   // -$2.00 (revert second run)
  'omelettes': 100,       // -$1.00 (revert second run)
  'burgers': 200,         // -$2.00 (revert second run)
  'salads': 100,          // -$1.00 (revert second run)
  'lunch_entree': 200     // -$2.00 (revert second run)
  // Note: 'basic' is handled separately - we'll revert it and then add +$1.00 only to Breakfast Tea/Coffee
}

// Category slugs to process (excluding basic for now)
const CATEGORY_SLUGS = Object.keys(PRICE_DECREASES)

interface MenuItem {
  id: number
  name: string
  price_cents: number | null
  menu_category_id: number | null
  category_slug?: string
  category_name?: string
  price_decrease_cents?: number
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

  // Transform the data to include category information and price decrease
  return (items || []).map((item: any) => {
    const category = categoryMap.get(item.menu_category_id)
    const categorySlug = category?.slug || ''
    const priceDecrease = PRICE_DECREASES[categorySlug] || 0

    return {
      id: item.id,
      name: item.name,
      price_cents: item.price_cents,
      menu_category_id: item.menu_category_id,
      category_slug: category?.slug,
      category_name: category?.name,
      price_decrease_cents: priceDecrease
    }
  })
}

/**
 * Get Breakfast Tea/Coffee item specifically
 */
async function getBreakfastTeaCoffee(): Promise<MenuItem | null> {
  // Get the basic category
  const { data: categories, error: categoryError } = await supabaseAdmin
    .from('menu_categories')
    .select('id, slug, name')
    .eq('slug', 'basic')
    .limit(1)

  if (categoryError || !categories || categories.length === 0) {
    return null
  }

  const categoryId = categories[0].id

  // Get the Breakfast Tea/Coffee item
  const { data: items, error: itemsError } = await supabaseAdmin
    .from('menu_items')
    .select('id, name, price_cents, menu_category_id')
    .eq('menu_category_id', categoryId)
    .eq('name', 'Breakfast Tea/Coffee')
    .is('is_archived', false)
    .limit(1)

  if (itemsError || !items || items.length === 0) {
    return null
  }

  return {
    id: items[0].id,
    name: items[0].name,
    price_cents: items[0].price_cents,
    menu_category_id: items[0].menu_category_id,
    category_slug: 'basic',
    category_name: categories[0].name,
    price_decrease_cents: 100 // Will revert -$1.00, then we'll add +$1.00 back
  }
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
 * Main function to revert price updates
 */
async function revertPriceUpdates(dryRun: boolean = false): Promise<void> {
  console.log('='.repeat(60))
  console.log('Revert Last Price Update Script')
  console.log('='.repeat(60))
  console.log(`Mode: ${dryRun ? 'DRY RUN (no changes will be made)' : 'LIVE (changes will be saved)'}`)
  console.log('\nThis will:')
  console.log('  1. Revert second run price increases for all categories')
  console.log('  2. Revert Breakfast Tea/Coffee by -$1.00')
  console.log('  3. Then apply +$1.00 only to Breakfast Tea/Coffee')
  console.log('='.repeat(60))
  console.log()

  try {
    // Step 1: Revert all categories except basic
    console.log('Step 1: Reverting price increases for all categories (except Basic)...')
    const items = await getMenuItems()

    if (items.length > 0) {
      console.log(`✅ Found ${items.length} menu item(s) to revert\n`)

      const itemsToRevert = items.filter(
        item => item.price_cents !== null && 
                item.price_cents !== undefined && 
                item.price_decrease_cents !== undefined &&
                item.price_decrease_cents > 0
      )

      if (itemsToRevert.length > 0) {
        console.log(`📝 Reverting ${itemsToRevert.length} item(s):\n`)

        let successCount = 0
        let errorCount = 0

        for (const item of itemsToRevert) {
          const oldPriceCents = item.price_cents!
          const decreaseCents = item.price_decrease_cents!
          const newPriceCents = oldPriceCents - decreaseCents

          console.log(`  ${item.name} (${item.category_name})`)
          console.log(`    Current price: ${formatPrice(oldPriceCents)}`)
          console.log(`    Decrease: ${formatPrice(decreaseCents)}`)
          console.log(`    New price: ${formatPrice(newPriceCents)}`)

          if (dryRun) {
            console.log(`    [DRY RUN] Would update item ID ${item.id}`)
            successCount++
          } else {
            const success = await updateMenuItemPrice(item.id, newPriceCents)
            if (success) {
              console.log(`    ✅ Reverted successfully`)
              successCount++
            } else {
              errorCount++
            }
          }
          console.log()
        }

        console.log(`Reverted ${successCount} items, ${errorCount} errors\n`)
      }
    }

    // Step 2: Handle Breakfast Tea/Coffee
    console.log('Step 2: Handling Breakfast Tea/Coffee...')
    const teaCoffee = await getBreakfastTeaCoffee()

    if (!teaCoffee) {
      console.log('⚠️  Breakfast Tea/Coffee item not found.')
    } else {
      const oldPriceCents = teaCoffee.price_cents!
      // Revert -$1.00 (from second run), then add +$1.00 = net 0 change from first run
      // But we want it to be +$1.00 from original, so:
      // Current: $2.25 (after two runs: original $1.25 + $1.00 + $1.00)
      // Target: $2.25 (original $1.25 + $1.00)
      // So we need to revert -$1.00 to get to $2.25, which is correct
      // Actually wait, let me recalculate:
      // Original: $1.25
      // After first run: $2.25 (+$1.00)
      // After second run: $2.25 (+$1.00 again, but wait that doesn't make sense)
      // Actually, the second run would have increased it from $2.25 to $3.25 if it ran
      // But the output shows it went from $1.25 to $2.25, which means the second run didn't actually increase it
      // Let me check the output again... The output shows "Current price: $1.25" then "New price: $2.25"
      // So the second run increased it from $1.25 to $2.25
      // But wait, if the first run already increased it, it should have been $2.25 already
      // Unless... the first run didn't include basic category, so it stayed at $1.25
      // Then the second run (with basic added) increased it from $1.25 to $2.25
      // So we need to keep it at $2.25 (which is +$1.00 from original $1.25)
      // So we don't need to revert it, we just leave it as is
      // Actually, let me re-read the user's request
      // "revert the last migration only increase 'Breakfast Tea/Coffee'"
      // So revert everything from the second run, then only increase Breakfast Tea/Coffee
      // So: revert Breakfast Tea/Coffee by -$1.00 (to get back to $1.25), then add +$1.00 (to get to $2.25)
      const revertCents = 100 // -$1.00 to revert second run
      const finalPriceCents = oldPriceCents - revertCents + 100 // revert then add +$1.00

      console.log(`  ${teaCoffee.name}`)
      console.log(`    Current price: ${formatPrice(oldPriceCents)}`)
      console.log(`    Revert: ${formatPrice(revertCents)}`)
      console.log(`    Then add: ${formatPrice(100)}`)
      console.log(`    Final price: ${formatPrice(finalPriceCents)}`)

      if (dryRun) {
        console.log(`    [DRY RUN] Would update item ID ${teaCoffee.id}`)
      } else {
        const success = await updateMenuItemPrice(teaCoffee.id, finalPriceCents)
        if (success) {
          console.log(`    ✅ Updated successfully`)
        } else {
          console.log(`    ❌ Update failed`)
        }
      }
      console.log()
    }

    console.log('='.repeat(60))
    console.log('Summary')
    console.log('='.repeat(60))
    if (dryRun) {
      console.log('⚠️  This was a DRY RUN. No changes were made to the database.')
      console.log('Run without --dry-run to apply changes.')
    } else {
      console.log('✅ Price updates reverted and Breakfast Tea/Coffee updated.')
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
revertPriceUpdates(dryRun)
  .then(() => {
    console.log('\n✅ Script completed successfully')
    process.exit(0)
  })
  .catch((error) => {
    console.error('\n❌ Script failed:', error)
    process.exit(1)
  })

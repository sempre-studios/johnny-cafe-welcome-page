#!/usr/bin/env node

/**
 * Script to add new omelette items to the menu
 * 
 * Adds:
 * - Indian Omelette - $16.99
 * - Wild Mushroom Omelette - $16.99
 * 
 * Usage:
 *   npx tsx scripts/add-omelette-items.ts --dry-run  (preview changes)
 *   npx tsx scripts/add-omelette-items.ts              (execute changes)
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

const BUSINESS_SLUG = 'johnny-gs-brunch'
const CATEGORY_SLUG = 'omelettes'

// New items to add
const NEW_ITEMS = [
  {
    name: 'Indian Omelette',
    price: 16.99,
    description: 'Eggs cooked with Indian spices, bell peppers, onions, and tomatoes.'
  },
  {
    name: 'Wild Mushroom Omelette',
    price: 16.99,
    description: 'Eggs cooked with wild mushrooms and Swiss cheese.'
  }
]

interface MenuItem {
  id: number
  name: string
  price_cents: number | null
  description: string | null
}

/**
 * Format price in cents to dollars for display
 */
function formatPrice(cents: number | null): string {
  if (cents === null) return 'N/A'
  return `$${(cents / 100).toFixed(2)}`
}

/**
 * Get the menu ID and omelettes category ID
 */
async function getMenuAndCategoryIds(): Promise<{ menuId: number; categoryId: number }> {
  // First, get the business ID
  const { data: business, error: businessError } = await supabaseAdmin
    .from('businesses')
    .select('id')
    .eq('slug', BUSINESS_SLUG)
    .limit(1)

  if (businessError || !business || business.length === 0) {
    throw new Error(`Business with slug "${BUSINESS_SLUG}" not found.`)
  }

  const businessId = business[0].id

  // Get the Breakfast menu
  const { data: menus, error: menusError } = await supabaseAdmin
    .from('menus')
    .select('id')
    .eq('business_id', businessId)
    .eq('name', 'Breakfast')
    .limit(1)

  if (menusError || !menus || menus.length === 0) {
    throw new Error('Breakfast menu not found.')
  }

  const menuId = menus[0].id

  // Get the omelettes category
  const { data: categories, error: categoryError } = await supabaseAdmin
    .from('menu_categories')
    .select('id')
    .eq('menu_id', menuId)
    .eq('slug', CATEGORY_SLUG)
    .limit(1)

  if (categoryError || !categories || categories.length === 0) {
    throw new Error(`Category with slug "${CATEGORY_SLUG}" not found.`)
  }

  return { menuId, categoryId: categories[0].id }
}

/**
 * Get the next position for new items in the category
 */
async function getNextPosition(categoryId: number): Promise<number> {
  const { data: items, error } = await supabaseAdmin
    .from('menu_items')
    .select('position')
    .eq('menu_category_id', categoryId)
    .order('position', { ascending: false })
    .limit(1)

  if (error) {
    console.warn('Could not determine next position, using 0:', error.message)
    return 0
  }

  if (!items || items.length === 0) {
    return 0
  }

  return (items[0].position || 0) + 1
}

/**
 * Check if an item already exists
 */
async function itemExists(name: string, menuId: number): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .from('menu_items')
    .select('id')
    .eq('name', name)
    .eq('menu_id', menuId)
    .limit(1)

  if (error) {
    throw new Error(`Error checking if item exists: ${error.message}`)
  }

  return data && data.length > 0
}

/**
 * Create a menu item
 */
async function createMenuItem(
  menuId: number,
  categoryId: number,
  item: typeof NEW_ITEMS[0],
  position: number
): Promise<boolean> {
  const { error } = await supabaseAdmin
    .from('menu_items')
    .insert({
      menu_id: menuId,
      menu_category_id: categoryId,
      name: item.name,
      description: item.description,
      price_cents: Math.round(item.price * 100),
      is_visible: true,
      is_archived: false,
      position: position
    })

  if (error) {
    console.error(`  ❌ Error creating item "${item.name}": ${error.message}`)
    return false
  }

  return true
}

/**
 * Main function to add omelette items
 */
async function addOmeletteItems(dryRun: boolean = false): Promise<void> {
  console.log('='.repeat(60))
  console.log('Add Omelette Items Script')
  console.log('='.repeat(60))
  console.log(`Mode: ${dryRun ? 'DRY RUN (no changes will be made)' : 'LIVE (changes will be saved)'}`)
  console.log(`Items to add: ${NEW_ITEMS.length}`)
  NEW_ITEMS.forEach((item, idx) => {
    console.log(`   ${idx + 1}. ${item.name} - ${formatPrice(Math.round(item.price * 100))}`)
  })
  console.log('='.repeat(60))
  console.log()

  try {
    // Get the menu ID and omelettes category ID
    console.log(`Finding menu and "${CATEGORY_SLUG}" category...`)
    const { menuId, categoryId } = await getMenuAndCategoryIds()
    console.log(`✅ Found menu ID: ${menuId}`)
    console.log(`✅ Found category ID: ${categoryId}\n`)

    // Get next position
    const startPosition = await getNextPosition(categoryId)
    console.log(`Next position: ${startPosition}\n`)

    // Process each item
    console.log(`Processing ${NEW_ITEMS.length} item(s):\n`)

    let successCount = 0
    let skippedCount = 0
    let errorCount = 0

    for (let i = 0; i < NEW_ITEMS.length; i++) {
      const item = NEW_ITEMS[i]
      const position = startPosition + i

      console.log(`${i + 1}. ${item.name}`)
      console.log(`   Price: ${formatPrice(Math.round(item.price * 100))}`)
      console.log(`   Description: ${item.description}`)
      console.log(`   Position: ${position}`)

      // Check if item already exists
      const exists = await itemExists(item.name, menuId)
      if (exists) {
        console.log(`   ⚠️  Item already exists. Skipping.`)
        skippedCount++
        console.log()
        continue
      }

      if (dryRun) {
        console.log(`   [DRY RUN] Would create item in menu ${menuId}, category ${categoryId}`)
        successCount++
      } else {
        const success = await createMenuItem(menuId, categoryId, item, position)
        if (success) {
          console.log(`   ✅ Created successfully`)
          successCount++
        } else {
          errorCount++
        }
      }
      console.log()
    }

    // Summary
    console.log('='.repeat(60))
    console.log('Summary')
    console.log('='.repeat(60))
    console.log(`Items to add: ${NEW_ITEMS.length}`)
    console.log(`Items created: ${successCount}`)
    console.log(`Items skipped (already exist): ${skippedCount}`)
    console.log(`Items with errors: ${errorCount}`)
    if (dryRun) {
      console.log('\n⚠️  This was a DRY RUN. No changes were made to the database.')
      console.log('Run without --dry-run to apply changes.')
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
addOmeletteItems(dryRun)
  .then(() => {
    console.log('\n✅ Script completed successfully')
    process.exit(0)
  })
  .catch((error) => {
    console.error('\n❌ Script failed:', error)
    process.exit(1)
  })

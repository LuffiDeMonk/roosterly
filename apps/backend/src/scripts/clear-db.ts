import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import mongoose from 'mongoose';
import connectDB from '../db/index.js';
import '../models/index.js';

interface ClearDbOptions {
  yes: boolean;
  dryRun: boolean;
  drop: boolean;
  force: boolean;
  help: boolean;
}

function parseArgs(argv: string[]): ClearDbOptions {
  const flags = new Set(argv);
  return {
    yes: flags.has('--yes') || flags.has('-y'),
    dryRun: flags.has('--dry-run'),
    drop: flags.has('--drop'),
    force: flags.has('--force'),
    help: flags.has('--help') || flags.has('-h'),
  };
}

function printHelp(): void {
  console.log(`
Roosterly Database Clear Script

Usage:
  npm run db:clear -- [options]

Options:
  -y, --yes       Skip interactive confirmation prompt
      --dry-run   Show collection document counts without deleting anything
      --drop      Drop collections instead of deleting documents (removes indexes)
      --force     Allow running when NODE_ENV=production
  -h, --help      Show this help message
`);
}

async function confirmClear(
  dbName: string,
  host: string,
  totalDocs: number,
  dropMode: boolean
): Promise<boolean> {
  if (!input.isTTY) {
    console.error(
      '❌ Refusing to clear database in non-interactive mode without --yes.'
    );
    return false;
  }

  const rl = readline.createInterface({ input, output });
  try {
    const action = dropMode ? 'DROP ALL COLLECTIONS' : 'DELETE ALL DOCUMENTS';
    const answer = await rl.question(
      `\n⚠️  About to ${action} (${totalDocs} total documents) in "${dbName}" on ${host}.\nType "yes" or "y" to confirm: `
    );
    const normalized = answer.trim().toLowerCase();
    return normalized === 'yes' || normalized === 'y';
  } finally {
    rl.close();
  }
}

async function run(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));

  if (options.help) {
    printHelp();
    return;
  }

  if (process.env.NODE_ENV === 'production' && !options.force && !options.dryRun) {
    console.error(
      '❌ Refusing to clear database while NODE_ENV=production. Pass --force to override.'
    );
    process.exitCode = 1;
    return;
  }

  await connectDB();

  const db = mongoose.connection.db;
  if (mongoose.connection.readyState !== 1 || !db) {
    console.error(
      '❌ Database connection is not active. Check MONGO_URI / MONGODB_URI in .env.'
    );
    process.exitCode = 1;
    return;
  }

  const dbName = db.databaseName;
  const host = mongoose.connection.host;

  const collections = (await db.listCollections().toArray())
    .map((c) => c.name)
    .filter((name) => !name.startsWith('system.'))
    .sort((a, b) => a.localeCompare(b));

  if (collections.length === 0) {
    console.log(`ℹ️  No user collections found in "${dbName}" (${host}).`);
    return;
  }

  const counts = await Promise.all(
    collections.map(async (name) => ({
      name,
      count: await db.collection(name).countDocuments(),
    }))
  );

  const totalDocs = counts.reduce((sum, item) => sum + item.count, 0);

  console.log(`\n📦 Target database: "${dbName}" (${host})`);
  for (const item of counts) {
    console.log(`   - ${item.name}: ${item.count} document${item.count === 1 ? '' : 's'}`);
  }
  console.log(`   Total: ${totalDocs} document${totalDocs === 1 ? '' : 's'} across ${counts.length} collections`);

  if (options.dryRun) {
    console.log('\n🔍 Dry run complete. No data was modified.');
    return;
  }

  if (totalDocs === 0 && !options.drop) {
    console.log('\n✅ Database is already empty.');
    return;
  }

  if (!options.yes) {
    const confirmed = await confirmClear(dbName, host, totalDocs, options.drop);
    if (!confirmed) {
      console.log('\n🚫 Operation cancelled. No data was modified.');
      return;
    }
  }

  let totalDeleted = 0;
  for (const item of counts) {
    if (options.drop) {
      await db.dropCollection(item.name);
      totalDeleted += item.count;
      console.log(`   🗑️  Dropped collection "${item.name}" (${item.count} docs)`);
    } else {
      const result = await db.collection(item.name).deleteMany({});
      totalDeleted += result.deletedCount;
      console.log(`   🧹 Cleared "${item.name}": ${result.deletedCount} deleted`);
    }
  }

  console.log(
    `\n✅ Database "${dbName}" cleared (${totalDeleted} document${totalDeleted === 1 ? '' : 's'} removed).`
  );
}

run()
  .catch((error) => {
    console.error('❌ Failed to clear database:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });

/**
 * One-time migration: drops the stale `tokenHash_1` unique index from
 * the refreshtokens collection that was left over from an earlier schema version.
 */
import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

const MONGO_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/codebridge';

async function fixIndexes() {
  await mongoose.connect(MONGO_URI);
  console.log('✅ MongoDB connected');

  const db = mongoose.connection.db;
  const col = db.collection('refreshtokens');

  const indexes = await col.indexes();
  console.log('Current indexes on refreshtokens:', indexes.map((i) => i.name));

  const staleIndex = indexes.find((i) => i.name === 'tokenHash_1');
  if (staleIndex) {
    await col.dropIndex('tokenHash_1');
    console.log('🗑️  Dropped stale index: tokenHash_1');
  } else {
    console.log('ℹ️  tokenHash_1 index not found — nothing to do');
  }

  // Also ensure the correct `token` unique index exists
  await col.createIndex({ token: 1 }, { unique: true, name: 'token_1' });
  console.log('✅ Ensured token_1 unique index');

  await mongoose.disconnect();
  console.log('Done.');
}

fixIndexes().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});

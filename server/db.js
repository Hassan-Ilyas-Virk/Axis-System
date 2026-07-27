import 'dotenv/config';
import mongoose from 'mongoose';

// Serverless functions may be re-invoked on a "warm" instance, so we cache the
// connection on the global object to avoid opening a new pool on every request.
let cached = global._axisMongoose;
if (!cached) {
  cached = global._axisMongoose = { conn: null, promise: null };
}

export async function connectDB() {
  if (cached.conn) return cached.conn;

  if (!cached.promise) {
    const uri = process.env.MONGO_URL;
    if (!uri) {
      throw new Error(
        'MONGO_URL is not set. Copy .env.example to .env and set your MongoDB ' +
          'connection string (or set it as an env var in the Vercel dashboard).'
      );
    }
    cached.promise = mongoose
      .connect(uri, {
        dbName: process.env.DB_NAME || 'axis_system',
        // Fail fast (well within the serverless timeout) instead of hanging.
        serverSelectionTimeoutMS: 8000,
      })
      .catch((err) => {
        // Don't cache a rejected promise — otherwise every future request on a
        // warm instance replays this failure forever (even after the cause,
        // e.g. an Atlas IP block, is fixed). Clear it so the next call retries.
        cached.promise = null;
        throw err;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}

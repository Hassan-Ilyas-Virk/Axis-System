// The one and only Vercel serverless function. Everything under /api is deployed
// as a function, so the actual app + helpers live in ../server (not deployed as
// functions) and this file just forwards requests to the Express app.
import app from '../server/app.js';

export default function handler(req, res) {
  return app(req, res);
}

// Local dev only: run the Express app as a standalone server so Vite can proxy
// /api to it. In production Vercel imports `api/index.js` as a serverless function.
import app from '../server/app.js';

const port = process.env.PORT || 3001;
app.listen(port, () => {
  console.log(`Axis API listening on http://localhost:${port}`);
});

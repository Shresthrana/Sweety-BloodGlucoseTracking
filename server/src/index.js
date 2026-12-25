import { app } from './app.js';
import { closeRedis, connectRedis } from './reportCache.js';

if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is missing. Copy .env.example to .env.');
const port = process.env.PORT || 4000;
await connectRedis();
const server = app.listen(port, () => console.log(`API running on http://localhost:${port}`));

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(async () => {
      await closeRedis();
      process.exit(0);
    });
  });
}

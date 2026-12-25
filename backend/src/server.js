import { createApp } from './app.js';

const host = '127.0.0.1';
const port = 3000;

createApp().listen(port, host, () => {
  console.log(`Freshmeat API listening on http://${host}:${port}`);
});

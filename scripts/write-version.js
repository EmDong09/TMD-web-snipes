// Runs on every Vercel deploy (see vercel.json). Writes version.json with an id that is
// different for each deployment, including a "Redeploy" of the same commit. Open tabs
// compare it with the id they started with and sign out when a new deploy goes live.
const fs = require('fs');
const path = require('path');

const version = {
  id: process.env.VERCEL_DEPLOYMENT_ID || 'local',
  commit: (process.env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 7),
  builtAt: new Date().toISOString()
};
fs.writeFileSync(path.join(__dirname, '..', 'version.json'), JSON.stringify(version) + '\n');
console.log('version.json', version);

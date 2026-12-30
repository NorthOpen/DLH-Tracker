const { existsSync } = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const root = path.resolve(__dirname,'..');
const url = pathToFileURL(path.join(root,'index.html')).href;

async function run(work) {
  const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
  const executablePath = process.env.BROWSER_EXE || (existsSync(edge) ? edge : undefined);
  const browser = await chromium.launch({executablePath,headless:true});
  try { await work(browser); }
  finally { await browser.close(); }
}

module.exports = {root,url,run};

import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import ts from 'typescript';
import { createRequire } from 'node:module';

test('Pages publisher uses trusted master and a bounded sparse storage read', () => {
  const workflow = fs.readFileSync(
    new URL('../.github/workflows/build-and-deploy-storybook.yml', import.meta.url),
    'utf8',
  );
  for (const required of [
    "workflows: ['Deploy PRs']",
    'filter: blob:none',
    'fetch-depth: 1',
    'sparse-checkout-cone-mode: false',
    'pages: write',
    'id-token: write',
    'name: github-pages',
    'cancel-in-progress: false',
    '--output _site',
  ]) {
    assert.ok(workflow.includes(required), `Missing publication contract: ${required}`);
  }
  assert.ok(!workflow.includes('JamesIves/'));
  const build = fs.readFileSync(new URL('../.github/workflows/build.yml', import.meta.url), 'utf8');
  // A caller-supplied checkout ref in a reusable build is a CodeQL cache-poisoning finding.
  assert.ok(!/ref:\s*\$\{\{\s*inputs\./.test(build), 'build.yml must not check out a caller-supplied ref');
  assert.ok(!workflow.includes('head_sha'), 'privileged publisher must not check out the PR head');
  assert.ok(!workflow.includes('contents: write'));
  for (const action of ['configure-pages', 'upload-pages-artifact', 'deploy-pages']) {
    assert.match(workflow, new RegExp(`actions/${action}@[a-f0-9]{40} # v`));
  }
});

const require = createRequire(import.meta.url);
const config = require('../.storybook/main.cjs');
const source = fs.readFileSync(new URL('../libs/documentation/src/sandbox/sandbox-utils.ts', import.meta.url), 'utf8');
const linkFunction = source.slice(source.indexOf('declare const __STACKBLITZ_MASTER_BASE__'));
const javascript = ts.transpileModule(linkFunction, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;

function link(base) {
  const context = { exports: {} };
  if (base !== undefined) context.__STACKBLITZ_MASTER_BASE__ = base;
  vm.runInNewContext(javascript, context);
  return context.exports.generateStackblitzLink('tabs', 'basic');
}

test('local and non-Storybook StackBlitz links retain relative URLs', () => {
  assert.equal(link(undefined), './assets/stackblitzes/tabs/tabs-basic/stackblitz.html');
  assert.equal(link(''), './assets/stackblitzes/tabs/tabs-basic/stackblitz.html');
});

test('Pages PR links use master examples rather than omitted preview examples', () => {
  assert.equal(link('/sam-design-system/'), '/sam-design-system/assets/stackblitzes/tabs/tabs-basic/stackblitz.html');
});

test('webpack defines master example base for either PR variable and keeps other assets preview-local', async () => {
  const saved = { GH_PAGES: process.env.GH_PAGES, pr: process.env.pr, PR: process.env.PR };
  try {
    for (const variable of ['pr', 'PR']) {
      process.env.GH_PAGES = 'true';
      delete process.env.pr;
      delete process.env.PR;
      process.env[variable] = '1766';
      const result = await config.webpackFinal({ plugins: [], module: { rules: [] } });
      assert.equal(result.plugins[0].definitions.__STACKBLITZ_MASTER_BASE__, '"/sam-design-system/"');
      assert.equal(result.module.rules[0].options.replace, '/sam-design-system/pr-preview/pr-1766/assets/');
    }
    delete process.env.pr;
    delete process.env.PR;
    const master = await config.webpackFinal({ plugins: [], module: { rules: [] } });
    assert.equal(master.plugins[0].definitions.__STACKBLITZ_MASTER_BASE__, '""');
    assert.equal(master.module.rules[0].options.replace, '/sam-design-system/assets/');
    delete process.env.GH_PAGES;
    const local = await config.webpackFinal({ plugins: [], module: { rules: [] } });
    assert.equal(local.plugins[0].definitions.__STACKBLITZ_MASTER_BASE__, '""');
    assert.deepEqual(local.module.rules, []);
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

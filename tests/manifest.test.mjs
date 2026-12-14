// Manifest compatibility lock: `node --test tests/manifest.test.mjs`.
//
// This release deliberately supports exactly two DSH versions. The test pins the
// declared range so a future edit cannot silently widen or drop one of them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
);
const SUPPORTED = '0.2.2-rc.5 || 0.3.0-rc.1';
const SUPPORTED_VERSIONS = ['0.2.2-rc.5', '0.3.0-rc.1'];
const UNSUPPORTED_VERSIONS = [
  '0.2.1-rc.5',
  '0.2.2',
  '0.2.2-rc.4',
  '0.2.2-rc.6',
  '0.3.0',
  '0.3.0-rc.2',
  '0.3.1',
  '1.0.0',
];

/** Exact-version OR matching: this release declares no ranges or wildcards. */
function accepts(version) {
  return String(pkg.engines.dsh)
    .split('||')
    .map((part) => part.trim())
    .includes(version);
}

test('engines.dsh names exactly the two supported DSH releases', () => {
  assert.equal(pkg.engines.dsh, SUPPORTED);
  for (const version of SUPPORTED_VERSIONS) assert.equal(accepts(version), true, version);
  for (const version of UNSUPPORTED_VERSIONS) assert.equal(accepts(version), false, version);
});

test('every DSH peer dependency declares the same exact pair', () => {
  const dshPeers = Object.entries(pkg.peerDependencies)
    .filter(([name]) => name.startsWith('@deepseek-ai/dsh'));
  assert.ok(dshPeers.length >= 4, JSON.stringify(dshPeers));
  for (const [name, range] of dshPeers) {
    assert.equal(range, SUPPORTED, name);
  }
});

test('the package remains a bundle with a client half', () => {
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml');
  assert.equal(pkg.dsh.client.platform, 'web');
  assert.equal(pkg.dsh.client.immediately, true);
  assert.ok(Array.isArray(pkg.dsh.client.inject));
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
});

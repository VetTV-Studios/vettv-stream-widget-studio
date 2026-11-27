import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyBuild, parseListId, latestPerChannel, buildSnapshot, normalizeArch, uupPageUrl } from '../lib/windows.ts';
import { decodeConfig, encodeConfig, defaultConfig, widgetPath, WIN_DISCLAIMER } from '../lib/config.ts';

const OFFLINE = process.env.OFFLINE === '1';
const e = (title: string, build: string, arch: string, created: number, uuid: string) => ({ title, build, arch, created, uuid });
const fixture = { jsonApiVersion: '0.2.3', response: { apiVersion: 'x', builds: [
  e('Windows 11 Insider Preview Feature Update (29712.1013)', '29712.1013', 'amd64', 1795600000, 'u-fut-amd'),
  e('Windows 11 Insider Preview Feature Update (29712.1013)', '29712.1013', 'arm64', 1795600100, 'u-fut-arm'),
  e('Windows 11 Insider Preview Feature Update (26340.10032)', '26340.10032', 'amd64', 1795599000, 'u-exp'),
  e('Windows 11 Insider Preview Feature Update (26320.10022)', '26320.10022', 'arm64', 1795598000, 'u-beta'),
  e('Preview Update for Windows 11 (26200.10075)', '26200.10075', 'amd64', 1795597000, 'u-rp'),
  e('Windows 11, version 25H2 (26200.10075) (2)', '26200.10075', 'amd64', 1795596000, 'u-ret'),
  e('Cumulative Update for Windows 10 Version 22H2 (19045.7850)', '19045.7850', 'x86', 1795595000, 'u-x86'),
  e('Cumulative Update for Windows 10 Version 22H2 (19045.7850)', '19045.7850', 'amd64', 1795594000, 'u-w10'),
  e('.NET Framework Preview Update for Windows 11 - KB5137005 (28000.9364)', '28000.9364', 'amd64', 1795599999, 'u-net'),
  e('Security Update for Microsoft server operating system (26100.33732)', '26100.33732', 'amd64', 1795599998, 'u-srv'),
  e('Critical OOBE Update for Windows 11 - KB5135000 (26100.10073)', '26100.10073', 'arm64', 1795599997, 'u-oobe'),
] } };

test('classifyBuild maps titles + build numbers to current Insider channels', () => {
  assert.equal(classifyBuild('Windows 11 Insider Preview 29712.1000 (rs_prerelease)', '29712.1000')?.channel, 'future');
  assert.equal(classifyBuild('Windows 11 Insider Preview 27950.1000 (rs_prerelease)', '27950.1000')?.channel, 'future');
  assert.equal(classifyBuild('Windows 11 Insider Preview Feature Update (26340.10032)', '26340.10032')?.channel, 'experimental');
  assert.equal(classifyBuild('Windows 11 Insider Preview Feature Update (28120.3571)', '28120.3571')?.channel, 'experimental');
  assert.equal(classifyBuild('Windows 11 Insider Preview Feature Update (26320.10022)', '26320.10022')?.channel, 'beta');
  assert.equal(classifyBuild('Windows 11 Insider Preview Feature Update (28020.3562)', '28020.3562')?.channel, 'beta');
  assert.equal(classifyBuild('Preview Update for Windows 11 (28000.3620)', '28000.3620')?.channel, 'rp');
  assert.equal(classifyBuild('Windows 11, version 26H2 (26300.10075)', '26300.10075')?.channel, 'retail');
  assert.deepEqual(classifyBuild('Feature update to Windows 10, version 22H2 (19045.7850)', '19045.7850'), { channel: 'retail', family: 'Windows 10' });
  for (const t of ['.NET Framework Security Update for Windows 11 - KB1 (26100.1)', 'Windows Server Insider Preview 29000.1 (rs_flight)',
    'Cumulative Update for Windows CPC OS (26100.1)', 'Update for Windows Feature Experience Pack for Windows 10 Version 20H2 (19041.671)']) {
    assert.equal(classifyBuild(t, '26100.1'), null, t);
  }
});

test('parseListId filters to x64/ARM64 client builds and dedupes by build + channel', () => {
  const b = parseListId(fixture);
  assert.deepEqual(b.map((x) => x.key), ['29712.1013|future', '26340.10032|experimental', '26320.10022|beta', '26200.10075|rp', '26200.10075|retail', '19045.7850|retail']);
  const fut = b[0];
  assert.deepEqual(fut.arch, ['amd64', 'arm64']);
  assert.equal(fut.uuid, 'u-fut-amd'); // amd64 link preferred
  assert.equal(fut.created, new Date(1795600100 * 1000).toISOString()); // newest arch timestamp kept
  assert.equal(fut.url, 'https://uupdump.net/selectlang.php?id=u-fut-amd');
  assert.equal(b[4].title, 'Windows 11, version 25H2 (26200.10075)'); // "(2)" re-index suffix stripped
  assert.deepEqual(b[5].arch, ['amd64']); // x86 dropped
  assert.deepEqual(parseListId(fixture, 'arm64').map((x) => x.key), ['29712.1013|future', '26320.10022|beta']);
  assert.throws(() => parseListId({ nope: 1 }), /unexpected listid payload/);
});

test('latestPerChannel + buildSnapshot', () => {
  const ch = latestPerChannel(parseListId(fixture));
  assert.equal(ch.future?.build, '29712.1013'); assert.equal(ch.experimental?.build, '26340.10032');
  assert.equal(ch.beta?.build, '26320.10022'); assert.equal(ch.rp?.build, '26200.10075');
  assert.equal(ch.retail?.family, 'Windows 11'); // Windows 10 never takes the Retail slot
  const s = buildSnapshot(fixture, 'all', 1795600100 * 1000 + 3600e3);
  assert.equal(s.latest?.key, '29712.1013|future'); assert.equal(s.total, 6);
  assert.deepEqual(s.counts, { last7d: 6, insider7d: 3 });
  assert.equal(normalizeArch('arm64'), 'arm64'); assert.equal(normalizeArch('x86'), 'all'); assert.equal(normalizeArch(null), 'all');
  assert.equal(uupPageUrl('a b'), 'https://uupdump.net/selectlang.php?id=a%20b');
});

test('windows template URL codec round-trips', () => {
  const d = defaultConfig('windows');
  assert.equal(d.theme, 'synthwave'); assert.equal(d.refresh, 120); assert.equal(d.disclaimer, WIN_DISCLAIMER);
  assert.equal(widgetPath(d), '/widget?t=windows&th=synthwave');
  const c = { ...d, theme: 'crt' as const, winArch: 'arm64' as const };
  assert.equal(encodeConfig(c), 't=windows&th=crt&wa=arm64');
  assert.deepEqual(decodeConfig(encodeConfig(c)), c);
  assert.equal(decodeConfig('t=windows&wa=x86').winArch, 'all');
});

test('LIVE: api.uupdump.net listid parses into real builds', { skip: OFFLINE }, async () => {
  const r = await fetch('https://api.uupdump.net/listid.php?sortByDate=1', { headers: { 'User-Agent': 'VetTV-StreamWidgetStudio-tests/1.0' } });
  assert.equal(r.status, 200);
  const s = buildSnapshot(await r.json(), 'all');
  assert.ok(s.total > 20, 'expected real builds');
  assert.match(s.latest?.build || '', /^\d{5}\.\d+$/);
  assert.ok(s.channels.future || s.channels.experimental || s.channels.beta, 'at least one Insider channel present');
});

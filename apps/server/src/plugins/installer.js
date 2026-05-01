// Instalador de módulos externos.
// Acepta:
//   - "owner/repo"             → último release de GitHub, asset module-*.tar.gz
//   - "owner/repo@v1.2.3"      → release específico
//   - "gh:owner/repo[@ref]"    → idéntico (forma explícita)
//   - "https://…/<algo>.tar.gz" → descarga directa
//   - "file:///ruta/local.tar.gz" → tarball local (útil para tests y módulos privados)
//
// Estructura esperada en el tarball:
//   module.json   (en la raíz O dentro de un único directorio)
//   index.js      (server entrypoint)
//   migrations/   (opcional)
//   …
//
// Tras descomprimir, escribe en data/modules/<id>/ con los contenidos
// "aplanados" (sin el directorio padre del tarball, si lo había).

import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { spawnSync } from 'node:child_process';
import { config } from '../config.js';
import { HttpError } from '../utils/errors.js';

const EXTERNAL_DIR = path.join(config.dataDir, 'modules');

export function parseSource(input) {
  const raw = String(input ?? '').trim();
  if (!raw) throw new HttpError(400, 'source_required');

  if (raw.startsWith('file://')) {
    return { type: 'tarball', url: raw };
  }
  if (raw.startsWith('http://') || raw.startsWith('https://')) {
    if (!raw.endsWith('.tar.gz') && !raw.endsWith('.tgz')) {
      throw new HttpError(400, 'url_must_be_tar_gz');
    }
    return { type: 'tarball', url: raw };
  }

  // owner/repo[@ref]   ó  gh:owner/repo[@ref]
  const m = raw.replace(/^gh:/, '').match(/^([^/\s]+)\/([^/\s@]+)(?:@(.+))?$/);
  if (!m) throw new HttpError(400, 'invalid_source');
  return { type: 'github', owner: m[1], repo: m[2], ref: m[3] ?? null };
}

async function fetchJson(url) {
  const r = await fetch(url, {
    headers: { 'User-Agent': 'convive-installer', Accept: 'application/vnd.github+json' },
  });
  if (!r.ok) throw new HttpError(r.status === 404 ? 404 : 502, `github_api_${r.status}`);
  return r.json();
}

async function resolveGithubRelease({ owner, repo, ref }) {
  const url = ref
    ? `https://api.github.com/repos/${owner}/${repo}/releases/tags/${encodeURIComponent(ref)}`
    : `https://api.github.com/repos/${owner}/${repo}/releases/latest`;
  const release = await fetchJson(url);
  if (!Array.isArray(release.assets) || release.assets.length === 0) {
    throw new HttpError(400, 'release_has_no_assets', { release: release.tag_name });
  }
  // Heurística: preferimos un asset cuyo nombre contenga "module" y termine en .tar.gz
  const candidate =
    release.assets.find((a) => /module.*\.tar\.gz$/i.test(a.name)) ??
    release.assets.find((a) => a.name.endsWith('.tar.gz') || a.name.endsWith('.tgz'));
  if (!candidate) throw new HttpError(400, 'no_tarball_asset');
  return {
    tag: release.tag_name,
    url: candidate.browser_download_url,
    name: candidate.name,
  };
}

async function downloadToFile(url, destPath) {
  if (url.startsWith('file://')) {
    const localPath = decodeURIComponent(url.replace(/^file:\/\//, ''));
    await fsp.copyFile(localPath, destPath);
    return;
  }
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok || !res.body) throw new HttpError(502, `download_failed_${res.status}`);
  await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(destPath));
}

function extractTarball(tarballPath, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  // Usamos `tar` del sistema para evitar añadir una dependencia.
  const r = spawnSync('tar', ['-xzf', tarballPath, '-C', destDir], { encoding: 'utf8' });
  if (r.status !== 0) throw new HttpError(500, 'tar_extract_failed', { stderr: r.stderr });
}

function flattenSingleRoot(dir) {
  // Si el tarball trae un único directorio raíz, mueve su contenido a `dir`.
  const entries = fs.readdirSync(dir);
  if (entries.length !== 1) return;
  const inner = path.join(dir, entries[0]);
  if (!fs.statSync(inner).isDirectory()) return;
  for (const name of fs.readdirSync(inner)) {
    fs.renameSync(path.join(inner, name), path.join(dir, name));
  }
  fs.rmdirSync(inner);
}

function readManifest(dir) {
  const mp = path.join(dir, 'module.json');
  if (!fs.existsSync(mp)) throw new HttpError(400, 'module_json_missing');
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(mp, 'utf8'));
  } catch {
    throw new HttpError(400, 'module_json_invalid');
  }
  if (!manifest.id || !/^[a-z0-9][a-z0-9-]*$/.test(manifest.id)) {
    throw new HttpError(400, 'invalid_module_id');
  }
  if (!manifest.version) throw new HttpError(400, 'invalid_module_version');
  return manifest;
}

function isCompatible(manifest, coreVersion) {
  if (!manifest.convive) return true;
  // Soporte mínimo de SemVer: ">=x.y.z" o "x.y.z" exacto
  const m = String(manifest.convive).match(/^(?:>=)?(\d+)\.(\d+)\.(\d+)$/);
  if (!m) return true; // Si no entendemos la spec, lo permitimos
  const [a, b, c] = m.slice(1).map(Number);
  const [x, y, z] = coreVersion.split('.').map(Number);
  if (x > a) return true;
  if (x < a) return false;
  if (y > b) return true;
  if (y < b) return false;
  return z >= c;
}

export async function installModule(input, { coreVersion = '0.2.0' } = {}) {
  const src = parseSource(input);
  const tmp = await fsp.mkdtemp(path.join(os.tmpdir(), 'convive-mod-'));
  const tarballPath = path.join(tmp, 'pkg.tar.gz');
  const stagingDir = path.join(tmp, 'staging');

  let resolvedTag = null;
  try {
    if (src.type === 'github') {
      const rel = await resolveGithubRelease(src);
      resolvedTag = rel.tag;
      await downloadToFile(rel.url, tarballPath);
    } else {
      await downloadToFile(src.url, tarballPath);
    }

    extractTarball(tarballPath, stagingDir);
    flattenSingleRoot(stagingDir);
    const manifest = readManifest(stagingDir);

    if (!isCompatible(manifest, coreVersion)) {
      throw new HttpError(400, 'incompatible_core', {
        required: manifest.convive,
        current: coreVersion,
      });
    }

    fs.mkdirSync(EXTERNAL_DIR, { recursive: true });
    const dest = path.join(EXTERNAL_DIR, manifest.id);
    if (fs.existsSync(dest)) {
      // Reemplazo en sitio: borramos la carpeta vieja
      fs.rmSync(dest, { recursive: true, force: true });
    }
    fs.renameSync(stagingDir, dest);

    // Sidecar con metadatos del origen para poder actualizar más tarde
    const installInfo = {
      source: input,
      type: src.type,
      tag: resolvedTag,
      version: manifest.version,
      installedAt: new Date().toISOString(),
    };
    fs.writeFileSync(path.join(dest, '.install.json'), JSON.stringify(installInfo, null, 2));

    return { id: manifest.id, version: manifest.version, source: 'external', tag: resolvedTag };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

// Comparador SemVer simple. Devuelve -1 / 0 / 1.
export function compareSemver(a, b) {
  const pa = String(a ?? '0.0.0').split('.').map((n) => Number(n) || 0);
  const pb = String(b ?? '0.0.0').split('.').map((n) => Number(n) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] ?? 0) > (pb[i] ?? 0)) return 1;
    if ((pa[i] ?? 0) < (pb[i] ?? 0)) return -1;
  }
  return 0;
}

export function readInstallInfo(id) {
  const p = path.join(EXTERNAL_DIR, id, '.install.json');
  if (!fs.existsSync(p)) return null;
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return null;
  }
}

export function uninstallModule(id) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) throw new HttpError(400, 'invalid_id');
  const dir = path.join(EXTERNAL_DIR, id);
  if (!fs.existsSync(dir)) throw new HttpError(404, 'not_external_or_missing');
  fs.rmSync(dir, { recursive: true, force: true });
  return { id };
}

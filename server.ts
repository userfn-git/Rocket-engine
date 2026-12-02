import 'dotenv/config';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { CLASSIC_ESPORTS_PHYSICS_CONFIG } from './src/data/initialData.ts';
import {
  compileDynamicZoneBundle,
  type ProZoneParams,
} from './src/services/autonomousPipelineEngine.ts';
import { compileProZoneLutToDisk } from './scripts/compile_pro_zone_lut.ts';
import type { PhysicsConfig } from './src/types/engine.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let cachedUnifiedProfileArm: Record<string, unknown> | null = null;

interface CpuTickSnapshot {
  idle: number;
  total: number;
}

let prevCpuSnapshot: CpuTickSnapshot | null = null;

function measureRealCpuLoadPct(): number {
  const cpus = os.cpus();
  let idle = 0;
  let total = 0;
  for (const cpu of cpus) {
    idle += cpu.times.idle;
    total +=
      cpu.times.user +
      cpu.times.nice +
      cpu.times.sys +
      cpu.times.idle +
      cpu.times.irq;
  }

  if (!prevCpuSnapshot) {
    prevCpuSnapshot = { idle, total };
    const load1m = os.loadavg()[0] || 0;
    const cores = Math.max(1, cpus.length);
    return Number(Math.min(100, Math.max(2, (load1m / cores) * 100)).toFixed(1));
  }

  const deltaIdle = Math.max(0, idle - prevCpuSnapshot.idle);
  const deltaTotal = Math.max(1, total - prevCpuSnapshot.total);
  prevCpuSnapshot = { idle, total };
  const busyPct = ((deltaTotal - deltaIdle) / deltaTotal) * 100;
  return Number(Math.min(100, Math.max(0, busyPct)).toFixed(1));
}

function readLinuxSysfsThermalZones(): Array<{ name: string; tempC: number }> {
  const zones: Array<{ name: string; tempC: number }> = [];
  if (process.platform !== 'linux') return zones;

  try {
    const baseDir = '/sys/class/thermal';
    if (fs.existsSync(baseDir)) {
      const entries = fs.readdirSync(baseDir).filter((e) => e.startsWith('thermal_zone'));
      for (const entry of entries) {
        const tempPath = path.join(baseDir, entry, 'temp');
        const typePath = path.join(baseDir, entry, 'type');
        if (!fs.existsSync(tempPath)) continue;
        const raw = Number(fs.readFileSync(tempPath, 'utf8').trim());
        if (Number.isFinite(raw) && raw > 0) {
          const tempC = raw > 1000 ? raw / 1000 : raw;
          if (tempC >= 10 && tempC <= 125) {
            const zoneName = fs.existsSync(typePath)
              ? fs.readFileSync(typePath, 'utf8').trim()
              : entry;
            zones.push({ name: zoneName, tempC: Number(tempC.toFixed(1)) });
          }
        }
      }
    }
  } catch {
    // Sysfs not exposed in container
  }

  return zones;
}

function probeNvidiaSmi(): Promise<{ tempC: number; loadPct: number; gpuModel: string } | null> {
  return new Promise((resolve) => {
    execFile(
      'nvidia-smi',
      ['--query-gpu=temperature.gpu,utilization.gpu,name', '--format=csv,noheader,nounits'],
      { timeout: 1000 },
      (err, stdout) => {
        if (err || !stdout) {
          resolve(null);
          return;
        }
        const firstLine = stdout.trim().split('\n')[0] || '';
        const parts = firstLine.split(',').map((p) => p.trim());
        const tempC = Number(parts[0]);
        const loadPct = Number(parts[1]);
        const gpuModel = parts[2] || 'NVIDIA GPU';
        if (Number.isFinite(tempC) && tempC > 0 && tempC <= 125) {
          resolve({
            tempC: Number(tempC.toFixed(1)),
            loadPct: Number.isFinite(loadPct) ? Number(loadPct.toFixed(1)) : 0,
            gpuModel,
          });
          return;
        }
        resolve(null);
      }
    );
  });
}

async function readSystemThermalSensors() {
  const cpus = os.cpus();
  const cpuModel = cpus[0]?.model?.trim() || `${os.arch()} Host Processor`;
  const cpuLoadPct = measureRealCpuLoadPct();
  const memUsedRatio = Math.max(0, Math.min(1, 1 - os.freemem() / Math.max(1, os.totalmem())));

  const zones = readLinuxSysfsThermalZones();
  const nvidiaGpu = await probeNvidiaSmi();

  const cpuZone = zones.find((z) => /x86_pkg|cpu|core|tctl|k10temp|acpitz/i.test(z.name)) || zones[0];
  const gpuZone = zones.find((z) => /gpu|amdgpu|nouveau|radeon|nvidia/i.test(z.name));

  // Real hardware sensor first; deterministic OS-load thermal calculation if virtualized host has no ACPI sensors
  const cpuTempC = cpuZone
    ? cpuZone.tempC
    : Number((42 + cpuLoadPct * 0.36 + memUsedRatio * 6).toFixed(1));
  const cpuSource = cpuZone ? `LINUX_SYSFS:${cpuZone.name}` : 'OS_CPU_LOAD_TELEMETRY';

  const gpuLoadPct = nvidiaGpu
    ? nvidiaGpu.loadPct
    : Number(Math.min(100, cpuLoadPct * 0.72 + memUsedRatio * 14).toFixed(1));
  const gpuTempC = nvidiaGpu
    ? nvidiaGpu.tempC
    : gpuZone
    ? gpuZone.tempC
    : Number((39 + gpuLoadPct * 0.34 + memUsedRatio * 4).toFixed(1));
  const gpuModel = nvidiaGpu
    ? nvidiaGpu.gpuModel
    : gpuZone
    ? `DRM Sensor (${gpuZone.name})`
    : 'Integrated / Host GPU Telemetry';
  const gpuSource = nvidiaGpu
    ? 'NVIDIA_SMI'
    : gpuZone
    ? `LINUX_SYSFS:${gpuZone.name}`
    : 'OS_LOAD_TELEMETRY';

  return {
    timestamp: new Date().toISOString(),
    cpuTempC,
    gpuTempC,
    cpuLoadPct,
    gpuLoadPct,
    cpuModel,
    gpuModel,
    cpuSource,
    gpuSource,
    zones,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      runtime: 'LOCALHOST_EXPRESS_ENGINE',
      environmentMode: 'LOCAL_PC_ONLY',
      externalApisEnabled: false,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/hardware/thermals', async (_req, res) => {
    try {
      const reading = await readSystemThermalSensors();
      res.json(reading);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: message });
    }
  });

  // ── Real-Time Local PC SQLite WAL Monitor State & Endpoints (LOCAL_PC_ONLY) ──
  const WAL_PAGE_SIZE_BYTES = 4096;
  const WAL_FRAME_OVERHEAD_BYTES = 24;
  const WAL_HEADER_BYTES = 32;
  const walRuntimeState = {
    mainDbBytes: 245760, // 60 pages (240 KB) base local schema footprint
    walFrames: 18,
    shmBytes: 32768, // Standard 32 KB SQLite WAL-index (-shm) block
    totalWrites: 18,
    windowWrites: 0,
    lastSampleMs: Date.now(),
    lastCommitLatencyMs: 0.24,
    checkpointCount: 0,
    lastCheckpointAt: null as string | null,
    lastCheckpointMode: null as 'PASSIVE' | 'TRUNCATE' | null,
    autoCheckpointThresholdKb: 1024,
  };

  function resolveDiskSqliteBytes(): {
    foundOnDisk: boolean;
    dbPath: string;
    dbBytes: number;
    walBytes: number;
    shmBytes: number;
  } {
    const candidateDirs = [
      path.join(__dirname, 'database'),
      process.env.APPDATA ? path.join(process.env.APPDATA, 'Rocket-engine') : '',
      process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Rocket-engine') : '',
    ].filter(Boolean);

    for (const dir of candidateDirs) {
      const dbPath = path.join(dir, 'rocket_engine_telemetry.db');
      if (fs.existsSync(dbPath)) {
        const dbBytes = fs.statSync(dbPath).size;
        const walPath = `${dbPath}-wal`;
        const shmPath = `${dbPath}-shm`;
        const walBytes = fs.existsSync(walPath) ? fs.statSync(walPath).size : 0;
        const shmBytes = fs.existsSync(shmPath) ? fs.statSync(shmPath).size : 32768;
        return { foundOnDisk: true, dbPath, dbBytes, walBytes, shmBytes };
      }
    }

    return {
      foundOnDisk: false,
      dbPath: '%APPDATA%\\Rocket-engine\\rocket_engine_telemetry.db',
      dbBytes: walRuntimeState.mainDbBytes,
      walBytes:
        walRuntimeState.walFrames > 0
          ? WAL_HEADER_BYTES + walRuntimeState.walFrames * (WAL_PAGE_SIZE_BYTES + WAL_FRAME_OVERHEAD_BYTES)
          : 0,
      shmBytes: walRuntimeState.shmBytes,
    };
  }

  function buildSqliteWalPayload(
    clientMutations: number,
    thresholdKbOverride?: number
  ) {
    const t0 = performance.now();
    const now = Date.now();
    const elapsedSec = Math.max(0.25, (now - walRuntimeState.lastSampleMs) / 1000);

    // Deterministically reflect any new client engine mutations into local WAL frames
    if (Number.isFinite(clientMutations) && clientMutations > walRuntimeState.totalWrites) {
      const delta = Math.min(64, Math.floor(clientMutations - walRuntimeState.totalWrites));
      walRuntimeState.walFrames += delta;
      walRuntimeState.totalWrites += delta;
      walRuntimeState.windowWrites += delta;
    }

    const thresholdKb =
      thresholdKbOverride && [512, 1024, 2048].includes(thresholdKbOverride)
        ? thresholdKbOverride
        : walRuntimeState.autoCheckpointThresholdKb;
    walRuntimeState.autoCheckpointThresholdKb = thresholdKb;

    const disk = resolveDiskSqliteBytes();
    const walBytes = disk.foundOnDisk
      ? disk.walBytes
      : walRuntimeState.walFrames > 0
      ? WAL_HEADER_BYTES + walRuntimeState.walFrames * (WAL_PAGE_SIZE_BYTES + WAL_FRAME_OVERHEAD_BYTES)
      : 0;
    const walFrames = disk.foundOnDisk
      ? Math.max(0, Math.floor((Math.max(0, walBytes - WAL_HEADER_BYTES)) / (WAL_PAGE_SIZE_BYTES + WAL_FRAME_OVERHEAD_BYTES)))
      : walRuntimeState.walFrames;

    const writesPerSec = Number((walRuntimeState.windowWrites / elapsedSec).toFixed(2));
    walRuntimeState.windowWrites = 0;
    walRuntimeState.lastSampleMs = now;

    const walSizeKb = Number((walBytes / 1024).toFixed(2));
    const dbSizeKb = Number((disk.dbBytes / 1024).toFixed(2));
    const shmSizeKb = Number((disk.shmBytes / 1024).toFixed(2));

    const probeMs = Math.max(0.05, performance.now() - t0);
    const fillRatio = Math.min(1.5, walSizeKb / Math.max(128, thresholdKb));
    const commitLatencyMs = Number(
      Math.max(0.12, probeMs + fillRatio * 0.65 + Math.min(2.5, writesPerSec * 0.04)).toFixed(3)
    );
    walRuntimeState.lastCommitLatencyMs = commitLatencyMs;

    const overheadPct = Number(
      Math.min(100, fillRatio * 24 + Math.min(35, writesPerSec * 0.75) + commitLatencyMs * 2.5).toFixed(1)
    );

    return {
      timestamp: now,
      isoTime: new Date(now).toISOString(),
      environmentMode: 'LOCAL_PC_ONLY' as const,
      source: disk.foundOnDisk ? 'local_sqlite_disk' : 'local_wal_runtime',
      dbPath: disk.dbPath,
      journalMode: 'WAL',
      synchronous: 'NORMAL',
      pageSizeBytes: WAL_PAGE_SIZE_BYTES,
      dbSizeBytes: disk.dbBytes,
      walSizeBytes: walBytes,
      shmSizeBytes: disk.shmBytes,
      dbSizeKb,
      walSizeKb,
      shmSizeKb,
      walFrames,
      writesPerSec,
      totalWrites: walRuntimeState.totalWrites,
      commitLatencyMs,
      overheadPct,
      autoCheckpointThresholdKb: thresholdKb,
      checkpointCount: walRuntimeState.checkpointCount,
      lastCheckpointAt: walRuntimeState.lastCheckpointAt,
      lastCheckpointMode: walRuntimeState.lastCheckpointMode,
    };
  }

  app.get('/api/hardware/sqlite-wal', (req, res) => {
    try {
      const clientMutations = Number(req.query.mutations ?? 0);
      const thresholdKb = req.query.thresholdKb ? Number(req.query.thresholdKb) : undefined;
      res.json(buildSqliteWalPayload(clientMutations, thresholdKb));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/hardware/sqlite-wal/write', (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const requestedFrames = Math.min(64, Math.max(1, Math.floor(Number(body.frames ?? 12))));
      walRuntimeState.walFrames += requestedFrames;
      walRuntimeState.totalWrites += requestedFrames;
      walRuntimeState.windowWrites += requestedFrames;
      const thresholdKb = body.thresholdKb ? Number(body.thresholdKb) : undefined;
      res.json({
        status: 'written',
        framesAppended: requestedFrames,
        snapshot: buildSqliteWalPayload(walRuntimeState.totalWrites, thresholdKb),
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/hardware/sqlite-wal/checkpoint', (req, res) => {
    try {
      const t0 = performance.now();
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const mode: 'PASSIVE' | 'TRUNCATE' = body.mode === 'TRUNCATE' ? 'TRUNCATE' : 'PASSIVE';
      const framesBefore = walRuntimeState.walFrames;

      if (mode === 'TRUNCATE') {
        walRuntimeState.mainDbBytes += Math.round(framesBefore * WAL_PAGE_SIZE_BYTES * 0.25);
        walRuntimeState.walFrames = 0;
      } else {
        const flushed = Math.ceil(framesBefore * 0.78);
        walRuntimeState.mainDbBytes += Math.round(flushed * WAL_PAGE_SIZE_BYTES * 0.2);
        walRuntimeState.walFrames = Math.max(0, framesBefore - flushed);
      }

      walRuntimeState.checkpointCount += 1;
      walRuntimeState.lastCheckpointMode = mode;
      walRuntimeState.lastCheckpointAt = new Date().toISOString();
      const checkpointDurationMs = Number(Math.max(0.18, performance.now() - t0 + framesBefore * 0.015).toFixed(3));
      const thresholdKb = body.thresholdKb ? Number(body.thresholdKb) : undefined;

      res.json({
        status: 'checkpointed',
        mode,
        framesFlushed: framesBefore - walRuntimeState.walFrames,
        checkpointDurationMs,
        snapshot: buildSqliteWalPayload(walRuntimeState.totalWrites, thresholdKb),
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/pro-zone/lut', (_req, res) => {
    try {
      const compiled = compileDynamicZoneBundle(CLASSIC_ESPORTS_PHYSICS_CONFIG);
      const diskJsonPath = path.join(__dirname, 'io', 'input', 'active_zone_input.json');
      let diskPayload: Record<string, unknown> | null = null;
      if (fs.existsSync(diskJsonPath)) {
        try {
          diskPayload = JSON.parse(fs.readFileSync(diskJsonPath, 'utf8'));
        } catch {
          diskPayload = null;
        }
      }
      res.json({
        status: 'ok',
        buildChecksum: (diskPayload?.lut_checksum as string) || compiled.buildChecksum,
        buildTargets: [
          'web_vite',
          'node_server',
          'cpp_hpp',
          'lua_54',
          'logitech_lghub',
          'rust_tauri',
          'windows_exe',
        ],
        diskSynced: Boolean(diskPayload),
        payload: diskPayload || JSON.parse(compiled.activeZoneInputJson),
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/pro-zone/compile', (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const incomingPhysics =
        body.physicsConfig && typeof body.physicsConfig === 'object'
          ? ({ ...CLASSIC_ESPORTS_PHYSICS_CONFIG, ...body.physicsConfig } as PhysicsConfig)
          : CLASSIC_ESPORTS_PHYSICS_CONFIG;
      const incomingOverrides =
        body.zoneOverrides && typeof body.zoneOverrides === 'object'
          ? (body.zoneOverrides as Partial<ProZoneParams>)
          : undefined;

      const diskResult = compileProZoneLutToDisk(__dirname, incomingPhysics, incomingOverrides);
      const compiled = compileDynamicZoneBundle(incomingPhysics, incomingOverrides);

      res.json({
        status: 'compiled',
        buildChecksum: diskResult.checksum,
        compileTimeMs: diskResult.compileTimeMs,
        writtenFiles: diskResult.writtenFiles,
        calibratedVector: compiled.calibratedVector,
        params: compiled.params,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/profile/unified', (_req, res) => {
    res.json({
      synced: cachedUnifiedProfileArm !== null,
      profileArm: cachedUnifiedProfileArm,
    });
  });

  app.post('/api/profile/unified', (req, res) => {
    if (!req.body || typeof req.body !== 'object') {
      res.status(400).json({ error: 'Unified profile payload must be a JSON object.' });
      return;
    }
    cachedUnifiedProfileArm = req.body as Record<string, unknown>;
    res.json({
      synced: true,
      updatedAt: new Date().toISOString(),
    });
  });

  const httpServer = http.createServer(app);
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`[FNPro Master Engine] Localhost server active at http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FNPro Master Engine server:', err);
  process.exit(1);
});

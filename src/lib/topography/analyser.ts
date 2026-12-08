import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type {
    DependencyEdge,
    LiveTelemetryPayload,
    ModuleNode,
    TopographyGraph,
} from '@/types/topography';

const execFileAsync = promisify(execFile);

const SUPPORTED_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs']);
const IGNORED_DIRS = new Set([
    'node_modules',
    '.git',
    '.next',
    'dist',
    'build',
    'coverage',
    '.husky',
]);

async function collectSourceFiles(rootDir: string, currentDir = rootDir): Promise<string[]> {
    const entries = await fs.readdir(currentDir, { withFileTypes: true });
    const results: string[] = [];

    for (const entry of entries) {
        if (IGNORED_DIRS.has(entry.name)) continue;
        const fullPath = path.join(currentDir, entry.name);
        if (entry.isDirectory()) {
            results.push(...(await collectSourceFiles(rootDir, fullPath)));
        } else if (SUPPORTED_EXTS.has(path.extname(entry.name))) {
            results.push(fullPath);
        }
    }
    return results;
}

/**
 * Strip comments and string literals before scanning AST control-flow tokens
 * so cyclomatic complexity and imports are never skewed by text inside strings/comments.
 */
function stripCommentsAndStrings(source: string): string {
    return source
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '')
        .replace(/`(?:\\[\s\S]|[^\\`])*`/g, '""')
        .replace(/'(?:\\.|[^'\\])*'/g, '""')
        .replace(/"(?:\\.|[^"\\])*"/g, '""');
}

export interface AnalyzedFileMetrics {
    loc: number;
    cyclomaticComplexity: number;
    imports: string[];
    exports: string[];
}

export function analyzeSourceCode(
    code: string,
    filePath: string,
    rootDir: string
): AnalyzedFileMetrics {
    const loc = code.split(/\r?\n/).length;

    // 1. Extract relative & `@/` alias imports from raw code
    const rawImports: string[] = [];
    const importRegex = /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/g;
    let impMatch: RegExpExecArray | null;
    while ((impMatch = importRegex.exec(code)) !== null) {
        rawImports.push(impMatch[1]);
    }

    // 2. Extract exported identifiers/interfaces/types
    const exportsSet = new Set<string>();
    const exportDeclRegex =
        /export\s+(?:default\s+)?(?:async\s+)?(?:function|const|let|var|class|interface|type|enum)\s+([A-Za-z0-9_$]+)/g;
    let expMatch: RegExpExecArray | null;
    while ((expMatch = exportDeclRegex.exec(code)) !== null) {
        exportsSet.add(expMatch[1]);
    }
    if (/export\s+default\b/.test(code) && exportsSet.size === 0) {
        exportsSet.add('default');
    }

    // 3. Calculate McCabe cyclomatic complexity on sanitized token stream
    const sanitized = stripCommentsAndStrings(code);
    const decisionTokens = sanitized.match(
        /\b(if|else\s+if|for|while|case|catch)\b|&&|\|\||\?\?|\?(?![.:])/g
    );
    const cyclomaticComplexity = 1 + (decisionTokens ? decisionTokens.length : 0);

    // 4. Resolve relative and `@/` paths to repo-relative module IDs
    const resolvedImports = rawImports
        .filter((imp) => imp.startsWith('.') || imp.startsWith('@/'))
        .map((imp) => {
            if (imp.startsWith('@/')) {
                return path.posix.normalize(imp.replace(/^@\//, 'src/').replace(/\\/g, '/'));
            }
            const targetAbs = path.resolve(path.dirname(filePath), imp);
            return path.relative(rootDir, targetAbs).replace(/\\/g, '/');
        });

    return {
        loc,
        cyclomaticComplexity,
        imports: [...new Set(resolvedImports)],
        exports: [...exportsSet],
    };
}

async function getGitChurnMap(rootDir: string): Promise<Map<string, number>> {
    const churnMap = new Map<string, number>();
    try {
        const { stdout } = await execFileAsync(
            'git',
            ['log', '--since=90.days.ago', '--name-only', '--pretty=format:'],
            { cwd: rootDir }
        );
        for(const line of stdout.split(/\r?\n/)) {
    const trimmed = line.trim().replace(/\\/g, '/');
    if (trimmed) {
        churnMap.set(trimmed, (churnMap.get(trimmed) || 0) + 1);
    }
}
  } catch {
    // Graceful fallback outside git worktree
}
return churnMap;
}

async function getCoverageMap(rootDir: string): Promise<Map<string, number>> {
    const covMap = new Map<string, number>();
    const summaryPath = path.join(rootDir, 'coverage', 'coverage-summary.json');
    try {
        const raw = JSON.parse(await fs.readFile(summaryPath, 'utf8')) as Record<
            string,
            { lines?: { pct?: number } }
        >;
        for(const [absPath, metrics] of Object.entries(raw)) {
    if (absPath === 'total') continue;
    const rel = path.relative(rootDir, absPath).replace(/\\/g, '/');
    covMap.set(rel, metrics?.lines?.pct ?? 100);
}
  } catch {
    // Default baseline when Vitest coverage report has not been generated yet
}
return covMap;
}

/**
 * Deterministic spatial district packer that arranges modules into non-overlapping
 * 3D city blocks grouped by directory.
 */
export function computeCityLayout(
    modules: Omit<ModuleNode, 'district' | 'position'>[]
): ModuleNode[] {
    const sorted = [...modules].sort((a, b) => {
        const dirA = path.dirname(a.id);
        const dirB = path.dirname(b.id);
        return dirA.localeCompare(dirB) || b.footprint - a.footprint;
    });

    const maxRowWidth = Math.max(42, Math.sqrt(sorted.length) * 13);
    let cursorX = -maxRowWidth / 2;
    let cursorZ = -maxRowWidth / 2;
    let currentRowDepth = 0;
    let previousDistrict: string | null = null;

    return sorted.map((mod) => {
        const segments = mod.id.split('/');
        const district = segments.length > 2 ? `${segments[0]}/${segments[1]}` : segments[0] || 'root';
        const gap = previousDistrict && previousDistrict !== district ? 3.2 : 1.5;

        if (cursorX + mod.footprint > maxRowWidth / 2) {
            cursorX = -maxRowWidth / 2;
            cursorZ += currentRowDepth + 2.2;
            currentRowDepth = 0;
        }

        const x = Number((cursorX + mod.footprint / 2).toFixed(2));
        const z = Number((cursorZ + mod.footprint / 2).toFixed(2));

        cursorX += mod.footprint + gap;
        currentRowDepth = Math.max(currentRowDepth, mod.footprint);
        previousDistrict = district;

        return {
            ...mod,
            district,
            position: { x, y: Number((mod.elevation / 2).toFixed(2)), z },
        };
    });
}

export async function buildTopographyGraph(
    rootDir: string = process.cwd(),
    telemetry: LiveTelemetryPayload = {}
): Promise<TopographyGraph> {
    const files = await collectSourceFiles(rootDir);
    const [churnMap, coverageMap] = await Promise.all([
        getGitChurnMap(rootDir),
        getCoverageMap(rootDir),
    ]);

    const activeCursors = new Map(Object.entries(telemetry.cursors || {}));
    const failedTests = new Set(telemetry.failedModules || []);

    const knownIds = new Set<string>();
    const intermediate: Array<
        Omit<ModuleNode, 'district' | 'position'> & { rawImports: string[] }
    > = [];

    for (const absPath of files) {
        const relId = path.relative(rootDir, absPath).replace(/\\/g, '/');
        knownIds.add(relId);

        const code = await fs.readFile(absPath, 'utf8');
        const astInfo = analyzeSourceCode(code, absPath, rootDir);
        const churn = churnMap.get(relId) || 0;
        const coveragePct = coverageMap.get(relId) ?? 85;

        const footprint = Number(
            Math.min(7.5, Math.max(1.4, Math.log2(astInfo.loc + 8) * 0.72)).toFixed(2)
        );
        const elevation = Number(
            Math.min(26, Math.max(1.2, astInfo.cyclomaticComplexity * 0.8 + churn * 0.25)).toFixed(2)
        );

        intermediate.push({
            id: relId,
            label: path.basename(relId),
            loc: astInfo.loc,
            cyclomaticComplexity: astInfo.cyclomaticComplexity,
            churn,
            coveragePct,
            exports: astInfo.exports,
            dependencies: [],
            rawImports: astInfo.imports,
            footprint,
            elevation,
            activeDeveloper: activeCursors.get(relId) || null,
            hasTestFailure: failedTests.has(relId),
        });
    }

    const edges: DependencyEdge[] = [];
    const strippedModules: Omit<ModuleNode, 'district' | 'position'>[] = intermediate.map((mod) => {
        const resolvedDeps = new Set<string>();
        for (const imp of mod.rawImports) {
            const candidates = [
                imp,
                `${imp}.ts`,
                `${imp}.tsx`,
                `${imp}.js`,
                `${imp}.jsx`,
                `${imp}/index.ts`,
                `${imp}/index.tsx`,
                `${imp}/index.js`,
            ];
            const match = candidates.find((c) => knownIds.has(c));
            if (match && match !== mod.id && !resolvedDeps.has(match)) {
                resolvedDeps.add(match);
                edges.push({ source: mod.id, target: match });
            }
        }
        const { rawImports: _unused, ...cleanMod } = mod;
        return {
            ...cleanMod,
            dependencies: [...resolvedDeps],
        };
    });

    const nodes = computeCityLayout(strippedModules);
    const totalComplexity = nodes.reduce((sum, n) => sum + n.cyclomaticComplexity, 0);

    return {
        generatedAt: new Date().toISOString(),
        stats: {
            totalModules: nodes.length,
            totalEdges: edges.length,
            avgComplexity: Number((totalComplexity / Math.max(1, nodes.length)).toFixed(2)),
        },
        nodes,
        edges,
    };
}
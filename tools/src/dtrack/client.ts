import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import {
  AuthError,
  HttpError,
  RejectedError,
  ServiceUnavailableError,
} from '../shared/errors.ts';
import type {
  BomUploadRequest,
  BomUploadResponse,
  EventTokenResponse,
  Finding,
  MirrorRun,
  Project,
  ProjectMetrics,
  VulnerabilityDetail,
} from './types.ts';

type Query = Readonly<Record<string, string | number | boolean | undefined>>;

interface RequestOptions {
  readonly query?: Query;
  readonly body?: FormData;
  /** HTTP statuses that resolve to `undefined` instead of throwing (e.g. 404 on lookup). */
  readonly allow?: readonly number[];
}

interface RawResponse<T> {
  readonly data: T | undefined;
  readonly headers: Headers;
}

const REQUEST_TIMEOUT_MS = 30_000;
const FINDINGS_PAGE_SIZE = 100;

/**
 * Gateway to the Dependency-Track REST API (v1 + v2).
 *
 * Concentrates authentication, URL building and HTTP-error → domain-error mapping in one
 * place. It contains no workflow logic; that lives in ../analysis/.
 */
export class DependencyTrackClient {
  readonly #baseUrl: URL;
  readonly #apiKey: string;

  constructor(baseUrl: URL, apiKey: string) {
    this.#baseUrl = baseUrl;
    this.#apiKey = apiKey;
  }

  // ---- system -------------------------------------------------------------------------

  async getVersion(): Promise<{ version: string; application: string }> {
    return this.#required(await this.#request('GET', '/api/version'));
  }

  /** v2: requires SYSTEM_CONFIGURATION(_READ). Returns undefined when no run exists yet. */
  async getLatestMirrorRun(dataSource: string): Promise<MirrorRun | undefined> {
    const path = `/api/v2/vuln-data-sources/${encodeURIComponent(dataSource)}/mirror-runs/latest`;
    return (await this.#request<MirrorRun>('GET', path, { allow: [404] })).data;
  }

  // ---- projects -----------------------------------------------------------------------

  async lookupProject(name: string, version: string): Promise<Project | undefined> {
    return (await this.#request<Project>('GET', '/api/v1/project/lookup', { query: { name, version }, allow: [404] })).data;
  }

  async getProject(uuid: string): Promise<Project> {
    return this.#required(await this.#request<Project>('GET', `/api/v1/project/${uuid}`));
  }

  async getProjectMetrics(uuid: string): Promise<ProjectMetrics | undefined> {
    return (await this.#request<ProjectMetrics>('GET', `/api/v1/metrics/project/${uuid}/current`, { allow: [404] })).data;
  }

  // ---- BOM ----------------------------------------------------------------------------

  async uploadBom(request: BomUploadRequest): Promise<BomUploadResponse> {
    const form = new FormData();
    form.set('projectName', request.projectName);
    form.set('projectVersion', request.projectVersion);
    form.set('autoCreate', String(request.autoCreate));
    if (request.isLatest !== undefined) form.set('isLatest', String(request.isLatest));
    if (request.tags?.length) form.set('projectTags', request.tags.join(','));

    const bytes = await readFile(request.bomPath);
    form.set('bom', new Blob([bytes], { type: 'application/json' }), basename(request.bomPath));

    return this.#required(await this.#request<BomUploadResponse>('POST', '/api/v1/bom', { body: form }));
  }

  async getEventToken(token: string): Promise<EventTokenResponse> {
    return this.#required(await this.#request<EventTokenResponse>('GET', `/api/v1/event/token/${token}`));
  }

  // ---- findings / vulnerabilities -----------------------------------------------------

  /** All findings of a project. v5 honors pagination (default 100), so page explicitly. */
  async listFindings(projectUuid: string, { includeSuppressed = false } = {}): Promise<Finding[]> {
    const all: Finding[] = [];
    for (let pageNumber = 1; ; pageNumber++) {
      const { data = [], headers } = await this.#request<Finding[]>('GET', `/api/v1/finding/project/${projectUuid}`, {
        query: { pageNumber, pageSize: FINDINGS_PAGE_SIZE, suppressed: includeSuppressed },
      });
      all.push(...data);

      const total = Number(headers.get('X-Total-Count'));
      const exact = headers.get('X-Total-Count-Type') !== 'AT_LEAST';
      const reachedTotal = exact && Number.isFinite(total) && all.length >= total;
      if (data.length < FINDINGS_PAGE_SIZE || reachedTotal) return all;
    }
  }

  /** Re-runs vulnerability analysis on the existing inventory (no new BOM). Needs VULNERABILITY_ANALYSIS. */
  async analyzeProject(projectUuid: string): Promise<BomUploadResponse> {
    return this.#required(await this.#request<BomUploadResponse>('POST', `/api/v1/finding/project/${projectUuid}/analyze`));
  }

  async getVulnerability(source: string, vulnId: string): Promise<VulnerabilityDetail | undefined> {
    const path = `/api/v1/vulnerability/source/${encodeURIComponent(source)}/vuln/${encodeURIComponent(vulnId)}`;
    return (await this.#request<VulnerabilityDetail>('GET', path, { allow: [404] })).data;
  }

  // ---- transport ----------------------------------------------------------------------

  #required<T>({ data }: RawResponse<T>): T {
    if (data === undefined) throw new HttpError(200, 'Dependency-Track returned an empty response body');
    return data;
  }

  async #request<T>(method: string, path: string, options: RequestOptions = {}): Promise<RawResponse<T>> {
    const url = new URL(path, this.#baseUrl);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }

    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers: { 'X-Api-Key': this.#apiKey, Accept: 'application/json' },
        ...(options.body ? { body: options.body } : {}),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (cause) {
      throw new ServiceUnavailableError(
        `Cannot reach Dependency-Track at ${this.#baseUrl.origin} (${method} ${path}). Is it running? → ./scripts/start.sh`,
        { cause },
      );
    }

    if (options.allow?.includes(response.status)) return { data: undefined, headers: response.headers };
    if (!response.ok) throw await this.#toError(method, path, response);

    const text = await response.text();
    return { data: text ? (JSON.parse(text) as T) : undefined, headers: response.headers };
  }

  async #toError(method: string, path: string, response: Response): Promise<Error> {
    const detail = await describeBody(response);
    const where = `${method} ${path} → HTTP ${response.status}`;
    switch (response.status) {
      case 401:
        return new AuthError(`${where}: API key missing, invalid or expired. ${detail}`);
      case 403:
        return new AuthError(`${where}: API key lacks a required permission (grant it in DT UI: Administration → Access Management). ${detail}`);
      case 400:
      case 409:
      case 413:
      case 415:
        return new RejectedError(`${where}: request rejected. ${detail}`);
      case 502:
      case 503:
      case 504:
        return new ServiceUnavailableError(`${where}: service not ready. ${detail}`);
      default:
        return new HttpError(response.status, `${where}. ${detail}`);
    }
  }
}

/** Extracts RFC 9457 problem details (or a text snippet) for error messages. */
async function describeBody(response: Response): Promise<string> {
  const text = await response.text().catch(() => '');
  if (!text) return '';
  try {
    const problem = JSON.parse(text) as { title?: string; detail?: string; errors?: unknown };
    const parts = [problem.title, problem.detail, problem.errors ? JSON.stringify(problem.errors) : undefined];
    return parts.filter(Boolean).join(' — ');
  } catch {
    return text.slice(0, 500);
  }
}

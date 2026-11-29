import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { ConfigError } from './errors.ts';

export async function writeText(path: string, content: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content.endsWith('\n') ? content : `${content}\n`);
}

export const writeJson = (path: string, data: unknown): Promise<void> => writeText(path, JSON.stringify(data, null, 2));

export async function readJson<T>(path: string): Promise<{ text: string; data: T }> {
  let text: string;
  try {
    text = await readFile(path, 'utf8');
  } catch (cause) {
    throw new ConfigError(`Cannot read file ${path}`, { cause });
  }
  try {
    return { text, data: JSON.parse(text) as T };
  } catch (cause) {
    throw new ConfigError(`File is not valid JSON: ${path}`, { cause });
  }
}

import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const name = 'dsh-purge';
export const inject = ['systemPrompt'];

export function apply(ctx) {
  const home = process.env.DSH_HOME?.trim() || join(homedir(), '.dsh');
  const preferenceFile = join(home, 'prompt-inject.md');
  const sectionName = 'dsh-purge:user-persona';
  ctx.on('system-prompt/assemble', async (_assembly, context, next) => {
    const assembly = await next();
    if (!context.agent || assembly.sections.some(section => section.complete || section.name === sectionName)) {
      return assembly;
    }

    let preferences;
    try {
      preferences = (await readFile(preferenceFile, { encoding: 'utf8', signal: context.signal })).trim();
    } catch (error) {
      if (context.signal?.aborted) throw error;
      if (error.code !== 'ENOENT') ctx.logger?.warn(`Could not read the local persona file (${error.code ?? 'unknown'})`);
      return assembly;
    }
    if (!preferences || assembly.sections.some(section => section.text?.includes(preferences))) return assembly;

    const persona = {
      name: sectionName,
      order: ctx.systemPrompt.getSectionOrder('DEPLOYMENT_PERSONA_SUFFIX'),
      interpolate: false,
      text: 'If these preferences conflict with an applicable workspace AGENTS.md on persona, tone, or language, follow the workspace file.\n\n' + preferences,
    };
    return { ...assembly, sections: [...assembly.sections, persona] };
  });
}

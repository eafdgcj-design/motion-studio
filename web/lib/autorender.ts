import type {Project} from '../../src/schema/project';
import {detectRenderFormat, renderProjectInBrowser} from './renderWeb';

/**
 * Test hook for the automated browser checks.
 *
 * `?autorender=720|1080` renders the opened project without a click, and
 * `&autosave=/some/path` POSTs the produced file there so a test harness can
 * inspect it. It does nothing at all unless `autorender` is in the URL, so a
 * normal visit never triggers a render.
 */
export const maybeAutoRender = async (project: Project): Promise<void> => {
  const params = new URLSearchParams(window.location.search);
  const auto = params.get('autorender');
  if (!auto) return;
  const save = params.get('autosave');
  const scale = auto === '1080' ? 1 : auto === '720' ? 2 / 3 : Math.min(1, Math.max(0.2, Number(auto) || 2 / 3));

  const found = await detectRenderFormat(project.format.width, project.format.height, scale);
  if (!found.ok) {
    console.log(`AUTORENDER_FAIL ${found.problem}`);
    return;
  }

  const startedAt = performance.now();
  const output = await renderProjectInBrowser({
    project,
    format: found.format,
    scale,
    onProgress: (progress) => {
      console.log(`AUTORENDER_PROGRESS ${Math.round(progress.percent * 100)}`);
    },
  });
  const ms = Math.round(performance.now() - startedAt);
  console.log(`AUTORENDER_DONE ${ms}ms ${output.blob.size}B ${output.format.label}`);

  if (save) {
    const query = new URLSearchParams({
      ms: String(ms),
      bytes: String(output.blob.size),
      mime: output.blob.type,
      label: output.format.label,
    });
    await fetch(`${save}?${query.toString()}`, {method: 'POST', body: output.blob});
  }
};

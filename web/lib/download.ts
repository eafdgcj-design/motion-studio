export const downloadJson = (filename: string, data: unknown): void => {
  const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

export const projectFileName = (name: string, id: string): string => {
  // Keep the CLI command readable: Latin letters and digits only, because an
  // Arabic filename mixed into a shell command looks scrambled in an LTR block.
  const safe = name
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30)
    .toLowerCase();
  return `${safe || 'motion-project'}-${id.slice(-4)}.json`;
};

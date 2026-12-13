import type {Project} from '../../src/schema/project';
import {validateProject} from '../../src/schema/project';

const PROJECTS_KEY = 'motion-studio:projects:v1';
const API_KEY_KEY = 'motion-studio:gemini-key:v1';

const safeParse = (value: string | null): unknown => {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};

export const loadProjects = (): Project[] => {
  const raw = safeParse(localStorage.getItem(PROJECTS_KEY));
  if (!Array.isArray(raw)) return [];
  const projects: Project[] = [];
  for (const item of raw) {
    const result = validateProject(item);
    if (result.ok) projects.push(result.project);
  }
  return projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
};

const writeProjects = (projects: Project[]): void => {
  try {
    localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
  } catch {
    // Storage full or blocked (private mode): the app keeps working in memory.
  }
};

export const saveProject = (project: Project): Project[] => {
  const existing = loadProjects();
  const next = existing.filter((item) => item.id !== project.id);
  next.unshift(project);
  const sorted = next.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  writeProjects(sorted);
  return sorted;
};

export const deleteProject = (id: string): Project[] => {
  const next = loadProjects().filter((item) => item.id !== id);
  writeProjects(next);
  return next;
};

export const getGeminiKey = (): string => localStorage.getItem(API_KEY_KEY) ?? '';

export const setGeminiKey = (key: string): void => {
  if (key.trim()) localStorage.setItem(API_KEY_KEY, key.trim());
  else localStorage.removeItem(API_KEY_KEY);
};

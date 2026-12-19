import { uiText } from "../localization/uiText";
import { projectDisplayPath, projectIdentity } from '../chat/projectPaths';
export interface SavedProject { path: string; name: string }

const STORAGE_KEY = "codex-switch:gui-projects";

export function folderName(path: string) {
  return path.split(/[\\/]/).filter(Boolean).pop() || uiText("client.chat.recent");
}

export function readProjects(): SavedProject[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    const projects = parsed.filter((item): item is SavedProject => item && typeof item === "object"
      && typeof item.path === "string" && Boolean(item.path.trim())
      && typeof item.name === "string" && Boolean(item.name.trim()));
    const saved = new Map<string, SavedProject>();
    for (const project of projects) {
      const key = projectIdentity(project.path);
      if (!saved.has(key)) saved.set(key, { ...project, path: projectDisplayPath(project.path) });
    }
    return [...saved.values()];
  } catch { return []; /* Optional preferences may be unavailable. */ }
}

export function projectName(path: string) {
  const key = projectIdentity(path);
  return readProjects().find(project => projectIdentity(project.path) === key)?.name ?? folderName(path);
}

export function saveProject(project: SavedProject) {
  const key = projectIdentity(project.path);
  const projects = [{ ...project, path: projectDisplayPath(project.path) },
    ...readProjects().filter(item => projectIdentity(item.path) !== key)];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
  return projects;
}

export function removeSavedProject(path: string) {
  const key = projectIdentity(path);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(readProjects().filter(item => projectIdentity(item.path) !== key)));
}

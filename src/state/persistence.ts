import {parseProject, type Project} from '../models/project';
import {freshSample} from '../data/sample';

const key = 'gpu-benchmark-studio:v1';
export function loadProject(): {project: Project; message?: string} {
  try {
    const saved = localStorage.getItem(key);
    return {project: saved ? parseProject(JSON.parse(saved)) : freshSample()};
  } catch {
    return {project: freshSample(), message: 'Saved project could not be loaded. The sample is open; your stored data has not been overwritten. Export a backup before saving.'};
  }
}
export function saveProject(project: Project) { localStorage.setItem(key, JSON.stringify(parseProject(project))); }

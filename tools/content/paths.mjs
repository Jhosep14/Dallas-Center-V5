import path from 'node:path';import {fileURLToPath} from 'node:url';
export const projectRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
export const sharedContentRoot=path.join(projectRoot,'backend/src/models/games/shared/content');
export const frontendPublicRoot=path.join(projectRoot,'frontend/public');
export const gameContentRoot=game=>path.join(projectRoot,'backend/src/models/games',game,'content');

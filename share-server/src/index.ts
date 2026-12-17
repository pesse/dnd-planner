import { handle, type ShareEnv } from './handler';

export default {
  fetch: (req: Request, env: ShareEnv) => handle(req, env),
};
